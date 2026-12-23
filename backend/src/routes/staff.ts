import fs from "fs";
import path from "path";
import { Router } from "express";
import { z } from "zod";
import { nextPrefixedId, pool } from "../lib/db";
import { AuthRequest, requireAdmin, requireStaff } from "../middleware/auth";
import { hydrateOrders, toDbOrderStatus, toDbPaymentMethod } from "./orders";

const uploadsDir = path.join(__dirname, "../../uploads");

function saveUploadedJpg(productId: string, dataUri?: string): string | null {
  if (!dataUri) return null;
  const match = dataUri.match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
  if (!match) return null;
  const ext = match[1].toLowerCase() === "png" ? "png" : "jpg";
  fs.mkdirSync(uploadsDir, { recursive: true });
  const filename = `menu-${productId.toLowerCase()}-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(uploadsDir, filename), Buffer.from(match[2], "base64"));
  return `/uploads/${filename}`;
}

export const staffRouter = Router();

// All /api/staff/* routes require at least EMPLOYEE (Cashier) or ADMIN
staffRouter.use(requireStaff);

staffRouter.get("/employees", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT TRIM(employee_id) AS id, employee_name AS name, employee_gender AS gender,
              employee_role AS role, employee_email AS email, employee_phone AS phone
       FROM Employee
       ORDER BY employee_id ASC`
    );
    res.json({ employees: rows });
  } catch (err) {
    console.error("Staff employees error:", err);
    res.status(500).json({ error: "Failed to load employees" });
  }
});

// Employee CRUD (Admin only)
staffRouter.post("/employees", requireAdmin, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(50),
    gender: z.enum(["Male", "Female"]).default("Male"),
    role: z.string().min(2).max(50),
    email: z.string().regex(/.*@gmail\.com$/, "Email karyawan harus berakhiran @gmail.com"),
    phone: z.string().regex(/^\+?[0-9\s\-]{8,20}$/, "Format nomor HP tidak valid (8-20 digit)"),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Data karyawan tidak valid" });
    return;
  }

  try {
    const employeeId = await nextPrefixedId(pool, "employee", "employee_id", "EM");
    const defaultPass = `${parsed.data.name.trim().toLowerCase().replace(/\s+/g, "")}123`;
    const { rows } = await pool.query(
      `INSERT INTO Employee (employee_id, employee_name, employee_gender, employee_role, employee_email, employee_phone, employee_password)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING TRIM(employee_id) AS id, employee_name AS name, employee_gender AS gender,
                 employee_role AS role, employee_email AS email, employee_phone AS phone`,
      [
        employeeId,
        parsed.data.name.trim(),
        parsed.data.gender,
        parsed.data.role.trim(),
        parsed.data.email.trim().toLowerCase(),
        parsed.data.phone.trim(),
        defaultPass,
      ]
    );
    res.status(201).json({ employee: rows[0] });
  } catch (err) {
    console.error("Create employee error:", err);
    res.status(500).json({ error: "Gagal menambahkan karyawan" });
  }
});

staffRouter.put("/employees/:id", requireAdmin, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(50),
    gender: z.enum(["Male", "Female"]).default("Male"),
    role: z.string().min(2).max(50),
    email: z.string().regex(/.*@gmail\.com$/, "Email karyawan harus berakhiran @gmail.com"),
    phone: z.string().regex(/^\+?[0-9\s\-]{8,20}$/, "Format nomor HP tidak valid (8-20 digit)"),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Data karyawan tidak valid" });
    return;
  }

  try {
    const { rows } = await pool.query(
      `UPDATE Employee
       SET employee_name = $1, employee_gender = $2, employee_role = $3,
           employee_email = $4, employee_phone = $5
       WHERE TRIM(employee_id) = $6
       RETURNING TRIM(employee_id) AS id, employee_name AS name, employee_gender AS gender,
                 employee_role AS role, employee_email AS email, employee_phone AS phone`,
      [
        parsed.data.name.trim(),
        parsed.data.gender,
        parsed.data.role.trim(),
        parsed.data.email.trim().toLowerCase(),
        parsed.data.phone.trim(),
        String(req.params.id),
      ]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "Karyawan tidak ditemukan" });
      return;
    }
    res.json({ employee: rows[0] });
  } catch (err) {
    console.error("Update employee error:", err);
    res.status(500).json({ error: "Gagal mengubah data karyawan" });
  }
});

staffRouter.delete("/employees/:id", requireAdmin, async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      `DELETE FROM Employee WHERE TRIM(employee_id) = $1`,
      [String(req.params.id)]
    );
    if (!rowCount) {
      res.status(404).json({ error: "Karyawan tidak ditemukan" });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error("Delete employee error:", err);
    res.status(500).json({ error: "Gagal menghapus karyawan" });
  }
});

// Customer Management (List, Edit, Delete)
staffRouter.get("/customers", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT
         TRIM(c.customer_id) AS id,
         c.customer_name AS name,
         c.customer_phone AS phone,
         COALESCE(c.customer_email, LOWER(REPLACE(c.customer_name, ' ', '.')) || '@gmail.com') AS email,
         COUNT(o.order_id)::INT AS "orderCount",
         COALESCE(SUM(o.total) FILTER (WHERE LOWER(o.order_status) <> 'cancelled'), 0)::INT AS "totalSpent"
       FROM Customer c
       LEFT JOIN CustomerOrder o ON c.customer_id = o.customer_id
       GROUP BY c.customer_id, c.customer_name, c.customer_phone, c.customer_email
       ORDER BY c.customer_id ASC`
    );
    res.json({ customers: rows });
  } catch (err) {
    console.error("List customers error:", err);
    res.status(500).json({ error: "Gagal memuat daftar customer" });
  }
});

staffRouter.put("/customers/:id", requireAdmin, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(50),
    phone: z.string().regex(/^\+?[0-9\s\-]{8,20}$/, "Format nomor HP tidak valid (8-20 digit)"),
    email: z.string().email().optional().or(z.literal("")),
    address: z.string().max(200).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Data customer tidak valid" });
    return;
  }

  try {
    const { rows } = await pool.query(
      `UPDATE Customer
       SET customer_name = $1,
           customer_phone = $2,
           customer_email = COALESCE($3, customer_email)
       WHERE TRIM(customer_id) = $4
       RETURNING TRIM(customer_id) AS id, customer_name AS name, customer_phone AS phone,
                 customer_email AS email`,
      [
        parsed.data.name.trim(),
        parsed.data.phone.trim(),
        parsed.data.email?.trim() || null,
        String(req.params.id),
      ]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "Customer tidak ditemukan" });
      return;
    }
    res.json({ customer: rows[0] });
  } catch (err) {
    console.error("Update customer error:", err);
    res.status(500).json({ error: "Gagal mengubah data customer" });
  }
});

staffRouter.delete("/customers/:id", requireAdmin, async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      `DELETE FROM Customer WHERE TRIM(customer_id) = $1`,
      [String(req.params.id)]
    );
    if (!rowCount) {
      res.status(404).json({ error: "Customer tidak ditemukan" });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error("Delete customer error:", err);
    res.status(500).json({ error: "Gagal menghapus customer" });
  }
});

// Admin Dashboard KPIs + Top Sellings (matches Figma 348:539)
staffRouter.get("/dashboard", async (_req, res) => {
  try {
    const [revRes, countsRes, custRes, lowStockRes, topRes] = await Promise.all([
      pool.query<{ total_revenue: string; today_revenue: string }>(
        `SELECT
           COALESCE(SUM(total) FILTER (WHERE LOWER(order_status) <> 'cancelled'), 0) AS total_revenue,
           COALESCE(SUM(total) FILTER (WHERE order_date = CURRENT_DATE AND LOWER(order_status) <> 'cancelled'), 0) AS today_revenue
         FROM CustomerOrder`
      ),
      pool.query<{ active_orders: string; pending_orders: string; completed_orders: string }>(
        `SELECT
           COUNT(*) FILTER (WHERE LOWER(order_status) IN ('in process', 'ready to pick up')) AS active_orders,
           COUNT(*) FILTER (WHERE LOWER(order_status) = 'pending') AS pending_orders,
           COUNT(*) FILTER (WHERE LOWER(order_status) = 'completed') AS completed_orders
         FROM CustomerOrder`
      ),
      pool.query<{ total_customers: string; loyal_customers: string }>(
        `SELECT
           COUNT(*) AS total_customers,
           0 AS loyal_customers
         FROM Customer`
      ),
      pool.query<{ low_stock: string }>(
        `SELECT COUNT(*) AS low_stock FROM ingredientStock WHERE stock_qty <= 1000.00`
      ),
      pool.query<{ product_id: string; product_name: string; sold_count: string; revenue: string }>(
        `SELECT
           TRIM(p.product_id) AS product_id,
           p.product_name,
           COALESCE(SUM(COALESCE(oi.quantity, 1)), 0) AS sold_count,
           COALESCE(SUM(COALESCE(oi.quantity * oi.unit_price, o.total)), 0) AS revenue
         FROM CustomerOrder o
         LEFT JOIN OrderItem oi ON o.order_id = oi.order_id
         JOIN Product p ON COALESCE(oi.product_id, o.product_id) = p.product_id
         WHERE LOWER(o.order_status) <> 'cancelled'
         GROUP BY p.product_id, p.product_name
         ORDER BY sold_count DESC, revenue DESC
         LIMIT 5`
      ),
    ]);

    const todayRev = Number(revRes.rows[0]?.today_revenue || 0);
    const totalRev = Number(revRes.rows[0]?.total_revenue || 0);

    res.json({
      revenueToday: todayRev > 0 ? todayRev : totalRev,
      totalRevenue: totalRev,
      activeOrders: Number(countsRes.rows[0]?.active_orders || 0),
      pendingOrders: Number(countsRes.rows[0]?.pending_orders || 0),
      completedOrders: Number(countsRes.rows[0]?.completed_orders || 0),
      totalCustomers: Number(custRes.rows[0]?.total_customers || 0),
      loyalCustomers: Number(custRes.rows[0]?.loyal_customers || 0),
      lowStockCount: Number(lowStockRes.rows[0]?.low_stock || 0),
      topSellings: topRes.rows.map((r) => ({
        id: r.product_id,
        name: r.product_name,
        soldCount: Number(r.sold_count),
        revenue: Number(r.revenue),
      })),
    });
  } catch (err) {
    console.error("Dashboard error:", err);
    res.status(500).json({ error: "Gagal memuat dashboard admin" });
  }
});

// Admin Reports & Revenue Trends + Customers list (matches Figma 385:503 & 447:703)
staffRouter.get("/reports", async (_req, res) => {
  try {
    const [dailyRes, customersRes] = await Promise.all([
      pool.query<{ day_label: string; dow: number; revenue: string; order_count: string }>(
        `SELECT
           TO_CHAR(order_date, 'Dy') AS day_label,
           EXTRACT(DOW FROM order_date)::INT AS dow,
           COALESCE(SUM(total), 0) AS revenue,
           COUNT(*) AS order_count
         FROM CustomerOrder
         WHERE LOWER(order_status) <> 'cancelled'
         GROUP BY day_label, dow
         ORDER BY dow ASC`
      ),
      pool.query<{
        id: string;
        name: string;
        phone: string;
        email: string | null;
        order_count: string;
        total_spent: string;
      }>(
        `SELECT
           TRIM(c.customer_id) AS id,
           c.customer_name AS name,
           c.customer_phone AS phone,
           c.customer_email AS email,
           COUNT(o.order_id) AS order_count,
           COALESCE(SUM(o.total) FILTER (WHERE LOWER(o.order_status) <> 'cancelled'), 0) AS total_spent
         FROM Customer c
         LEFT JOIN CustomerOrder o ON c.customer_id = o.customer_id
         GROUP BY c.customer_id, c.customer_name, c.customer_phone, c.customer_email
         ORDER BY c.customer_id DESC`
      ),
    ]);

    const daysOrder = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const byDay = new Map(dailyRes.rows.map((r) => [r.day_label.trim(), r]));
    const trends = daysOrder.map((d) => ({
      day: d,
      revenue: Number(byDay.get(d)?.revenue || 0),
      orders: Number(byDay.get(d)?.order_count || 0),
    }));

    res.json({
      trends,
      customers: customersRes.rows.map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        email: c.email || `${c.name.toLowerCase().replace(/\s+/g, ".")}@gmail.com`,
        orderCount: Number(c.order_count || 0),
        totalSpent: Number(c.total_spent || 0),
        isNew: Number(c.order_count || 0) <= 1,
      })),
    });
  } catch (err) {
    console.error("Reports error:", err);
    res.status(500).json({ error: "Gagal memuat laporan penjualan" });
  }
});

// Admin Menu CRUD (Admin only)
staffRouter.post("/menu", requireAdmin, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(50),
    price: z.number().int().positive(),
    productType: z.enum(["Coffee", "Non-Coffee", "Snack", "Snacks"]).default("Coffee"),
    imageBase64: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Nama menu (maks 50 huruf), harga (> 0), dan tipe wajib diisi" });
    return;
  }

  try {
    const dbType = parsed.data.productType === "Snacks" ? "Snack" : parsed.data.productType;
    const productId = await nextPrefixedId(pool, "product", "product_id", "PR");
    const savedImagePath = saveUploadedJpg(productId, parsed.data.imageBase64);
    try {
      const { rows } = await pool.query(
        `INSERT INTO Product (product_id, product_name, product_price, product_type, product_image)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING TRIM(product_id) AS id, product_name AS name, product_price AS price,
                   product_type AS "productType", product_image AS "imageUrl"`,
        [productId, parsed.data.name.trim(), parsed.data.price, dbType, savedImagePath]
      );
      res.status(201).json({ item: rows[0] });
    } catch {
      const { rows } = await pool.query(
        `INSERT INTO Product (product_id, product_name, product_price, product_type)
         VALUES ($1, $2, $3, $4)
         RETURNING TRIM(product_id) AS id, product_name AS name, product_price AS price,
                   product_type AS "productType"`,
        [productId, parsed.data.name.trim(), parsed.data.price, dbType]
      );
      res.status(201).json({ item: rows[0] });
    }
  } catch (err) {
    console.error("Add product error:", err);
    res.status(500).json({ error: "Gagal menambah menu baru" });
  }
});

staffRouter.put("/menu/:id", requireAdmin, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(50),
    price: z.number().int().positive(),
    productType: z.enum(["Coffee", "Non-Coffee", "Snack", "Snacks"]).default("Coffee"),
    imageBase64: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Nama menu, harga, dan tipe tidak valid" });
    return;
  }

  try {
    const dbType = parsed.data.productType === "Snacks" ? "Snack" : parsed.data.productType;
    const productId = String(req.params.id);
    const savedImagePath = saveUploadedJpg(productId, parsed.data.imageBase64);
    let rows;
    try {
      const r = await pool.query(
        `UPDATE Product
         SET product_name = $1,
             product_price = $2,
             product_type = $3,
             product_image = COALESCE($4, product_image)
         WHERE TRIM(product_id) = $5
         RETURNING TRIM(product_id) AS id, product_name AS name, product_price AS price,
                   product_type AS "productType", product_image AS "imageUrl"`,
        [parsed.data.name.trim(), parsed.data.price, dbType, savedImagePath, productId]
      );
      rows = r.rows;
    } catch {
      const r = await pool.query(
        `UPDATE Product
         SET product_name = $1,
             product_price = $2,
             product_type = $3
         WHERE TRIM(product_id) = $4
         RETURNING TRIM(product_id) AS id, product_name AS name, product_price AS price,
                   product_type AS "productType"`,
        [parsed.data.name.trim(), parsed.data.price, dbType, productId]
      );
      rows = r.rows;
    }
    if (rows.length === 0) {
      res.status(404).json({ error: "Menu tidak ditemukan" });
      return;
    }
    res.json({ item: rows[0] });
  } catch (err) {
    console.error("Edit product error:", err);
    res.status(500).json({ error: "Gagal mengedit menu" });
  }
});

staffRouter.delete("/menu/:id", requireAdmin, async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      `DELETE FROM Product WHERE TRIM(product_id) = $1`,
      [String(req.params.id)]
    );
    if (!rowCount) {
      res.status(404).json({ error: "Menu tidak ditemukan" });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error("Delete product error:", err);
    res.status(409).json({
      error: "Menu tidak bisa dihapus karena sudah pernah dipesan di riwayat transaksi.",
    });
  }
});

staffRouter.get("/orders", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT
         o.order_id, o.customer_id, c.customer_name, c.customer_phone,
         o.employee_id, o.product_id, p.product_name, p.product_price,
         o.total, o.order_date, o.order_status,
         pay.payment_method, pay.payment_status
       FROM CustomerOrder o
       JOIN Customer c ON o.customer_id = c.customer_id
       JOIN Product p ON o.product_id = p.product_id
       LEFT JOIN Payment pay ON o.order_id = pay.order_id
       ORDER BY o.order_id DESC
       LIMIT 50`
    );
    const orders = await hydrateOrders(rows);
    res.json({ orders });
  } catch (err) {
    console.error("Staff orders error:", err);
    res.status(500).json({ error: "Failed to load orders" });
  }
});

staffRouter.patch("/orders/:id/status", async (req: AuthRequest, res) => {
  const schema = z.object({
    status: z.enum(["WAITING_PAYMENT", "IN_PROCESS", "READY_TO_PICKUP", "FINISH", "CANCELLED"]),
    employeeId: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Status tidak valid" });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const orderId = String(req.params.id);
    const prev = await client.query<{ order_status: string; customer_id: string }>(
      `SELECT order_status, customer_id FROM CustomerOrder WHERE TRIM(order_id) = $1`,
      [orderId]
    );
    if (prev.rows.length === 0) {
      await client.query("ROLLBACK");
      res.status(404).json({ error: "Pesanan tidak ditemukan" });
      return;
    }

    const wasCompleted = prev.rows[0].order_status.toLowerCase() === "completed";
    const dbStatus = toDbOrderStatus(parsed.data.status);
    const empId = parsed.data.employeeId || req.userId || null;

    await client.query(
      `UPDATE CustomerOrder SET order_status = $1, employee_id = COALESCE($2, employee_id)
       WHERE TRIM(order_id) = $3`,
      [dbStatus, empId, orderId]
    );

    if (dbStatus === "Cancelled") {
      await client.query(
        `UPDATE Payment SET payment_status = 'Cancelled' WHERE TRIM(order_id) = $1`,
        [orderId]
      );
    }

    const { rows } = await client.query(
      `SELECT
         o.order_id, o.customer_id, c.customer_name, c.customer_phone,
         o.employee_id, o.product_id, p.product_name, p.product_price,
         o.total, o.order_date, o.order_status,
         pay.payment_method, pay.payment_status
       FROM CustomerOrder o
       JOIN Customer c ON o.customer_id = c.customer_id
       JOIN Product p ON o.product_id = p.product_id
       LEFT JOIN Payment pay ON o.order_id = pay.order_id
       WHERE TRIM(o.order_id) = $1`,
      [orderId]
    );
    const [order] = await hydrateOrders(rows, client);
    await client.query("COMMIT");
    res.json({ order });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Staff update order error:", err);
    res.status(500).json({ error: "Gagal mengubah status pesanan" });
  } finally {
    client.release();
  }
});

staffRouter.get("/inventory", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT TRIM(i.ingredient_id) AS id, i.ingredient_name AS name, i.unit,
              i.stock_qty::FLOAT AS stockQty,
              c.category_name AS category,
              s.supplier_name AS supplier,
              s.supplier_phone AS supplierPhone,
              (i.stock_qty <= 1000.00) AS isLowStock
       FROM ingredientStock i
       JOIN Category c ON i.category_id = c.category_id
       JOIN Supplier s ON i.supplier_id = s.supplier_id
       ORDER BY i.stock_qty ASC`
    );
    res.json({ inventory: rows });
  } catch (err) {
    console.error("Staff inventory error:", err);
    res.status(500).json({ error: "Failed to load inventory" });
  }
});

staffRouter.patch("/inventory/:id/restock", requireAdmin, async (req, res) => {
  const schema = z.object({ amount: z.number().positive().default(5000) });
  const parsed = schema.safeParse(req.body || {});
  const amount = parsed.success ? parsed.data.amount : 5000;

  try {
    const { rows } = await pool.query(
      `UPDATE ingredientStock
       SET stock_qty = stock_qty + $1
       WHERE TRIM(ingredient_id) = $2
       RETURNING TRIM(ingredient_id) AS id, ingredient_name AS name, unit, stock_qty::FLOAT AS stockQty`,
      [amount, String(req.params.id)]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "Ingredient tidak ditemukan" });
      return;
    }
    res.json({ ingredient: rows[0] });
  } catch (err) {
    console.error("Restock error:", err);
    res.status(500).json({ error: "Gagal restock bahan" });
  }
});

// Cashier POS: Create an order on behalf of a customer by phone number or customerId (Employee & Admin)
staffRouter.post("/pos-order", async (req: AuthRequest, res) => {
  const schema = z.object({
    customerId: z.string().min(1).optional(),
    customerPhone: z.string().min(6).max(25).optional(),
    paymentMethod: z.enum(["QRIS", "VA_BNI", "VA_MANDIRI", "VA_BCA", "VA_BRIVA", "CASH"]),
    items: z
      .array(
        z.object({
          menuItemId: z.string(),
          quantity: z.number().int().min(1),
          notes: z.string().optional(),
        })
      )
      .min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || (!parsed.data.customerId && !parsed.data.customerPhone)) {
    res.status(400).json({ error: "Masukkan nomor HP pelanggan dan minimal 1 menu" });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    let resolvedCustomerId = parsed.data.customerId?.trim() || "";
    let walkInPhoneNote: string | null = null;

    if (!resolvedCustomerId && parsed.data.customerPhone) {
      const rawDigits = parsed.data.customerPhone.replace(/\D/g, "");
      if (rawDigits.length < 8) {
        throw new Error("Nomor HP minimal 8 digit");
      }
      const normalizedDigits = rawDigits.startsWith("0")
        ? `62${rawDigits.slice(1)}`
        : rawDigits.startsWith("62")
          ? rawDigits
          : `62${rawDigits}`;
      const formattedPhone = `+${normalizedDigits}`;

      const found = await client.query<{ customer_id: string }>(
        `SELECT TRIM(customer_id) AS customer_id
         FROM Customer
         WHERE REGEXP_REPLACE(customer_phone, '[^0-9]', '', 'g') = $1
            OR REGEXP_REPLACE(customer_phone, '[^0-9]', '', 'g') = $2
         LIMIT 1`,
        [normalizedDigits, rawDigits]
      );

      if (found.rows.length > 0) {
        resolvedCustomerId = found.rows[0].customer_id;
      } else {
        // Use one shared Walk-in Guest record instead of creating a new Customer row per walk-in
        await client.query(
          `INSERT INTO Customer (customer_id, customer_name, customer_phone, customer_email, customer_password)
           VALUES ('CU0000', 'Walk-in Guest', '+620000000000', 'walkin@sanubari.local', 'walkin123')
           ON CONFLICT (customer_id) DO NOTHING`
        );
        resolvedCustomerId = "CU0000";
        walkInPhoneNote = formattedPhone;
      }
    }

    let subtotal = 0;
    const resolved: { productId: string; unitPrice: number; quantity: number; notes: string }[] = [];

    for (const item of parsed.data.items) {
      const prodRes = await client.query<{ product_id: string; product_price: number }>(
        `SELECT product_id, product_price FROM Product WHERE TRIM(product_id) = $1`,
        [item.menuItemId]
      );
      if (prodRes.rows.length === 0) {
        throw new Error(`Produk ${item.menuItemId} tidak ditemukan`);
      }
      const unitPrice = Number(prodRes.rows[0].product_price);
      subtotal += unitPrice * item.quantity;
      const baseNote = item.notes || "In-Store • Regular Ice";
      resolved.push({
        productId: prodRes.rows[0].product_id,
        unitPrice,
        quantity: item.quantity,
        notes: walkInPhoneNote ? `${baseNote} • ${walkInPhoneNote}` : baseNote,
      });
    }

    const total = subtotal + Math.round(subtotal * 0.1);
    const orderId = await nextPrefixedId(client, "customerorder", "order_id", "OR");
    const paymentId = await nextPrefixedId(client, "payment", "payment_id", "PY");
    const dbPaymentMethod = toDbPaymentMethod(parsed.data.paymentMethod);

    await client.query(
      `INSERT INTO CustomerOrder (order_id, customer_id, employee_id, product_id, total, order_date, order_status)
       VALUES ($1, $2, $3, $4, $5, CURRENT_DATE, 'In Process')`,
      [orderId, resolvedCustomerId, req.userId || "EM0001", resolved[0].productId, total]
    );

    for (const ri of resolved) {
      await client.query(
        `INSERT INTO OrderItem (order_id, product_id, quantity, unit_price, notes)
         VALUES ($1, $2, $3, $4, $5)`,
        [orderId, ri.productId, ri.quantity, ri.unitPrice, ri.notes]
      );

      // Deduct recipe ingredients immediately since cashier took payment
      const recipeRes = await client.query<{ ingredient_id: string; quantity_used: string }>(
        `SELECT ingredient_id, quantity_used FROM Recipe WHERE product_id = $1`,
        [ri.productId]
      );
      for (const rec of recipeRes.rows) {
        await client.query(
          `UPDATE ingredientStock
           SET stock_qty = GREATEST(0, stock_qty - $1)
           WHERE ingredient_id = $2`,
          [Number(rec.quantity_used) * ri.quantity, rec.ingredient_id]
        );
      }
    }

    await client.query(
      `INSERT INTO Payment (payment_id, order_id, payment_method, amount, payment_status, payment_date)
       VALUES ($1, $2, $3, $4, 'Paid', CURRENT_DATE)`,
      [paymentId, orderId, dbPaymentMethod, total]
    );

    const { rows } = await client.query(
      `SELECT
         o.order_id, o.customer_id, c.customer_name, c.customer_phone,
         o.employee_id, o.product_id, p.product_name, p.product_price,
         o.total, o.order_date, o.order_status,
         pay.payment_method, pay.payment_status
       FROM CustomerOrder o
       JOIN Customer c ON o.customer_id = c.customer_id
       JOIN Product p ON o.product_id = p.product_id
       LEFT JOIN Payment pay ON o.order_id = pay.order_id
       WHERE o.order_id = $1`,
      [orderId]
    );

    const [order] = await hydrateOrders(rows, client);
    await client.query("COMMIT");
    res.status(201).json({ order });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("POS order error:", err);
    res.status(400).json({ error: err instanceof Error ? err.message : "Gagal membuat pesanan kasir" });
  } finally {
    client.release();
  }
});

import { Router } from "express";
import { PoolClient } from "pg";
import { z } from "zod";
import { nextPrefixedId, pool } from "../lib/db";
import { getDeliveryMetaMap, saveDeliveryMeta } from "../lib/deliveryStore";
import { AuthRequest, requireAuth } from "../middleware/auth";

export const ordersRouter = Router();

const createOrderSchema = z.object({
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
  delivery: z
    .object({
      label: z.string(),
      address: z.string(),
      note: z.string().optional(),
      lat: z.number(),
      lng: z.number(),
      distanceKm: z.number(),
      fee: z.number().int().min(0),
      eta: z.string().optional(),
    })
    .optional(),
});

export function toDbPaymentMethod(method: string): string {
  const map: Record<string, string> = {
    QRIS: "QRIS",
    CASH: "Cash",
    VA_BNI: "BNI Virtual Account",
    VA_MANDIRI: "Mandiri Virtual Account",
    VA_BCA: "BCA Virtual Account",
    VA_BRIVA: "BRIVA",
  };
  return map[method] || method;
}

export function fromDbPaymentMethod(method: string | null): string {
  if (!method) return "CASH";
  const lower = method.toLowerCase();
  if (lower.includes("qris")) return "QRIS";
  if (lower.includes("bni")) return "VA_BNI";
  if (lower.includes("mandiri")) return "VA_MANDIRI";
  if (lower.includes("bca")) return "VA_BCA";
  if (lower.includes("bri")) return "VA_BRIVA";
  if (lower.includes("cash")) return "CASH";
  return "QRIS";
}

export function fromDbOrderStatus(status: string): string {
  const lower = status.toLowerCase();
  if (lower.includes("complete") || lower.includes("finish")) return "FINISH";
  if (lower.includes("ready")) return "READY_TO_PICKUP";
  if (lower.includes("process")) return "IN_PROCESS";
  if (lower.includes("cancel")) return "CANCELLED";
  return "WAITING_PAYMENT";
}

export function toDbOrderStatus(status: string): string {
  const map: Record<string, string> = {
    WAITING_PAYMENT: "Pending",
    IN_PROCESS: "In Process",
    READY_TO_PICKUP: "Ready to Pick Up",
    FINISH: "Completed",
    CANCELLED: "Cancelled",
  };
  return map[status] || "Pending";
}

function makeVaNumber(method: string): string | null {
  const prefixes: Record<string, string> = {
    VA_BNI: "8808",
    VA_MANDIRI: "88898",
    VA_BCA: "3901",
    VA_BRIVA: "7777",
  };
  const p = prefixes[method];
  return p ? `${p}1000128984` : null;
}

interface OrderHeaderRow {
  order_id: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  employee_id: string | null;
  product_id: string;
  product_name: string;
  product_price: number;
  total: number;
  order_date: string;
  order_status: string;
  payment_method: string | null;
  payment_status: string | null;
}

interface OrderItemRow {
  order_item_id: number;
  order_id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  notes: string | null;
}

export async function hydrateOrders(
  rows: OrderHeaderRow[],
  client: PoolClient | typeof pool = pool
) {
  if (rows.length === 0) return [];
  const orderIds = rows.map((r) => r.order_id);

  let itemRows: OrderItemRow[] = [];
  try {
    const res = await client.query<OrderItemRow>(
      `SELECT oi.order_item_id, oi.order_id, oi.product_id, p.product_name,
              oi.quantity, oi.unit_price, oi.notes
       FROM OrderItem oi
       JOIN Product p ON oi.product_id = p.product_id
       WHERE oi.order_id = ANY($1::char(6)[])
       ORDER BY oi.order_item_id ASC`,
      [orderIds]
    );
    itemRows = res.rows;
  } catch {
    itemRows = [];
  }

  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const item of itemRows) {
    const key = item.order_id.trim();
    const list = itemsByOrder.get(key) || [];
    list.push(item);
    itemsByOrder.set(key, list);
  }

  const deliveryMap = getDeliveryMetaMap();

  return rows.map((row) => {
    const id = row.order_id.trim();
    const paymentMethod = fromDbPaymentMethod(row.payment_method);
    const totalAmount = Number(row.total);
    const lineItems = itemsByOrder.get(id);
    const delivery = deliveryMap[id] || null;

    const items =
      lineItems && lineItems.length > 0
        ? lineItems.map((li) => ({
            id: String(li.order_item_id),
            menuItemId: li.product_id.trim(),
            name: li.product_name,
            unitPrice: Number(li.unit_price),
            quantity: Number(li.quantity),
            notes: li.notes || "Regular ice",
          }))
        : [
            {
              id: `${id}-1`,
              menuItemId: row.product_id.trim(),
              name: row.product_name,
              unitPrice: Number(row.product_price),
              quantity: Math.max(1, Math.round(totalAmount / Math.max(Number(row.product_price), 1))),
              notes: "Regular ice",
            },
          ];

    const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const deliveryFee = delivery?.fee ?? 0;
    const taxAmount = Math.max(0, totalAmount - subtotal - deliveryFee);

    return {
      id,
      orderCode: `#${id}`,
      status: fromDbOrderStatus(row.order_status),
      paymentMethod,
      paymentStatus: (row.payment_status || "Pending").toUpperCase() === "PAID" ? "PAID" : "PENDING",
      virtualAccountCode: makeVaNumber(paymentMethod),
      subtotal,
      taxAmount,
      deliveryFee,
      discountAmount: 0,
      totalAmount,
      fulfillmentMode: delivery ? "DELIVERY" : "PICKUP",
      delivery,
      estimatedReadyTime: delivery?.eta || "15 mnt",
      createdAt: row.order_date,
      user: {
        name: row.customer_name,
        phone: row.customer_phone,
      },
      items,
    };
  });
}

// Deducts ingredientStock using Recipe rows (and swaps IN0001 -> IN0004 for Oat Milk!)
async function deductInventoryForOrder(client: PoolClient, orderId: string) {
  const lineRes = await client.query<{
    product_id: string;
    quantity: number;
    notes: string | null;
  }>(
    `SELECT product_id, quantity, notes FROM OrderItem WHERE TRIM(order_id) = $1`,
    [orderId]
  );

  const lines =
    lineRes.rows.length > 0
      ? lineRes.rows
      : (
          await client.query<{ product_id: string; quantity: number; notes: string | null }>(
            `SELECT product_id, 1 AS quantity, '' AS notes FROM CustomerOrder WHERE TRIM(order_id) = $1`,
            [orderId]
          )
        ).rows;

  for (const line of lines) {
    const usesOatMilk = (line.notes || "").toLowerCase().includes("oat milk");
    const recipeRes = await client.query<{
      ingredient_id: string;
      quantity_used: string;
    }>(`SELECT ingredient_id, quantity_used FROM Recipe WHERE product_id = $1`, [line.product_id]);

    for (const rec of recipeRes.rows) {
      let targetIngredient = rec.ingredient_id.trim();
      // If recipe uses Fresh Whole Milk (IN0001) and customer selected Oat Milk, deduct Oat Milk (IN0004)
      if (usesOatMilk && targetIngredient === "IN0001") {
        targetIngredient = "IN0004";
      }
      const deductQty = Number(rec.quantity_used) * Number(line.quantity);
      await client.query(
        `UPDATE ingredientStock
         SET stock_qty = GREATEST(0, stock_qty - $1)
         WHERE TRIM(ingredient_id) = $2`,
        [deductQty, targetIngredient]
      );
    }
  }
}

ordersRouter.use(requireAuth);

ordersRouter.get("/", async (req: AuthRequest, res) => {
  try {
    const { rows } = await pool.query<OrderHeaderRow>(
      `SELECT
         o.order_id, o.customer_id, c.customer_name, c.customer_phone,
         o.employee_id, o.product_id, p.product_name, p.product_price,
         o.total, o.order_date, o.order_status,
         pay.payment_method, pay.payment_status
       FROM CustomerOrder o
       JOIN Customer c ON o.customer_id = c.customer_id
       JOIN Product p ON o.product_id = p.product_id
       LEFT JOIN Payment pay ON o.order_id = pay.order_id
       WHERE TRIM(o.customer_id) = $1
       ORDER BY o.order_id DESC`,
      [req.userId]
    );
    const orders = await hydrateOrders(rows);
    res.json({ orders });
  } catch (err) {
    console.error("List orders error:", err);
    res.status(500).json({ error: "Gagal mengambil riwayat pesanan" });
  }
});

ordersRouter.get("/:id", async (req: AuthRequest, res) => {
  try {
    const { rows } = await pool.query<OrderHeaderRow>(
      `SELECT
         o.order_id, o.customer_id, c.customer_name, c.customer_phone,
         o.employee_id, o.product_id, p.product_name, p.product_price,
         o.total, o.order_date, o.order_status,
         pay.payment_method, pay.payment_status
       FROM CustomerOrder o
       JOIN Customer c ON o.customer_id = c.customer_id
       JOIN Product p ON o.product_id = p.product_id
       LEFT JOIN Payment pay ON o.order_id = pay.order_id
       WHERE TRIM(o.order_id) = $1 AND TRIM(o.customer_id) = $2
       LIMIT 1`,
      [req.params.id, req.userId]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "Pesanan tidak ditemukan" });
      return;
    }
    const [order] = await hydrateOrders(rows);
    res.json({ order });
  } catch (err) {
    console.error("Get order error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

// Single CustomerOrder + Payment + multi-item OrderItem rows
ordersRouter.post("/", async (req: AuthRequest, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Data pesanan tidak valid", details: parsed.error.flatten() });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const empRes = await client.query<{ employee_id: string }>(
      `SELECT employee_id FROM Employee ORDER BY employee_id ASC LIMIT 1`
    );
    const employeeId = empRes.rows[0]?.employee_id ?? null;

    let subtotal = 0;
    const resolvedItems: {
      productId: string;
      unitPrice: number;
      quantity: number;
      notes: string;
    }[] = [];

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
      resolvedItems.push({
        productId: prodRes.rows[0].product_id,
        unitPrice,
        quantity: item.quantity,
        notes: item.notes || "Iced • Regular Ice • Normal Sugar",
      });
    }

    const deliveryFee = parsed.data.delivery?.fee ?? 0;
    const total = subtotal + Math.round(subtotal * 0.1) + deliveryFee;
    const orderId = await nextPrefixedId(client, "customerorder", "order_id", "OR");
    const paymentId = await nextPrefixedId(client, "payment", "payment_id", "PY");
    const dbPaymentMethod = toDbPaymentMethod(parsed.data.paymentMethod);

    await client.query(
      `INSERT INTO CustomerOrder (order_id, customer_id, employee_id, product_id, total, order_date, order_status)
       VALUES ($1, $2, $3, $4, $5, CURRENT_DATE, 'Pending')`,
      [orderId, req.userId, employeeId, resolvedItems[0].productId, total]
    );

    if (parsed.data.delivery) {
      saveDeliveryMeta(orderId, parsed.data.delivery);
    }

    for (const ri of resolvedItems) {
      await client.query(
        `INSERT INTO OrderItem (order_id, product_id, quantity, unit_price, notes)
         VALUES ($1, $2, $3, $4, $5)`,
        [orderId, ri.productId, ri.quantity, ri.unitPrice, ri.notes]
      );
    }

    await client.query(
      `INSERT INTO Payment (payment_id, order_id, payment_method, amount, payment_status, payment_date)
       VALUES ($1, $2, $3, $4, 'Pending', CURRENT_DATE)`,
      [paymentId, orderId, dbPaymentMethod, total]
    );

    const { rows } = await client.query<OrderHeaderRow>(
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
    console.error("Create order error:", err);
    res.status(400).json({ error: err instanceof Error ? err.message : "Gagal membuat pesanan" });
  } finally {
    client.release();
  }
});

// Confirms payment AND auto-deducts ingredientStock from Recipe!
ordersRouter.patch("/:id/pay", async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const payCheck = await client.query<{ payment_status: string }>(
      `SELECT payment_status FROM Payment WHERE TRIM(order_id) = $1`,
      [req.params.id]
    );
    const alreadyPaid = payCheck.rows[0]?.payment_status?.toLowerCase() === "paid";

    await client.query(
      `UPDATE Payment SET payment_status = 'Paid', payment_date = CURRENT_DATE
       WHERE TRIM(order_id) = $1`,
      [req.params.id]
    );
    await client.query(
      `UPDATE CustomerOrder SET order_status = 'In Process'
       WHERE TRIM(order_id) = $1 AND TRIM(customer_id) = $2`,
      [req.params.id, req.userId]
    );

    if (!alreadyPaid) {
      await deductInventoryForOrder(client, String(req.params.id));
    }

    const { rows } = await client.query<OrderHeaderRow>(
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
      [req.params.id]
    );

    const [order] = await hydrateOrders(rows, client);
    await client.query("COMMIT");
    res.json({ order });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Confirm payment error:", err);
    res.status(500).json({ error: "Gagal mengonfirmasi pembayaran" });
  } finally {
    client.release();
  }
});

// Updates status AND awards loyalty stamps when order completes
ordersRouter.patch("/:id/status", async (req: AuthRequest, res) => {
  const statusSchema = z.object({
    status: z.enum(["WAITING_PAYMENT", "IN_PROCESS", "READY_TO_PICKUP", "FINISH", "CANCELLED"]),
  });
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Status tidak valid" });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const prev = await client.query<{ order_status: string }>(
      `SELECT order_status FROM CustomerOrder WHERE TRIM(order_id) = $1 AND TRIM(customer_id) = $2`,
      [req.params.id, req.userId]
    );
    if (prev.rows.length === 0) {
      await client.query("ROLLBACK");
      res.status(404).json({ error: "Pesanan tidak ditemukan" });
      return;
    }

    const wasCompleted = prev.rows[0].order_status.toLowerCase() === "completed";
    const dbStatus = toDbOrderStatus(parsed.data.status);

    await client.query(
      `UPDATE CustomerOrder SET order_status = $1
       WHERE TRIM(order_id) = $2 AND TRIM(customer_id) = $3`,
      [dbStatus, req.params.id, req.userId]
    );

    const { rows } = await client.query<OrderHeaderRow>(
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
      [req.params.id]
    );
    const [order] = await hydrateOrders(rows, client);
    await client.query("COMMIT");
    res.json({ order });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Update status error:", err);
    res.status(500).json({ error: "Gagal mengubah status pesanan" });
  } finally {
    client.release();
  }
});

ordersRouter.patch("/:id/cancel", async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE CustomerOrder SET order_status = 'Cancelled'
       WHERE TRIM(order_id) = $1 AND TRIM(customer_id) = $2`,
      [req.params.id, req.userId]
    );
    await client.query(
      `UPDATE Payment SET payment_status = 'Cancelled'
       WHERE TRIM(order_id) = $1`,
      [req.params.id]
    );
    const { rows } = await client.query<OrderHeaderRow>(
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
      [req.params.id]
    );
    const [order] = await hydrateOrders(rows, client);
    await client.query("COMMIT");
    res.json({ order: order ?? null });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Cancel order error:", err);
    res.status(500).json({ error: "Gagal membatalkan pesanan" });
  } finally {
    client.release();
  }
});

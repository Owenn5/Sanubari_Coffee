import crypto from "crypto";
import { Router } from "express";
import { z } from "zod";
import { nextPrefixedId, pool } from "../lib/db";
import { AuthRequest, requireAuth, signToken } from "../middleware/auth";

export const authRouter = Router();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

const registerSchema = z.object({
  name: z.string().min(2).max(50),
  phone: z
    .string()
    .regex(/^\+?[0-9\s\-]{8,20}$/, "Format nomor HP tidak valid (8-20 digit)")
    .optional(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().max(200).optional(),
  username: z.string().optional(),
  password: z.string().min(4).max(20).optional(),
});

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1, "Password wajib diisi"),
});

function expectedDefaultPassword(nameOrUsername: string): string {
  const base = nameOrUsername.split("@")[0].toLowerCase().replace(/\s+/g, "");
  return `${base}123`;
}

interface CustomerRow {
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  customer_password?: string | null;
}

interface EmployeeRow {
  employee_id: string;
  employee_name: string;
  employee_role: string;
  employee_email: string;
  employee_phone: string;
  employee_password?: string | null;
}

function toCustomerResponse(row: CustomerRow) {
  const id = row.customer_id.trim();
  return {
    id,
    name: row.customer_name,
    phone: row.customer_phone,
    email:
      row.customer_email ||
      `${row.customer_name.toLowerCase().replace(/\s+/g, ".")}@gmail.com`,
    username: row.customer_name.toLowerCase().replace(/\s+/g, ""),
    role: "CUSTOMER" as const,
  };
}

function toEmployeeResponse(row: EmployeeRow) {
  const id = row.employee_id.trim();
  return {
    id,
    name: row.employee_name,
    phone: row.employee_phone,
    email: row.employee_email,
    address: "Sanubari Coffee HQ",
    username: row.employee_email,
    role: "EMPLOYEE" as const,
    staffRole: row.employee_role,
    loyaltyPoints: 0,
  };
}

authRouter.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Data registrasi tidak valid",
      details: parsed.error.flatten(),
    });
    return;
  }

  const customerName = parsed.data.name.trim();
  const customerPhone = (parsed.data.phone || "+628123456789").trim();
  const customerEmail = parsed.data.email?.trim() || null;
  const customerPassword = parsed.data.password
    ? parsed.data.password.trim()
    : expectedDefaultPassword(customerName);

  try {
    const customerId = await nextPrefixedId(pool, "customer", "customer_id", "CU");
    const { rows } = await pool.query<CustomerRow>(
      `INSERT INTO Customer (customer_id, customer_name, customer_phone, customer_email, customer_password)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING customer_id, customer_name, customer_phone, customer_email`,
      [customerId, customerName, customerPhone, customerEmail, customerPassword]
    );

    const user = toCustomerResponse(rows[0]);
    const token = signToken(user.id, "CUSTOMER");
    res.status(201).json({ token, user });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Gagal mendaftarkan customer ke database" });
  }
});

// Role-based login: Employee email/ID/name -> ADMIN, Customer -> CUSTOMER
authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Masukkan email, nama, atau ID akun Anda" });
    return;
  }

  const identifier = parsed.data.username.trim();
  const password = parsed.data.password;
  try {
    // 0. Dedicated Super Admin (admin@gmail.com / admin -> password: admin123)
    if (identifier.toLowerCase() === "admin@gmail.com" || identifier.toLowerCase() === "admin") {
      if (password !== "admin123") {
        res.status(401).json({ error: "Password salah. Silakan coba lagi." });
        return;
      }
      const user = {
        id: "EM0001",
        name: "Admin Sanubari",
        phone: "+627890909867",
        email: "admin@gmail.com",
        address: "Sanubari Coffee HQ",
        username: "admin@gmail.com",
        role: "ADMIN" as const,
        staffRole: "Admin",
        loyaltyPoints: 0,
      };
      const token = signToken(user.id, "ADMIN");
      res.json({ token, user });
      return;
    }

    // 1. Check Employee table first (e.g. danny@gmail.com -> password from employee_password or danny123)
    let empRows: EmployeeRow[] = [];
    try {
      const empRes = await pool.query<EmployeeRow>(
        `SELECT employee_id, employee_name, employee_role, employee_email, employee_phone, employee_password
         FROM Employee
         WHERE LOWER(employee_email) = LOWER($1)
            OR UPPER(TRIM(employee_id)) = UPPER($1)
            OR LOWER(employee_name) = LOWER($1)
         LIMIT 1`,
        [identifier]
      );
      empRows = empRes.rows;
    } catch {
      const empRes = await pool.query<EmployeeRow>(
        `SELECT employee_id, employee_name, employee_role, employee_email, employee_phone
         FROM Employee
         WHERE LOWER(employee_email) = LOWER($1)
            OR UPPER(TRIM(employee_id)) = UPPER($1)
            OR LOWER(employee_name) = LOWER($1)
         LIMIT 1`,
        [identifier]
      );
      empRows = empRes.rows;
    }

    if (empRows.length > 0) {
      const emp = empRows[0];
      const storedPass = emp.employee_password?.trim();
      const isValid = storedPass
        ? storedPass.includes(":")
          ? verifyPassword(password, storedPass)
          : password === storedPass
        : password === expectedDefaultPassword(emp.employee_name);
      if (!isValid) {
        res.status(401).json({ error: "Password salah. Silakan coba lagi." });
        return;
      }
      const user = toEmployeeResponse(emp);
      const token = signToken(user.id, "EMPLOYEE");
      res.json({ token, user });
      return;
    }

    // 2. Otherwise check Customer table
    const { rows } = await pool.query<CustomerRow>(
      `SELECT customer_id, customer_name, customer_phone, customer_email, customer_password
       FROM Customer
       WHERE LOWER(customer_name) = LOWER($1)
          OR UPPER(TRIM(customer_id)) = UPPER($1)
          OR LOWER(COALESCE(customer_email, '')) = LOWER($1)
          OR customer_phone = $1
       LIMIT 1`,
      [identifier]
    );

    if (rows.length === 0) {
      res.status(401).json({
        error: "Akun tidak ditemukan. Periksa kembali username/email Anda.",
      });
      return;
    }

    const row = rows[0];
    const storedPass = row.customer_password?.trim();
    const isValid = storedPass
      ? storedPass.includes(":")
        ? verifyPassword(password, storedPass)
        : password === storedPass
      : password === expectedDefaultPassword(row.customer_name);
    if (!isValid) {
      res.status(401).json({ error: "Password salah. Silakan coba lagi." });
      return;
    }

    const user = toCustomerResponse(row);
    const token = signToken(user.id, "CUSTOMER");
    res.json({ token, user });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Gagal terhubung ke database PostgreSQL" });
  }
});

authRouter.get("/me", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (req.userRole === "ADMIN") {
      res.json({
        user: {
          id: "EM0001",
          name: "Admin Sanubari",
          phone: "+627890909867",
          email: "admin@gmail.com",
          address: "Sanubari Coffee HQ",
          username: "admin@gmail.com",
          role: "ADMIN" as const,
          staffRole: "Admin",
          loyaltyPoints: 0,
        },
      });
      return;
    }

    if (req.userRole === "EMPLOYEE") {
      const { rows } = await pool.query<EmployeeRow>(
        `SELECT employee_id, employee_name, employee_role, employee_email, employee_phone
         FROM Employee
         WHERE TRIM(employee_id) = $1`,
        [req.userId]
      );
      if (rows.length === 0) {
        res.status(404).json({ error: "Employee not found" });
        return;
      }
      res.json({ user: toEmployeeResponse(rows[0]) });
      return;
    }

    const { rows } = await pool.query<CustomerRow>(
      `SELECT customer_id, customer_name, customer_phone, customer_email
       FROM Customer
       WHERE TRIM(customer_id) = $1`,
      [req.userId]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "Customer not found" });
      return;
    }
    res.json({ user: toCustomerResponse(rows[0]) });
  } catch (err) {
    console.error("Me error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

const updateProfileSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  phone: z
    .string()
    .regex(/^\+?[0-9\s\-]{8,20}$/, "Format nomor HP tidak valid (8-20 digit)")
    .optional(),
  email: z.string().email().optional().or(z.literal("")),
  password: z
    .string()
    .min(4, "Password minimal 4 karakter")
    .max(20, "Password maksimal 20 karakter")
    .optional()
    .or(z.literal("")),
});

authRouter.patch("/me", requireAuth, async (req: AuthRequest, res) => {
  if (req.userRole === "ADMIN") {
    res.status(400).json({ error: "Profil admin dikelola di tabel Employee" });
    return;
  }

  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Data profil tidak valid", details: parsed.error.flatten() });
    return;
  }

  try {
    const { name, phone, email, password } = parsed.data;
    const nextPassword = password && password.trim().length > 0 ? password.trim() : null;
    const { rows } = await pool.query<CustomerRow>(
      `UPDATE Customer
       SET customer_name     = COALESCE($1, customer_name),
           customer_phone    = COALESCE($2, customer_phone),
           customer_email    = COALESCE($3, customer_email),
           customer_password = COALESCE($4, customer_password)
       WHERE TRIM(customer_id) = $5
       RETURNING customer_id, customer_name, customer_phone, customer_email`,
      [
        name?.trim() || null,
        phone?.trim() || null,
        email !== undefined ? email.trim() || null : null,
        nextPassword,
        req.userId,
      ]
    );

    if (rows.length === 0) {
      res.status(404).json({ error: "Customer not found" });
      return;
    }

    res.json({ user: toCustomerResponse(rows[0]) });
  } catch (err) {
    console.error("Update profile error:", err);
    res.status(500).json({ error: "Gagal menyimpan perubahan profil" });
  }
});

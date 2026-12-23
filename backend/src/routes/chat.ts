import { Router } from "express";
import { z } from "zod";
import {
  appendChatMessage,
  getAllChatMessages,
  getMessagesForCustomer,
  markThreadRead,
} from "../lib/chatStore";
import { pool } from "../lib/db";
import { AuthRequest, requireAuth, requireStaff } from "../middleware/auth";

export const chatRouter = Router();

const sendSchema = z.object({
  text: z.string().trim().min(1, "Pesan tidak boleh kosong").max(1000),
});

// Customer: fetch own chat thread with restaurant
chatRouter.get("/my", requireAuth, async (req: AuthRequest, res) => {
  try {
    const customerId = String(req.userId || "").trim();
    if (req.query.markRead === "1") {
      markThreadRead(customerId, "CUSTOMER");
    }
    const messages = getMessagesForCustomer(customerId);
    const unreadCount = messages.filter(
      (m) => m.senderType === "STAFF" && !m.readByCustomer
    ).length;
    res.json({ messages, unreadCount });
  } catch (err) {
    console.error("Chat get /my error:", err);
    res.status(500).json({ error: "Gagal memuat chat" });
  }
});

// Customer: send a message to restaurant
chatRouter.post("/my", requireAuth, async (req: AuthRequest, res) => {
  const parsed = sendSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Pesan tidak valid" });
    return;
  }

  try {
    const customerId = String(req.userId || "").trim();
    const { rows } = await pool.query<{ customer_name: string }>(
      `SELECT customer_name FROM Customer WHERE TRIM(customer_id) = $1 LIMIT 1`,
      [customerId]
    );
    const senderName = rows[0]?.customer_name || "Customer";

    const message = appendChatMessage({
      customerId,
      senderType: "CUSTOMER",
      senderId: customerId,
      senderName,
      text: parsed.data.text,
      readByCustomer: true,
      readByStaff: false,
    });

    res.status(201).json({ message });
  } catch (err) {
    console.error("Chat post /my error:", err);
    res.status(500).json({ error: "Gagal mengirim pesan" });
  }
});

// Staff / Admin: list all customer chat threads
chatRouter.get("/threads", requireStaff, async (_req: AuthRequest, res) => {
  try {
    const { rows } = await pool.query<{
      id: string;
      name: string;
      phone: string;
      email: string | null;
    }>(
      `SELECT TRIM(customer_id) AS id, customer_name AS name, customer_phone AS phone, customer_email AS email
       FROM Customer
       ORDER BY customer_id ASC`
    );

    const allMsgs = getAllChatMessages();
    const byCustomer = new Map<string, typeof allMsgs>();
    for (const m of allMsgs) {
      const list = byCustomer.get(m.customerId) || [];
      list.push(m);
      byCustomer.set(m.customerId, list);
    }

    const threads = rows.map((c) => {
      const list = byCustomer.get(c.id) || [];
      const last = list.length > 0 ? list[list.length - 1] : null;
      const unreadCount = list.filter(
        (m) => m.senderType === "CUSTOMER" && !m.readByStaff
      ).length;
      return {
        customerId: c.id,
        customerName: c.name,
        customerPhone: c.phone,
        lastMessage: last?.text || null,
        lastSender: last?.senderType || null,
        lastAt: last?.createdAt || null,
        messageCount: list.length,
        unreadCount,
      };
    });

    // Sort: unread first, then most recent activity, then alphabetical
    threads.sort((a, b) => {
      if (b.unreadCount !== a.unreadCount) return b.unreadCount - a.unreadCount;
      if (a.lastAt && b.lastAt) return b.lastAt.localeCompare(a.lastAt);
      if (a.lastAt) return -1;
      if (b.lastAt) return 1;
      return a.customerName.localeCompare(b.customerName);
    });

    const totalUnread = threads.reduce((s, t) => s + t.unreadCount, 0);
    res.json({ threads, totalUnread });
  } catch (err) {
    console.error("Chat list threads error:", err);
    res.status(500).json({ error: "Gagal memuat daftar chat" });
  }
});

// Staff / Admin: get messages for a specific customer and mark read
chatRouter.get("/threads/:customerId", requireStaff, async (req: AuthRequest, res) => {
  try {
    const customerId = String(req.params.customerId || "").trim();
    markThreadRead(customerId, "STAFF");
    const messages = getMessagesForCustomer(customerId);
    res.json({ messages });
  } catch (err) {
    console.error("Chat thread detail error:", err);
    res.status(500).json({ error: "Gagal memuat percakapan" });
  }
});

// Staff / Admin: reply to a customer
chatRouter.post("/threads/:customerId", requireStaff, async (req: AuthRequest, res) => {
  const parsed = sendSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Pesan tidak valid" });
    return;
  }

  try {
    const customerId = String(req.params.customerId || "").trim();
    let senderName = "Sanubari Coffee";
    if (req.userId && req.userId !== "ADMIN") {
      const { rows } = await pool.query<{ employee_name: string }>(
        `SELECT employee_name FROM Employee WHERE TRIM(employee_id) = $1 LIMIT 1`,
        [req.userId]
      );
      if (rows[0]?.employee_name) {
        senderName = `${rows[0].employee_name} (Sanubari)`;
      }
    } else if (req.userRole === "ADMIN") {
      senderName = "Admin Sanubari";
    }

    const message = appendChatMessage({
      customerId,
      senderType: "STAFF",
      senderId: String(req.userId || "STAFF"),
      senderName,
      text: parsed.data.text,
      readByStaff: true,
      readByCustomer: false,
    });

    res.status(201).json({ message });
  } catch (err) {
    console.error("Chat staff reply error:", err);
    res.status(500).json({ error: "Gagal mengirim balasan" });
  }
});

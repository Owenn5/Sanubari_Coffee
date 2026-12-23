import "dotenv/config";
import fs from "fs";
import path from "path";
import express from "express";
import cors from "cors";
import { pool } from "./lib/db";
import { authRouter } from "./routes/auth";
import { chatRouter } from "./routes/chat";
import { menuRouter } from "./routes/menu";
import { ordersRouter } from "./routes/orders";
import { staffRouter } from "./routes/staff";

const app = express();
const PORT = Number(process.env.PORT || 4000);

const uploadsDir = path.join(__dirname, "../uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use("/uploads", express.static(uploadsDir));

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected", service: "sanubari-coffee-api" });
  } catch (err) {
    res.status(500).json({
      status: "error",
      database: "disconnected",
      message: err instanceof Error ? err.message : "DB connection failed",
    });
  }
});

app.use("/api/auth", authRouter);
app.use("/api/chat", chatRouter);
app.use("/api/menu", menuRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/staff", staffRouter);

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Sanubari Coffee API listening on http://0.0.0.0:${PORT}`);
});

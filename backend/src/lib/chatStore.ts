import fs from "fs";
import path from "path";

export interface ChatMessage {
  id: string;
  customerId: string;
  senderType: "CUSTOMER" | "STAFF";
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
  readByStaff: boolean;
  readByCustomer: boolean;
}

const DATA_FILE = path.join(__dirname, "../../uploads/chat_messages.json");

function readAll(): ChatMessage[] {
  try {
    if (!fs.existsSync(DATA_FILE)) return [];
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(messages: ChatMessage[]) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(messages, null, 2), "utf8");
}

export function getAllChatMessages(): ChatMessage[] {
  return readAll();
}

export function getMessagesForCustomer(customerId: string): ChatMessage[] {
  const target = customerId.trim();
  return readAll().filter((m) => m.customerId === target);
}

export function appendChatMessage(
  input: Omit<ChatMessage, "id" | "createdAt">
): ChatMessage {
  const all = readAll();
  const msg: ChatMessage = {
    ...input,
    customerId: input.customerId.trim(),
    id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  all.push(msg);
  writeAll(all);
  return msg;
}

export function markThreadRead(customerId: string, viewer: "CUSTOMER" | "STAFF") {
  const target = customerId.trim();
  const all = readAll();
  let changed = false;
  for (const m of all) {
    if (m.customerId !== target) continue;
    if (viewer === "CUSTOMER" && !m.readByCustomer) {
      m.readByCustomer = true;
      changed = true;
    }
    if (viewer === "STAFF" && !m.readByStaff) {
      m.readByStaff = true;
      changed = true;
    }
  }
  if (changed) writeAll(all);
}

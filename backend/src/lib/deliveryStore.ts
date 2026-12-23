import fs from "fs";
import path from "path";

export interface DeliveryMeta {
  label: string;
  address: string;
  note?: string;
  lat: number;
  lng: number;
  distanceKm: number;
  fee: number;
  eta?: string;
}

const STORE_PATH = path.resolve(__dirname, "../../uploads/delivery_meta.json");

function loadAll(): Record<string, DeliveryMeta> {
  try {
    if (!fs.existsSync(STORE_PATH)) return {};
    const raw = fs.readFileSync(STORE_PATH, "utf-8");
    return JSON.parse(raw) as Record<string, DeliveryMeta>;
  } catch {
    return {};
  }
}

export function saveDeliveryMeta(orderId: string, meta: DeliveryMeta): void {
  try {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    const all = loadAll();
    all[orderId.trim()] = meta;
    fs.writeFileSync(STORE_PATH, JSON.stringify(all, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to save delivery metadata:", err);
  }
}

export function getDeliveryMetaMap(): Record<string, DeliveryMeta> {
  return loadAll();
}

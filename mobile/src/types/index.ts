export type MenuCategory = "COFFE" | "NON_COFFE" | "SNACK";

export type PaymentMethod =
  | "QRIS"
  | "VA_BNI"
  | "VA_MANDIRI"
  | "VA_BCA"
  | "VA_BRIVA"
  | "CASH";

export type OrderStatus =
  | "WAITING_PAYMENT"
  | "IN_PROCESS"
  | "READY_TO_PICKUP"
  | "FINISH"
  | "CANCELLED";

export type PaymentStatus = "PENDING" | "PAID" | "EXPIRED" | "CANCELLED";

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  username: string;
  role?: "CUSTOMER" | "EMPLOYEE" | "ADMIN";
  staffRole?: string;
  loyaltyPoints?: number;
}

export interface MenuItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  ingredients?: string[];
  price: number;
  category: MenuCategory;
  imageKey: string;
  imageUrl?: string | null;
  stock: number;
  isOutOfStock?: boolean;
  isRecommended: boolean;
  isSpecial: boolean;
}

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  notes: string;
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  notes?: string | null;
  menuItem?: MenuItem;
}

export interface OrderDeliveryInfo {
  label: string;
  address: string;
  note?: string;
  lat: number;
  lng: number;
  distanceKm: number;
  fee: number;
  eta?: string;
}

export interface Order {
  id: string;
  orderCode: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  virtualAccountCode?: string | null;
  subtotal: number;
  taxAmount: number;
  deliveryFee?: number;
  discountAmount: number;
  totalAmount: number;
  fulfillmentMode?: "PICKUP" | "DELIVERY";
  delivery?: OrderDeliveryInfo | null;
  estimatedReadyTime?: string | null;
  expiresAt?: string | null;
  paidAt?: string | null;
  createdAt: string;
  items: OrderItem[];
  user?: { name: string; phone?: string | null };
}

export interface StaffEmployee {
  id: string;
  name: string;
  gender?: "Male" | "Female";
  role: string;
  email: string;
  phone: string;
}

export interface AdminDashboardData {
  revenueToday: number;
  totalRevenue: number;
  activeOrders: number;
  pendingOrders: number;
  completedOrders: number;
  totalCustomers: number;
  loyalCustomers: number;
  lowStockCount: number;
  topSellings: { id: string; name: string; soldCount: number; revenue: number }[];
}

export interface AdminCustomerRow {
  id: string;
  name: string;
  phone: string;
  email: string;
  address?: string;
  loyaltyPoints?: number;
  orderCount: number;
  totalSpent: number;
  isNew?: boolean;
}

export interface AdminReportsData {
  trends: { day: string; revenue: number; orders: number }[];
  customers: AdminCustomerRow[];
}

export interface InventoryItem {
  id: string;
  name: string;
  unit: string;
  stockqty?: number;
  stockQty?: number;
  category: string;
  supplier: string;
  supplierphone?: string;
  supplierPhone?: string;
  islowstock?: boolean;
  isLowStock?: boolean;
}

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

export interface ChatThreadSummary {
  customerId: string;
  customerName: string;
  customerPhone: string;
  lastMessage: string | null;
  lastSender: "CUSTOMER" | "STAFF" | null;
  lastAt: string | null;
  messageCount: number;
  unreadCount: number;
}

export const PAYMENT_METHOD_META: Record<
  PaymentMethod,
  { label: string; shortLabel: string; group: "BANK" | "QRIS" | "CASH"; imageKey: string }
> = {
  VA_BNI: { label: "BNI Virtual Account", shortLabel: "BNI VA", group: "BANK", imageKey: "bank-bni" },
  VA_MANDIRI: { label: "Mandiri Virtual Account", shortLabel: "Mandiri VA", group: "BANK", imageKey: "bank-mandiri" },
  VA_BCA: { label: "BCA Virtual Account", shortLabel: "BCA VA", group: "BANK", imageKey: "bank-bca" },
  VA_BRIVA: { label: "BRIVA", shortLabel: "BRIVA", group: "BANK", imageKey: "bank-bri" },
  QRIS: { label: "QRIS", shortLabel: "QRIS", group: "QRIS", imageKey: "pay-qris" },
  CASH: { label: "Cash", shortLabel: "Cash", group: "CASH", imageKey: "pay-cash" },
};

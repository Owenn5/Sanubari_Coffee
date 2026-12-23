import Constants from "expo-constants";
import { Platform } from "react-native";
import {
  AdminCustomerRow,
  AdminDashboardData,
  AdminReportsData,
  ChatMessage,
  ChatThreadSummary,
  InventoryItem,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethod,
  StaffEmployee,
  User,
} from "@/types";

function resolveApiBaseUrl(): string {
  // On Mac/Laptop web browser at localhost, always talk directly to localhost:4000
  if (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
  ) {
    return "http://localhost:4000";
  }
  // On physical phone (Expo Go), automatically use the same LAN IP that Expo Go connected to
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;
  if (hostUri && Platform.OS !== "web") {
    const host = hostUri.split(":")[0];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:4000`;
    }
  }
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  return Platform.OS === "android" ? "http://10.0.2.2:4000" : "http://localhost:4000";
}

export const API_BASE_URL = resolveApiBaseUrl();

let authToken: string | null = null;

export function setApiToken(token: string | null) {
  authToken = token;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data as T;
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  login(username: string, password: string) {
    return request<{ token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },
  register(payload: {
    name: string;
    email?: string;
    address?: string;
    phone?: string;
    username?: string;
    password?: string;
  }) {
    return request<{ token: string; user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  me() {
    return request<{ user: User }>("/api/auth/me");
  },
  updateProfile(payload: {
    name?: string;
    phone?: string;
    email?: string;
    password?: string;
  }) {
    return request<{ user: User }>("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  getMenu(params?: { category?: string; q?: string }) {
    const qs = new URLSearchParams();
    if (params?.category) qs.set("category", params.category);
    if (params?.q) qs.set("q", params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ items: MenuItem[] }>(`/api/menu${suffix}`);
  },
  getOrders() {
    return request<{ orders: Order[] }>("/api/orders");
  },
  getOrder(id: string) {
    return request<{ order: Order }>(`/api/orders/${id}`);
  },
  createOrder(payload: {
    paymentMethod: PaymentMethod;
    items: { menuItemId: string; quantity: number; notes?: string }[];
    delivery?: {
      label: string;
      address: string;
      note?: string;
      lat: number;
      lng: number;
      distanceKm: number;
      fee: number;
      eta?: string;
    };
  }) {
    return request<{ order: Order }>("/api/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  confirmPayment(orderId: string) {
    return request<{ order: Order }>(`/api/orders/${orderId}/pay`, {
      method: "PATCH",
    });
  },
  updateOrderStatus(orderId: string, status: OrderStatus) {
    return request<{ order: Order }>(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
  cancelOrder(orderId: string) {
    return request<{ order: Order }>(`/api/orders/${orderId}/cancel`, {
      method: "PATCH",
    });
  },
  // Staff / Barista Dashboard endpoints
  getStaffEmployees() {
    return request<{ employees: StaffEmployee[] }>("/api/staff/employees");
  },
  getStaffOrders() {
    return request<{ orders: Order[] }>("/api/staff/orders");
  },
  updateStaffOrderStatus(orderId: string, status: OrderStatus, employeeId?: string) {
    return request<{ order: Order }>(`/api/staff/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, employeeId }),
    });
  },
  getStaffInventory() {
    return request<{ inventory: InventoryItem[] }>("/api/staff/inventory");
  },
  restockIngredient(ingredientId: string, amount = 5000) {
    return request<{ ingredient: InventoryItem }>(`/api/staff/inventory/${ingredientId}/restock`, {
      method: "PATCH",
      body: JSON.stringify({ amount }),
    });
  },
  getAdminDashboard() {
    return request<AdminDashboardData>("/api/staff/dashboard");
  },
  getAdminReports() {
    return request<AdminReportsData>("/api/staff/reports");
  },
  createMenuItem(payload: {
    name: string;
    price: number;
    productType: "Coffee" | "Non-Coffee" | "Snacks";
    imageBase64?: string;
  }) {
    return request<{ item: { id: string; name: string; price: number; productType: string; imageUrl?: string | null } }>("/api/staff/menu", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateMenuItem(
    id: string,
    payload: {
      name: string;
      price: number;
      productType: "Coffee" | "Non-Coffee" | "Snacks";
      imageBase64?: string;
    }
  ) {
    return request<{ item: { id: string; name: string; price: number; productType: string; imageUrl?: string | null } }>(`/api/staff/menu/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  deleteMenuItem(id: string) {
    return request<{ deleted: boolean }>(`/api/staff/menu/${id}`, {
      method: "DELETE",
    });
  },
  createEmployee(payload: {
    name: string;
    gender: "Male" | "Female";
    role: string;
    email: string;
    phone: string;
  }) {
    return request<{ employee: StaffEmployee }>("/api/staff/employees", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateEmployee(
    id: string,
    payload: {
      name: string;
      gender: "Male" | "Female";
      role: string;
      email: string;
      phone: string;
    }
  ) {
    return request<{ employee: StaffEmployee }>(`/api/staff/employees/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  deleteEmployee(id: string) {
    return request<{ deleted: boolean }>(`/api/staff/employees/${id}`, {
      method: "DELETE",
    });
  },
  getStaffCustomers() {
    return request<{ customers: AdminCustomerRow[] }>("/api/staff/customers");
  },
  updateCustomer(
    id: string,
    payload: { name: string; phone: string; email?: string; address?: string }
  ) {
    return request<{ customer: AdminCustomerRow }>(`/api/staff/customers/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  deleteCustomer(id: string) {
    return request<{ deleted: boolean }>(`/api/staff/customers/${id}`, {
      method: "DELETE",
    });
  },
  createPosOrder(payload: {
    customerId?: string;
    customerPhone?: string;
    paymentMethod: PaymentMethod;
    items: { menuItemId: string; quantity: number; notes?: string }[];
  }) {
    return request<{ order: Order }>("/api/staff/pos-order", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  // Customer & Restaurant Chat
  getMyChat(markRead = true) {
    return request<{ messages: ChatMessage[]; unreadCount: number }>(
      `/api/chat/my${markRead ? "?markRead=1" : ""}`
    );
  },
  sendMyChat(text: string) {
    return request<{ message: ChatMessage }>("/api/chat/my", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
  },
  getChatThreads() {
    return request<{ threads: ChatThreadSummary[]; totalUnread: number }>(
      "/api/chat/threads"
    );
  },
  getChatThreadMessages(customerId: string) {
    return request<{ messages: ChatMessage[] }>(`/api/chat/threads/${customerId}`);
  },
  sendStaffChatReply(customerId: string, text: string) {
    return request<{ message: ChatMessage }>(`/api/chat/threads/${customerId}`, {
      method: "POST",
      body: JSON.stringify({ text }),
    });
  },
};

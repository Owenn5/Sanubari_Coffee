import React, { createContext, useCallback, useContext, useState } from "react";
import { api } from "@/services/api";
import { CartItem, Order, OrderDeliveryInfo, OrderStatus, PaymentMethod } from "@/types";
import { useAuth } from "./AuthContext";

interface OrderContextValue {
  orders: Order[];
  activeOrder: Order | null;
  loading: boolean;
  refreshOrders: () => Promise<void>;
  createOrder: (
    items: CartItem[],
    paymentMethod: PaymentMethod,
    delivery?: OrderDeliveryInfo | null
  ) => Promise<Order>;
  confirmPayment: (orderId: string) => Promise<Order>;
  advanceOrderStatus: (orderId: string, nextStatus: OrderStatus) => Promise<Order>;
  cancelOrder: (orderId: string) => Promise<Order>;
  getOrderById: (orderId: string) => Order | undefined;
}

const OrderContext = createContext<OrderContextValue | null>(null);

function makeVaNumber(method: PaymentMethod): string | null {
  const prefixes: Partial<Record<PaymentMethod, string>> = {
    VA_BNI: "8808",
    VA_MANDIRI: "88898",
    VA_BCA: "3901",
    VA_BRIVA: "7777",
  };
  const p = prefixes[method];
  if (!p) return null;
  return `${p}1000128984`;
}

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const { user, isOfflineDemo } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshOrders = useCallback(async () => {
    if (!user || isOfflineDemo) return;
    setLoading(true);
    try {
      const res = await api.getOrders();
      setOrders(res.orders);
    } catch {
      // Keep local orders if offline
    } finally {
      setLoading(false);
    }
  }, [user, isOfflineDemo]);

  const createOrder = async (
    items: CartItem[],
    paymentMethod: PaymentMethod,
    delivery?: OrderDeliveryInfo | null
  ) => {
    if (!isOfflineDemo) {
      try {
        const res = await api.createOrder({
          paymentMethod,
          items: items.map((i) => ({
            menuItemId: i.menuItem.id,
            quantity: i.quantity,
            notes: i.notes,
          })),
          ...(delivery ? { delivery } : {}),
        });
        setOrders((prev) => [res.order, ...prev]);
        return res.order;
      } catch {
        // Fallback to local order if backend unreachable
      }
    }

    const subtotal = items.reduce((s, i) => s + i.menuItem.price * i.quantity, 0);
    const taxAmount = Math.round(subtotal * 0.1);
    const deliveryFee = delivery?.fee ?? 0;
    const now = new Date();
    const est = new Date(now.getTime() + 15 * 60 * 1000);
    const localOrder: Order = {
      id: `local-${Date.now()}`,
      orderCode: `#TR${String(Math.floor(100 + Math.random() * 900))}`,
      status: "WAITING_PAYMENT",
      paymentMethod,
      paymentStatus: "PENDING",
      virtualAccountCode: makeVaNumber(paymentMethod),
      subtotal,
      taxAmount,
      deliveryFee,
      discountAmount: 0,
      totalAmount: subtotal + taxAmount + deliveryFee,
      fulfillmentMode: delivery ? "DELIVERY" : "PICKUP",
      delivery: delivery || null,
      estimatedReadyTime: `${String(est.getHours()).padStart(2, "0")}.${String(
        est.getMinutes()
      ).padStart(2, "0")}`,
      expiresAt: new Date(now.getTime() + 15 * 60 * 1000).toISOString(),
      createdAt: now.toISOString(),
      user: { name: user?.name || "Nurul Aisha", phone: user?.phone || "081313445577" },
      items: items.map((i, idx) => ({
        id: `oi-${idx}`,
        menuItemId: i.menuItem.id,
        name: i.menuItem.name,
        unitPrice: i.menuItem.price,
        quantity: i.quantity,
        notes: i.notes,
        menuItem: i.menuItem,
      })),
    };
    setOrders((prev) => [localOrder, ...prev]);
    return localOrder;
  };

  const confirmPayment = async (orderId: string) => {
    if (!isOfflineDemo && !orderId.startsWith("local-")) {
      try {
        const res = await api.confirmPayment(orderId);
        setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
        return res.order;
      } catch {
        // fallback below
      }
    }
    let updated!: Order;
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        updated = {
          ...o,
          paymentStatus: "PAID",
          status: "IN_PROCESS",
          paidAt: new Date().toISOString(),
        };
        return updated;
      })
    );
    return updated;
  };

  const advanceOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    if (!isOfflineDemo && !orderId.startsWith("local-")) {
      try {
        const res = await api.updateOrderStatus(orderId, nextStatus);
        setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
        return res.order;
      } catch {
        // fallback below
      }
    }
    let updated!: Order;
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        updated = { ...o, status: nextStatus };
        return updated;
      })
    );
    return updated;
  };

  const cancelOrder = async (orderId: string) => {
    if (!isOfflineDemo && !orderId.startsWith("local-")) {
      try {
        const res = await api.cancelOrder(orderId);
        setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
        return res.order;
      } catch {
        // fallback below
      }
    }
    let updated!: Order;
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        updated = { ...o, status: "CANCELLED", paymentStatus: "CANCELLED" };
        return updated;
      })
    );
    return updated;
  };

  const getOrderById = (orderId: string) => orders.find((o) => o.id === orderId);

  const activeOrder =
    orders.find((o) => o.status === "IN_PROCESS" || o.status === "READY_TO_PICKUP") ??
    null;

  return (
    <OrderContext.Provider
      value={{
        orders,
        activeOrder,
        loading,
        refreshOrders,
        createOrder,
        confirmPayment,
        advanceOrderStatus,
        cancelOrder,
        getOrderById,
      }}
    >
      {children}
    </OrderContext.Provider>
  );
}

export function useOrders() {
  const ctx = useContext(OrderContext);
  if (!ctx) throw new Error("useOrders must be used within OrderProvider");
  return ctx;
}

import React, { createContext, useContext, useMemo, useState } from "react";
import { CartItem, MenuItem, PaymentMethod } from "@/types";

export type FulfillmentMode = "PICKUP" | "DELIVERY";

export interface DeliveryLocation {
  label: string;
  address: string;
  note?: string;
  lat: number;
  lng: number;
  distanceKm: number;
  fee: number;
  eta: string;
}

export const STORE_LOCATION = {
  label: "Sanubari Coffee (Tlogomas)",
  address: "Ruko Tlogomas, Jl. Raya Tlogomas No. 37, Lowokwaru, Malang 65144",
  lat: -7.9327,
  lng: 112.5988,
  mapsUrl: "https://maps.app.goo.gl/HxVgptF1SDQGiQsj6?g_st=ac",
};

export const DEFAULT_DELIVERY_LOCATION: DeliveryLocation = {
  label: "BINUS University @Malang",
  address: "Jl. Araya Mansion No. 8-22, Araya, Malang",
  note: "",
  lat: -7.9395,
  lng: 112.6812,
  distanceKm: 5.8,
  fee: 12000,
  eta: "25–30 min",
};

interface CartContextValue {
  items: CartItem[];
  paymentMethod: PaymentMethod;
  setPaymentMethod: (method: PaymentMethod) => void;
  fulfillmentMode: FulfillmentMode;
  setFulfillmentMode: (mode: FulfillmentMode) => void;
  deliveryLocation: DeliveryLocation;
  setDeliveryLocation: (loc: DeliveryLocation) => void;
  addItem: (menuItem: MenuItem, notes?: string, quantity?: number) => void;
  updateQuantity: (menuItemId: string, delta: number) => void;
  removeItem: (menuItemId: string) => void;
  clearCart: () => void;
  itemCount: number;
  subtotal: number;
  taxAmount: number;
  deliveryFee: number;
  totalAmount: number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("QRIS");
  const [fulfillmentMode, setFulfillmentMode] = useState<FulfillmentMode>("PICKUP");
  const [deliveryLocation, setDeliveryLocation] = useState<DeliveryLocation>(
    DEFAULT_DELIVERY_LOCATION
  );

  const addItem = (
    menuItem: MenuItem,
    notes = "Iced • Regular Ice • Fresh Milk",
    quantity = 1
  ) => {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.menuItem.id === menuItem.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          quantity: copy[idx].quantity + quantity,
          notes,
        };
        return copy;
      }
      return [...prev, { menuItem, quantity, notes }];
    });
  };

  const updateQuantity = (menuItemId: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) =>
          i.menuItem.id === menuItemId ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const removeItem = (menuItemId: string) => {
    setItems((prev) => prev.filter((i) => i.menuItem.id !== menuItemId));
  };

  const clearCart = () => setItems([]);

  const { itemCount, subtotal, taxAmount, deliveryFee, totalAmount } = useMemo(() => {
    const count = items.reduce((sum, i) => sum + i.quantity, 0);
    const sub = items.reduce((sum, i) => sum + i.menuItem.price * i.quantity, 0);
    const tax = Math.round(sub * 0.1);
    const fee = fulfillmentMode === "DELIVERY" && count > 0 ? deliveryLocation.fee : 0;
    return {
      itemCount: count,
      subtotal: sub,
      taxAmount: tax,
      deliveryFee: fee,
      totalAmount: sub + tax + fee,
    };
  }, [items, fulfillmentMode, deliveryLocation.fee]);

  return (
    <CartContext.Provider
      value={{
        items,
        paymentMethod,
        setPaymentMethod,
        fulfillmentMode,
        setFulfillmentMode,
        deliveryLocation,
        setDeliveryLocation,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        itemCount,
        subtotal,
        taxAmount,
        deliveryFee,
        totalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}

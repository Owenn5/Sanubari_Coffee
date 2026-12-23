import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DeliveryMapModal } from "@/components/DeliveryMapModal";
import { STORE_LOCATION, useCart } from "@/context/CartContext";
import { useOrders } from "@/context/OrderContext";
import { getImageAsset, getMenuImageSource } from "@/theme/assets";
import { Colors, formatRupiah, Radii } from "@/theme/tokens";
import { PAYMENT_METHOD_META } from "@/types";

export default function CartScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    items,
    paymentMethod,
    fulfillmentMode,
    setFulfillmentMode,
    deliveryLocation,
    setDeliveryLocation,
    updateQuantity,
    clearCart,
    itemCount,
    subtotal,
    taxAmount,
    deliveryFee,
    totalAmount,
  } = useCart();
  const { createOrder } = useOrders();
  const [submitting, setSubmitting] = useState(false);
  const [mapModalOpen, setMapModalOpen] = useState(false);

  const payMeta = PAYMENT_METHOD_META[paymentMethod];

  const handleCheckout = async () => {
    if (items.length === 0) {
      Alert.alert("Bag is Empty", "Add a drink or snack before paying.");
      return;
    }
    setSubmitting(true);
    try {
      const order = await createOrder(
        items,
        paymentMethod,
        fulfillmentMode === "DELIVERY" ? deliveryLocation : null
      );
      clearCart();
      if (paymentMethod === "QRIS") {
        router.replace({ pathname: "/payment-qris", params: { orderId: order.id } });
      } else if (paymentMethod === "CASH") {
        router.replace({ pathname: "/payment-cash", params: { orderId: order.id } });
      } else {
        router.replace({ pathname: "/payment-va", params: { orderId: order.id } });
      }
    } catch (err) {
      Alert.alert("Order Failed", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Clean Top Bar ("<  My Bag") */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 10, 18) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Bag</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.innerWrap}>
          {items.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="bag-handle-outline" size={44} color={Colors.primary} />
              <Text style={styles.emptyTitle}>Your bag is empty</Text>
              <Text style={styles.emptySub}>
                Explore our fresh coffee, matcha, and snacks to start an order.
              </Text>
              <TouchableOpacity
                style={styles.addMoreBtn}
                onPress={() => router.replace("/(tabs)")}
              >
                <Text style={styles.addMoreText}>Browse Menu</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* Order (N) + Add Order + Pill */}
              <View style={styles.orderHeaderRow}>
                <Text style={styles.orderHeaderTitle}>Order ({itemCount})</Text>
                <TouchableOpacity
                  style={styles.addOrderPill}
                  onPress={() => router.replace("/(tabs)")}
                >
                  <Text style={styles.addOrderText}>Add Order +</Text>
                </TouchableOpacity>
              </View>

              {/* Individual Bordered Order Cards (Right-screen screenshot style) */}
              {items.map((entry) => (
                <View key={entry.menuItem.id} style={styles.orderCard}>
                  <View style={styles.orderLeft}>
                    <Text style={styles.itemName}>{entry.menuItem.name}</Text>
                    <Text style={styles.itemNotes} numberOfLines={2}>
                      {entry.notes}
                    </Text>
                    <Text style={styles.itemPrice}>
                      {formatRupiah(entry.menuItem.price * entry.quantity)}
                    </Text>
                    <TouchableOpacity
                      style={styles.changePill}
                      onPress={() => router.replace("/(tabs)")}
                    >
                      <Ionicons name="create-outline" size={12} color={Colors.primaryDeep} />
                      <Text style={styles.changePillText}>Change</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.orderRight}>
                    <Image
                      source={getMenuImageSource(entry.menuItem)}
                      style={styles.itemImage}
                      resizeMode="cover"
                    />
                    <View style={styles.stepper}>
                      <TouchableOpacity
                        style={styles.stepCircle}
                        onPress={() => updateQuantity(entry.menuItem.id, -1)}
                      >
                        <Ionicons name="remove" size={13} color={Colors.primaryDeep} />
                      </TouchableOpacity>
                      <Text style={styles.qty}>{entry.quantity}</Text>
                      <TouchableOpacity
                        style={styles.stepCircle}
                        onPress={() => updateQuantity(entry.menuItem.id, 1)}
                      >
                        <Ionicons name="add" size={13} color={Colors.primaryDeep} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}

              {/* Pick Up / Delivery Switcher + Cream Map Bar */}
              <View style={styles.fulfillmentRow}>
                <TouchableOpacity
                  style={[
                    styles.modeTab,
                    fulfillmentMode === "PICKUP" && styles.modeTabActive,
                  ]}
                  onPress={() => setFulfillmentMode("PICKUP")}
                >
                  <Text
                    style={[
                      styles.modeTabText,
                      fulfillmentMode === "PICKUP" && styles.modeTabTextActive,
                    ]}
                  >
                    Pick Up
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modeTab,
                    fulfillmentMode === "DELIVERY" && styles.modeTabActive,
                  ]}
                  onPress={() => setFulfillmentMode("DELIVERY")}
                >
                  <Text
                    style={[
                      styles.modeTabText,
                      fulfillmentMode === "DELIVERY" && styles.modeTabTextActive,
                    ]}
                  >
                    Delivery
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Signature Cream Outlined Bar (like "Have a voucher? >") */}
              <TouchableOpacity
                style={styles.creamActionBar}
                onPress={() => setMapModalOpen(true)}
                activeOpacity={0.85}
              >
                <Ionicons
                  name={fulfillmentMode === "PICKUP" ? "storefront-outline" : "location-outline"}
                  size={18}
                  color={Colors.primaryDeep}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.creamBarTitle} numberOfLines={1}>
                    {fulfillmentMode === "PICKUP"
                      ? STORE_LOCATION.label
                      : `Deliver to: ${deliveryLocation.label}`}
                  </Text>
                  <Text style={styles.creamBarSub} numberOfLines={1}>
                    {fulfillmentMode === "PICKUP"
                      ? STORE_LOCATION.address
                      : `${deliveryLocation.address} (${deliveryLocation.distanceKm} km)`}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.primaryDeep} />
              </TouchableOpacity>

              {/* Payment Method Selector */}
              <TouchableOpacity
                style={styles.paymentCard}
                onPress={() => router.push("/payment-method")}
                activeOpacity={0.85}
              >
                <View style={styles.paymentLeft}>
                  <Image
                    source={getImageAsset(payMeta.imageKey)}
                    style={styles.payLogo}
                    resizeMode="contain"
                  />
                  <View>
                    <Text style={styles.payLabel}>Payment Method</Text>
                    <Text style={styles.payValue}>{payMeta.label}</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.primaryDeep} />
              </TouchableOpacity>

              {/* Price Summary */}
              <View style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Subtotal</Text>
                  <Text style={styles.summaryVal}>{formatRupiah(subtotal)}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Tax (10%)</Text>
                  <Text style={styles.summaryVal}>{formatRupiah(taxAmount)}</Text>
                </View>
                {fulfillmentMode === "DELIVERY" && (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>
                      Delivery Fee ({deliveryLocation.distanceKm} km)
                    </Text>
                    <Text style={styles.summaryVal}>{formatRupiah(deliveryFee)}</Text>
                  </View>
                )}
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {/* Bottom Sticky Pay Now Bar (matches reference) */}
      {items.length > 0 && (
        <View style={styles.footer}>
          <View style={styles.footerInner}>
            <View>
              <Text style={styles.footerLabel}>Total ({itemCount} Items)</Text>
              <Text style={styles.footerTotal}>{formatRupiah(totalAmount)}</Text>
            </View>
            <TouchableOpacity
              style={styles.payNowBtn}
              onPress={handleCheckout}
              disabled={submitting}
              activeOpacity={0.9}
            >
              {submitting ? (
                <ActivityIndicator color={Colors.textWhite} />
              ) : (
                <Text style={styles.payNowText}>Pay Now</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      <DeliveryMapModal
        visible={mapModalOpen}
        mode={fulfillmentMode}
        location={deliveryLocation}
        onClose={() => setMapModalOpen(false)}
        onConfirm={(loc) => {
          setDeliveryLocation(loc);
          setFulfillmentMode("DELIVERY");
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: Colors.surface,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: Colors.textPrimary,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 112,
  },
  innerWrap: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 32,
    alignItems: "center",
    marginTop: 40,
  },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: Colors.textPrimary, marginTop: 12 },
  emptySub: { fontSize: 13, color: Colors.textSecondary, textAlign: "center", marginTop: 6 },
  addMoreBtn: {
    marginTop: 18,
    backgroundColor: Colors.primaryDeep,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: Radii.md,
  },
  addMoreText: { color: Colors.textWhite, fontWeight: "700", fontSize: 13.5 },

  orderHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  orderHeaderTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: Colors.textPrimary,
  },
  addOrderPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
  },
  addOrderText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.primaryDeep,
  },

  orderCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    marginBottom: 12,
    gap: 12,
  },
  orderLeft: {
    flex: 1,
    justifyContent: "space-between",
  },
  itemName: {
    fontSize: 14.5,
    fontWeight: "800",
    color: Colors.textPrimary,
  },
  itemNotes: {
    fontSize: 11.5,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 13.5,
    fontWeight: "800",
    color: Colors.textPrimary,
    marginTop: 6,
  },
  changePill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  changePillText: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.primaryDeep,
  },
  orderRight: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  itemImage: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: Colors.surfaceMuted,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: Radii.pill,
    borderWidth: 1.2,
    borderColor: Colors.primaryDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  qty: {
    fontSize: 13.5,
    fontWeight: "700",
    color: Colors.textPrimary,
    minWidth: 14,
    textAlign: "center",
  },

  fulfillmentRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
    marginBottom: 10,
  },
  modeTab: {
    flex: 1,
    height: 38,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  modeTabActive: {
    backgroundColor: Colors.primaryDeep,
    borderColor: Colors.primaryDeep,
  },
  modeTabText: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
  modeTabTextActive: { color: Colors.textWhite, fontWeight: "700" },

  creamActionBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.cream,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderOlive,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  creamBarTitle: { fontSize: 13, fontWeight: "700", color: Colors.primaryDeep },
  creamBarSub: { fontSize: 11.5, color: Colors.textSecondary, marginTop: 1 },

  paymentCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    marginBottom: 12,
  },
  paymentLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  payLogo: { width: 36, height: 26 },
  payLabel: { fontSize: 11.5, color: Colors.textSecondary },
  payValue: { fontSize: 13.5, fontWeight: "700", color: Colors.textPrimary, marginTop: 1 },

  summaryCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 8,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summaryLabel: { fontSize: 13, color: Colors.textSecondary },
  summaryVal: { fontSize: 13, fontWeight: "700", color: Colors.textPrimary },

  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  footerInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  footerLabel: { fontSize: 12, color: Colors.textSecondary },
  footerTotal: { fontSize: 17, fontWeight: "800", color: Colors.textPrimary, marginTop: 1 },
  payNowBtn: {
    backgroundColor: Colors.primaryDeep,
    paddingHorizontal: 32,
    height: 46,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  payNowText: { color: Colors.textWhite, fontSize: 14, fontWeight: "700" },
});

import React, { useEffect } from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { useCart } from "@/context/CartContext";
import { useOrders } from "@/context/OrderContext";
import { FALLBACK_MENU } from "@/data/fallbackMenu";
import { Colors, formatRupiah, Radii, Shadows } from "@/theme/tokens";
import { Order, OrderStatus, PAYMENT_METHOD_META } from "@/types";
import { confirmAction } from "@/utils/confirm";

const STATUS_BADGE: Record<OrderStatus, { label: string; bg: string; color: string }> = {
  WAITING_PAYMENT: { label: "Menunggu Bayar", bg: "#FEF3C7", color: "#92400E" },
  IN_PROCESS: { label: "In Process", bg: Colors.primaryIce, color: Colors.primaryDeep },
  READY_TO_PICKUP: { label: "Ready to Pick Up", bg: "#DCFCE7", color: "#166534" },
  FINISH: { label: "Finish", bg: "#E5E7EB", color: "#374151" },
  CANCELLED: { label: "Dibatalkan", bg: "#FEE2E2", color: Colors.danger },
};

export default function RiwayatScreen() {
  const router = useRouter();
  const { orders, refreshOrders, cancelOrder } = useOrders();
  const { addItem } = useCart();

  useEffect(() => {
    refreshOrders();
  }, [refreshOrders]);

  const handleCancel = (order: Order) => {
    confirmAction(
      "Batalkan Pesanan",
      `Yakin ingin membatalkan pesanan ${order.orderCode}?`,
      async () => {
        await cancelOrder(order.id);
      },
      "Batalkan"
    );
  };

  const handleReorder = (order: Order) => {
    for (const line of order.items) {
      const matched = FALLBACK_MENU.find((m) => m.id === line.menuItemId);
      addItem(
        matched ?? {
          id: line.menuItemId,
          slug: line.menuItemId.toLowerCase(),
          name: line.name,
          description: `Menu ${line.name} dari Sanubari Coffee`,
          price: line.unitPrice,
          category: "COFFE",
          imageKey: "menu-coffee-classic",
          stock: 20,
          isRecommended: false,
          isSpecial: false,
        },
        line.notes || "Iced • Regular Ice • Normal Sugar",
        line.quantity
      );
    }
    router.push("/cart");
  };

  const renderItem = ({ item }: { item: Order }) => {
    const badge = STATUS_BADGE[item.status];
    const payMeta = PAYMENT_METHOD_META[item.paymentMethod];
    const itemSummary = item.items.map((i) => `${i.name} x${i.quantity}`).join(", ");

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/order/${item.id}`)}
        activeOpacity={0.85}
      >
        <View style={styles.topRow}>
          <Text style={styles.orderCode}>{item.orderCode}</Text>
          <View style={[styles.badge, { backgroundColor: badge.bg }]}>
            <Text style={[styles.badgeText, { color: badge.color }]}>{badge.label}</Text>
          </View>
        </View>
        <Text style={styles.itemsText} numberOfLines={2}>
          {itemSummary}
        </Text>
        <View style={styles.bottomRow}>
          <View>
            <Text style={styles.payMethod}>{payMeta.shortLabel}</Text>
            <Text style={styles.total}>{formatRupiah(item.totalAmount)}</Text>
          </View>
          <View style={styles.btnGroup}>
            {(item.status === "WAITING_PAYMENT" || item.status === "IN_PROCESS") && (
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => handleCancel(item)}
                activeOpacity={0.85}
              >
                <Ionicons name="close-circle-outline" size={14} color={Colors.danger} />
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.reorderBtn}
              onPress={() => handleReorder(item)}
              activeOpacity={0.85}
            >
              <Ionicons name="refresh" size={14} color={Colors.textWhite} />
              <Text style={styles.reorderText}>Pesan Lagi</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.root}>
      <AppHeader title="Riwayat Pemesanan" showBack={false} />
      <FlatList
        data={orders}
        keyExtractor={(o) => o.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Ionicons name="receipt-outline" size={48} color={Colors.primary} />
            <Text style={styles.emptyTitle}>Belum ada riwayat pesanan</Text>
            <Text style={styles.emptySub}>
              Pesanan kopi dan camilan yang kamu buat akan muncul di sini.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  list: { padding: 18, flexGrow: 1 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 16,
    marginBottom: 12,
    ...Shadows.card,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  orderCode: { fontSize: 16, fontWeight: "800", color: Colors.primaryDeep },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radii.pill },
  badgeText: { fontSize: 11, fontWeight: "700" },
  itemsText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18, marginBottom: 12 },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    paddingTop: 10,
  },
  payMethod: { fontSize: 11, fontWeight: "600", color: Colors.textMuted },
  total: { fontSize: 15, fontWeight: "800", color: Colors.primaryDeep, marginTop: 2 },
  btnGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cancelBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.dangerSoft,
    borderWidth: 1,
    borderColor: "#FECACA",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  cancelText: { color: Colors.danger, fontSize: 12, fontWeight: "700" },
  reorderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  reorderText: { color: Colors.textWhite, fontSize: 12, fontWeight: "700" },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: Colors.textDark, marginTop: 12 },
  emptySub: { fontSize: 13, color: Colors.textSecondary, textAlign: "center", marginTop: 6 },
});

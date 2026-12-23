import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/services/api";
import { formatRupiah } from "@/theme/tokens";
import { Order, OrderStatus } from "@/types";
import { confirmAction } from "@/utils/confirm";

const COCOA = "#4A352C";
const COCOA_DEEP = "#3E2C24";
const CREAM = "#F3F1D6";
const INK = "#1E1B18";
const MUTED = "#7A7670";
const SUBTLE = "#A5A19A";
const BORDER = "#E6E4DF";
const CANVAS = "#F7F7F5";

type FilterKey = "ALL" | "PENDING" | "PREPARING" | "READY" | "COMPLETE" | "CANCELLED";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "PREPARING", label: "Preparing" },
  { key: "READY", label: "Ready" },
  { key: "COMPLETE", label: "Complete" },
  { key: "CANCELLED", label: "Cancelled" },
];

function statusPillMeta(status: OrderStatus) {
  switch (status) {
    case "WAITING_PAYMENT":
      return { label: "Pending", color: "#B45309", border: "#FCD34D", bg: "#FFFBEB" };
    case "IN_PROCESS":
      return { label: "Preparing", color: "#C2410C", border: "#FDBA74", bg: "#FFF7ED" };
    case "READY_TO_PICKUP":
      return { label: "Ready", color: "#047857", border: "#6EE7B7", bg: "#ECFDF5" };
    case "FINISH":
      return { label: "Complete", color: "#059669", border: "#A7F3D0", bg: "#ECFDF5" };
    case "CANCELLED":
      return { label: "Cancelled", color: "#DC2626", border: "#FECACA", bg: "#FEF2F2" };
  }
}

export default function AdminOrdersScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 840;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await api.getStaffOrders();
      setOrders(res.orders);
    } catch {
      // ignore offline
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === "PENDING" && o.status !== "WAITING_PAYMENT") return false;
      if (filter === "PREPARING" && o.status !== "IN_PROCESS") return false;
      if (filter === "READY" && o.status !== "READY_TO_PICKUP") return false;
      if (filter === "COMPLETE" && o.status !== "FINISH") return false;
      if (filter === "CANCELLED" && o.status !== "CANCELLED") return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        (o.user?.name || "").toLowerCase().includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [orders, filter, searchQuery]);

  const updateStatus = async (orderId: string, next: OrderStatus) => {
    try {
      const res = await api.updateStaffOrderStatus(orderId, next);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch (err) {
      Alert.alert("Gagal", err instanceof Error ? err.message : "Gagal mengubah status.");
    }
  };

  return (
    <View style={[styles.root, { paddingTop: isWide ? 0 : Math.max(insets.top, 8) }]}>
      {/* Alcom-Style Top Bar */}
      <View style={styles.topBar}>
        <Text style={styles.welcomeLine} numberOfLines={1}>
          Welcome back, Here's what's happening today.
        </Text>
        <View style={styles.topRight}>
          <TouchableOpacity style={styles.topIconBtn} onPress={load}>
            <Ionicons name="refresh-outline" size={17} color={INK} />
          </TouchableOpacity>
          <View style={styles.profilePill}>
            <View style={styles.avatarDot}>
              <Text style={styles.avatarText}>
                {(user?.name || "A").slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <Text style={styles.profileName}>{user?.name || "Admin"}</Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, isWide && styles.scrollWide]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Row */}
        <View style={styles.pageHeader}>
          <View>
            <Text style={styles.pageTitle}>Orders</Text>
            <Text style={styles.pageSub}>Manage and track all orders</Text>
          </View>
          <TouchableOpacity
            style={styles.newOrderBtn}
            onPress={() => router.push("/(admin)/pos")}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.newOrderText}>New Order</Text>
          </TouchableOpacity>
        </View>

        {/* Segmented Tabs + Search Bar */}
        <View style={styles.toolbar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsGroup}
          >
            {FILTERS.map((f) => {
              const active = filter === f.key;
              return (
                <TouchableOpacity
                  key={f.key}
                  style={[styles.segTab, active && styles.segTabActive]}
                  onPress={() => setFilter(f.key)}
                >
                  <Text style={[styles.segTabText, active && styles.segTabTextActive]}>
                    {f.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={16} color={SUBTLE} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search..."
              placeholderTextColor={SUBTLE}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={16} color={SUBTLE} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Crisp Alcom Orders Table Card */}
        <View style={styles.tableCard}>
          {isWide && (
            <View style={styles.tableHeader}>
              <Text style={[styles.th, { width: 120 }]}>Order ID</Text>
              <Text style={[styles.th, { width: 112 }]}>Type</Text>
              <Text style={[styles.th, { flex: 1.7 }]}>Quantity & Items</Text>
              <Text style={[styles.th, { width: 110 }]}>Price</Text>
              <Text style={[styles.th, { flex: 1.1 }]}>Customer / Info</Text>
              <Text style={[styles.th, { width: 112 }]}>Status</Text>
              <Text style={[styles.th, { width: 196, textAlign: "right" }]}>Actions</Text>
            </View>
          )}

          {filtered.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No orders found in this category.</Text>
            </View>
          ) : (
            filtered.map((order) => {
              const meta = statusPillMeta(order.status);
              const isDelivery = order.fulfillmentMode === "DELIVERY" || Boolean(order.delivery);
              const totalQty = order.items.reduce((sum, i) => sum + i.quantity, 0);
              const itemsSummary = order.items.map((i) => i.name).join(", ");
              const expanded = expandedId === order.id;

              if (!isWide) {
                // Clean compact list row for mobile screens
                return (
                  <TouchableOpacity
                    key={order.id}
                    style={[styles.mobileRow, expanded && styles.rowExpandedBg]}
                    onPress={() => setExpandedId(expanded ? null : order.id)}
                    activeOpacity={0.85}
                  >
                    <View style={styles.mobileRowTop}>
                      <View style={styles.idCell}>
                        <View style={styles.rowAvatar}>
                          <Text style={styles.rowAvatarText}>
                            {(order.user?.name || "C").slice(0, 1).toUpperCase()}
                          </Text>
                        </View>
                        <View>
                          <Text style={styles.orderIdText}>{order.orderCode}</Text>
                          <Text style={styles.subSmall}>
                            {order.user?.name || "Customer"} • {isDelivery ? "Delivery" : "Pick Up"}
                          </Text>
                        </View>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          { borderColor: meta.border, backgroundColor: meta.bg },
                        ]}
                      >
                        <View style={[styles.statusDot, { backgroundColor: meta.color }]} />
                        <Text style={[styles.statusText, { color: meta.color }]}>
                          {meta.label}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.mobileItems} numberOfLines={expanded ? 10 : 1}>
                      {totalQty}x {itemsSummary}
                    </Text>

                    <View style={styles.mobileFooter}>
                      <Text style={styles.priceText}>{formatRupiah(order.totalAmount)}</Text>
                      <OrderActionButtons order={order} onUpdate={updateStatus} />
                    </View>
                  </TouchableOpacity>
                );
              }

              return (
                <TouchableOpacity
                  key={order.id}
                  style={[styles.tr, expanded && styles.rowExpandedBg]}
                  onPress={() => setExpandedId(expanded ? null : order.id)}
                  activeOpacity={0.8}
                >
                  {/* Order ID + Initial Avatar */}
                  <View style={[styles.idCell, { width: 120 }]}>
                    <View style={styles.rowAvatar}>
                      <Text style={styles.rowAvatarText}>
                        {(order.user?.name || "C").slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.orderIdText}>{order.orderCode}</Text>
                  </View>

                  {/* Type */}
                  <View style={[styles.typeCell, { width: 112 }]}>
                    <Ionicons
                      name={isDelivery ? "bicycle-outline" : "storefront-outline"}
                      size={14}
                      color={isDelivery ? "#2563EB" : "#0F766E"}
                    />
                    <Text style={styles.typeText}>
                      {isDelivery ? "Delivery" : "Pick Up"}
                    </Text>
                  </View>

                  {/* Quantity & Items (expandable like row GH3456 in Alcom screenshot) */}
                  <View style={[styles.itemsCell, { flex: 1.7 }]}>
                    <Text style={styles.qtyBold}>{totalQty}</Text>
                    {expanded ? (
                      <View style={{ flex: 1, gap: 2 }}>
                        {order.items.map((it) => (
                          <Text key={it.id} style={styles.itemBullet}>
                            • {it.quantity}x {it.name}
                            {it.notes ? ` (${it.notes})` : ""}
                          </Text>
                        ))}
                      </View>
                    ) : (
                      <Text style={styles.itemsInline} numberOfLines={1}>
                        {itemsSummary}
                      </Text>
                    )}
                  </View>

                  {/* Price */}
                  <Text style={[styles.priceText, { width: 110 }]}>
                    {formatRupiah(order.totalAmount)}
                  </Text>

                  {/* Customer / Address Info */}
                  <View style={{ flex: 1.1, paddingRight: 10 }}>
                    <Text style={styles.custName} numberOfLines={1}>
                      {order.user?.name || "Customer"}
                    </Text>
                    <Text style={styles.custSub} numberOfLines={expanded ? 2 : 1}>
                      {isDelivery && order.delivery
                        ? order.delivery.address
                        : order.user?.phone && order.user.phone !== "+620000000000"
                          ? order.user.phone
                          : "In-Store"}
                    </Text>
                  </View>

                  {/* Status Outlined Dot-Pill */}
                  <View style={{ width: 112 }}>
                    <View
                      style={[
                        styles.statusPill,
                        { borderColor: meta.border, backgroundColor: meta.bg },
                      ]}
                    >
                      <View style={[styles.statusDot, { backgroundColor: meta.color }]} />
                      <Text style={[styles.statusText, { color: meta.color }]}>
                        {meta.label}
                      </Text>
                    </View>
                  </View>

                  {/* Actions */}
                  <View style={styles.actionsCell}>
                    <OrderActionButtons order={order} onUpdate={updateStatus} />
                  </View>
                </TouchableOpacity>
              );
            })
          )}

          {/* Table Footer */}
          <View style={styles.tableFooter}>
            <Text style={styles.footerCount}>
              Showing {filtered.length === 0 ? 0 : 1} to {filtered.length} of {orders.length} orders
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function OrderActionButtons({
  order,
  onUpdate,
}: {
  order: Order;
  onUpdate: (orderId: string, next: OrderStatus) => void;
}) {
  const handleCancel = () => {
    confirmAction(
      "Cancel Order",
      `Cancel order ${order.orderCode}?`,
      () => onUpdate(order.id, "CANCELLED"),
      "Cancel Order"
    );
  };

  if (order.status === "WAITING_PAYMENT") {
    return (
      <View style={styles.actionPair}>
        <TouchableOpacity
          style={styles.approveBtn}
          onPress={() => onUpdate(order.id, "IN_PROCESS")}
        >
          <Ionicons name="checkmark" size={13} color="#FFFFFF" />
          <Text style={styles.approveBtnText}>Approve</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cancelActionBtn} onPress={handleCancel}>
          <Text style={styles.cancelActionText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    );
  }
  if (order.status === "IN_PROCESS") {
    return (
      <View style={styles.actionPair}>
        <TouchableOpacity
          style={styles.readyBtn}
          onPress={() => onUpdate(order.id, "READY_TO_PICKUP")}
        >
          <Text style={styles.readyBtnText}>Ready</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.completeBtn}
          onPress={() => onUpdate(order.id, "FINISH")}
        >
          <Text style={styles.completeBtnText}>Complete</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cancelActionBtn} onPress={handleCancel}>
          <Ionicons name="close" size={13} color="#DC2626" />
        </TouchableOpacity>
      </View>
    );
  }
  if (order.status === "READY_TO_PICKUP") {
    return (
      <View style={styles.actionPair}>
        <TouchableOpacity
          style={styles.completeBtn}
          onPress={() => onUpdate(order.id, "FINISH")}
        >
          <Text style={styles.completeBtnText}>Complete</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cancelActionBtn} onPress={handleCancel}>
          <Ionicons name="close" size={13} color="#DC2626" />
        </TouchableOpacity>
      </View>
    );
  }
  return <Text style={styles.doneDash}>—</Text>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CANVAS },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    gap: 12,
  },
  welcomeLine: { flex: 1, fontSize: 13.5, fontWeight: "500", color: "#374151" },
  topRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  topIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: CANVAS,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: "center",
    justifyContent: "center",
  },
  profilePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: CANVAS,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 999,
    paddingVertical: 4,
    paddingLeft: 5,
    paddingRight: 12,
  },
  avatarDot: {
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: COCOA_DEEP,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 11.5, fontWeight: "700", color: "#FFFFFF" },
  profileName: { fontSize: 12.5, fontWeight: "600", color: INK },

  scroll: { padding: 18, paddingBottom: 36 },
  scrollWide: { padding: 26, maxWidth: 1280, width: "100%", alignSelf: "center" },

  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  pageTitle: { fontSize: 22, fontWeight: "700", color: INK },
  pageSub: { fontSize: 13, color: MUTED, marginTop: 2 },
  newOrderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COCOA,
    paddingHorizontal: 16,
    height: 38,
    borderRadius: 10,
  },
  newOrderText: { fontSize: 13, fontWeight: "600", color: "#FFFFFF" },

  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16,
  },
  tabsGroup: {
    backgroundColor: "#EFECE6",
    padding: 3,
    borderRadius: 10,
    gap: 2,
  },
  segTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  segTabActive: {
    backgroundColor: CREAM,
  },
  segTabText: { fontSize: 12.5, fontWeight: "500", color: MUTED },
  segTabTextActive: { color: COCOA, fontWeight: "700" },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 38,
    minWidth: 220,
  },
  searchInput: { flex: 1, fontSize: 13, color: INK },

  tableCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FAFAFA",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  th: { fontSize: 11.5, fontWeight: "600", color: SUBTLE },
  tr: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "#F4F4F5",
  },
  rowExpandedBg: {
    backgroundColor: "#FAFAFA",
  },
  idCell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  rowAvatar: {
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: CREAM,
    alignItems: "center",
    justifyContent: "center",
  },
  rowAvatarText: { fontSize: 11.5, fontWeight: "700", color: COCOA },
  orderIdText: { fontSize: 13, fontWeight: "700", color: INK },
  typeCell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  typeText: { fontSize: 12.5, fontWeight: "500", color: "#374151" },
  itemsCell: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingRight: 12,
  },
  qtyBold: { fontSize: 13, fontWeight: "700", color: INK, minWidth: 16 },
  itemsInline: { flex: 1, fontSize: 13, color: "#374151" },
  itemBullet: { fontSize: 12.5, color: "#374151", lineHeight: 18 },
  priceText: { fontSize: 13, fontWeight: "700", color: INK },
  custName: { fontSize: 12.5, fontWeight: "600", color: INK },
  custSub: { fontSize: 11.5, color: MUTED, marginTop: 1 },

  statusPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusDot: { width: 5, height: 5, borderRadius: 999 },
  statusText: { fontSize: 11.5, fontWeight: "600" },

  actionsCell: {
    width: 196,
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  actionPair: { flexDirection: "row", gap: 6, alignItems: "center" },
  cancelActionBtn: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelActionText: { fontSize: 11.5, fontWeight: "600", color: "#DC2626" },
  approveBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COCOA,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  approveBtnText: { fontSize: 11.5, fontWeight: "700", color: "#FFFFFF" },
  readyBtn: {
    backgroundColor: CREAM,
    borderWidth: 1,
    borderColor: "#C8C5A3",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  readyBtnText: { fontSize: 11.5, fontWeight: "700", color: COCOA },
  completeBtn: {
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  completeBtnText: { fontSize: 11.5, fontWeight: "600", color: "#047857" },
  doneDash: { fontSize: 13, color: SUBTLE, paddingRight: 8 },

  // Mobile List Row
  mobileRow: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F4F4F5",
    gap: 8,
  },
  mobileRowTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  subSmall: { fontSize: 11.5, color: MUTED, marginTop: 1 },
  mobileItems: { fontSize: 12.5, color: "#374151" },
  mobileFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },

  tableFooter: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: "#FAFAFA",
  },
  footerCount: { fontSize: 12, color: MUTED },
  emptyBox: { padding: 36, alignItems: "center" },
  emptyText: { fontSize: 13, color: MUTED },
});

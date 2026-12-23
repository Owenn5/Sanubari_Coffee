import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LeafletMapView } from "@/components/LeafletMapView";
import { STORE_LOCATION } from "@/context/CartContext";
import { api } from "@/services/api";
import { Colors, formatRupiah, Radii } from "@/theme/tokens";
import { Order, OrderDeliveryInfo, OrderStatus } from "@/types";

type FilterTab = "ALL" | "ACTIVE" | "DELIVERED";

function buildRouteMapHtml(destLat: number, destLng: number, label: string): string {
  const safeLabel = label.replace(/'/g, "");
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: -apple-system, sans-serif; }
    .pin { width: 28px; height: 28px; border-radius: 50%; border: 3px solid #fff; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 13px; box-shadow: 0 2px 8px rgba(0,0,0,0.35); }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const storePos = [${STORE_LOCATION.lat}, ${STORE_LOCATION.lng}];
    const destPos = [${destLat}, ${destLng}];
    const map = L.map('map').setView(destPos, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    const storeIcon = L.divIcon({ className: '', html: '<div class="pin" style="background:#3E2C24">☕</div>', iconSize: [28, 28], iconAnchor: [14, 14] });
    const destIcon = L.divIcon({ className: '', html: '<div class="pin" style="background:#2E7D5B">📍</div>', iconSize: [28, 28], iconAnchor: [14, 14] });
    L.marker(storePos, { icon: storeIcon }).addTo(map).bindPopup('<b>Sanubari Coffee (Tlogomas)</b>');
    L.marker(destPos, { icon: destIcon }).addTo(map).bindPopup('<b>${safeLabel}</b>');
    L.polyline([storePos, destPos], { color: '#3E2C24', weight: 3.5, dashArray: '6, 8' }).addTo(map);
    map.fitBounds(L.latLngBounds([storePos, destPos]).pad(0.28));
  </script>
</body>
</html>`;
}

function deliveryStatusMeta(status: OrderStatus) {
  switch (status) {
    case "WAITING_PAYMENT":
      return { label: "Waiting Payment", bg: "#FEF3C7", color: "#92400E" };
    case "IN_PROCESS":
      return { label: "Preparing", bg: Colors.cream, color: Colors.primaryDeep };
    case "READY_TO_PICKUP":
      return { label: "Out for Delivery", bg: "#DBEAFE", color: "#1D4ED8" };
    case "FINISH":
      return { label: "Delivered", bg: Colors.emeraldSoft, color: Colors.emerald };
    case "CANCELLED":
      return { label: "Cancelled", bg: Colors.dangerSoft, color: Colors.danger };
  }
}

export default function AdminDeliveryScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<FilterTab>("ALL");
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [routeOrder, setRouteOrder] = useState<Order | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await api.getStaffOrders();
      setOrders(res.orders);
    } catch {
      // ignore if offline
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const deliveryOrders = useMemo(
    () => orders.filter((o) => o.fulfillmentMode === "DELIVERY" || Boolean(o.delivery)),
    [orders]
  );

  const filtered = useMemo(() => {
    if (filter === "ACTIVE") {
      return deliveryOrders.filter(
        (o) =>
          o.status === "WAITING_PAYMENT" ||
          o.status === "IN_PROCESS" ||
          o.status === "READY_TO_PICKUP"
      );
    }
    if (filter === "DELIVERED") {
      return deliveryOrders.filter((o) => o.status === "FINISH");
    }
    return deliveryOrders;
  }, [deliveryOrders, filter]);

  const stats = useMemo(() => {
    const preparing = deliveryOrders.filter(
      (o) => o.status === "WAITING_PAYMENT" || o.status === "IN_PROCESS"
    ).length;
    const onTheWay = deliveryOrders.filter((o) => o.status === "READY_TO_PICKUP").length;
    const delivered = deliveryOrders.filter((o) => o.status === "FINISH").length;
    const fees = deliveryOrders
      .filter((o) => o.status !== "CANCELLED")
      .reduce((sum, o) => sum + (o.delivery?.fee ?? o.deliveryFee ?? 0), 0);
    return { preparing, onTheWay, delivered, fees };
  }, [deliveryOrders]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await api.updateStaffOrderStatus(orderId, nextStatus);
      await load();
    } catch (err) {
      Alert.alert("Update Failed", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setUpdatingId(null);
    }
  };

  const openGoogleDirections = (del: OrderDeliveryInfo) => {
    const url = `https://www.google.com/maps/dir/?api=1&origin=${STORE_LOCATION.lat},${STORE_LOCATION.lng}&destination=${del.lat},${del.lng}&travelmode=driving`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          isWide && styles.scrollWide,
          { paddingTop: Math.max(insets.top + 12, 24) },
        ]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Delivery Dispatch</Text>
            <Text style={styles.subtitle}>
              Manage customer deliveries from Sanubari Coffee (Tlogomas)
            </Text>
          </View>
          <TouchableOpacity style={styles.refreshBtn} onPress={load}>
            <Ionicons name="refresh-outline" size={18} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Summary KPI Cards */}
        <View style={[styles.kpiGrid, isWide && styles.kpiGridWide]}>
          <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
            <Text style={styles.kpiLabel}>Preparing</Text>
            <Text style={styles.kpiVal}>{String(stats.preparing).padStart(2, "0")}</Text>
          </View>
          <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
            <Text style={styles.kpiLabel}>Out for Delivery</Text>
            <Text style={[styles.kpiVal, { color: "#1D4ED8" }]}>
              {String(stats.onTheWay).padStart(2, "0")}
            </Text>
          </View>
          <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
            <Text style={styles.kpiLabel}>Delivered</Text>
            <Text style={[styles.kpiVal, { color: Colors.emerald }]}>
              {String(stats.delivered).padStart(2, "0")}
            </Text>
          </View>
          <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
            <Text style={styles.kpiLabel}>Delivery Fees</Text>
            <Text style={styles.kpiVal}>{formatRupiah(stats.fees)}</Text>
          </View>
        </View>

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          {(["ALL", "ACTIVE", "DELIVERED"] as FilterTab[]).map((tab) => {
            const active = filter === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilter(tab)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {tab === "ALL" ? "All Deliveries" : tab === "ACTIVE" ? "Active" : "Delivered"}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Delivery Order Cards */}
        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="bicycle-outline" size={40} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>No delivery orders yet</Text>
            <Text style={styles.emptySub}>
              When a customer places a Delivery order with a pinned map address, it will appear here
              with its route map and dispatch controls.
            </Text>
          </View>
        ) : (
          filtered.map((order) => {
            const del = order.delivery!;
            const badge = deliveryStatusMeta(order.status);
            const busy = updatingId === order.id;

            return (
              <View key={order.id} style={styles.orderCard}>
                {/* Top row: Order Code + Status */}
                <View style={styles.cardTop}>
                  <View style={styles.codeRow}>
                    <Text style={styles.orderCode}>{order.orderCode}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.statusText, { color: badge.color }]}>
                        {badge.label}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.orderTotal}>{formatRupiah(order.totalAmount)}</Text>
                </View>

                {/* Customer & Phone */}
                <View style={styles.customerRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.customerName}>{order.user?.name || "Customer"}</Text>
                    <Text style={styles.customerPhone}>{order.user?.phone || "-"}</Text>
                  </View>
                  {order.user?.phone ? (
                    <TouchableOpacity
                      style={styles.callBtn}
                      onPress={() => Linking.openURL(`tel:${order.user?.phone}`).catch(() => {})}
                    >
                      <Ionicons name="call-outline" size={14} color={Colors.primaryDeep} />
                      <Text style={styles.callText}>Call</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {/* Delivery Destination Box */}
                <View style={styles.destBox}>
                  <Ionicons name="location" size={18} color={Colors.primaryDeep} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.destTitle}>
                      {del.label} • {del.distanceKm} km ({formatRupiah(del.fee)})
                    </Text>
                    <Text style={styles.destAddr}>{del.address}</Text>
                    {del.note ? (
                      <Text style={styles.destNote}>Note: {del.note}</Text>
                    ) : null}
                  </View>
                </View>

                {/* Ordered Items */}
                <View style={styles.itemsBox}>
                  {order.items.map((it) => (
                    <Text key={it.id} style={styles.itemLine}>
                      • {it.quantity}x {it.name}
                      {it.notes ? ` (${it.notes})` : ""}
                    </Text>
                  ))}
                </View>

                {/* Action Buttons */}
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={styles.mapBtn}
                    onPress={() => setRouteOrder(order)}
                  >
                    <Ionicons name="map-outline" size={15} color={Colors.primaryDeep} />
                    <Text style={styles.mapBtnText}>Route Map</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.mapBtn}
                    onPress={() => openGoogleDirections(del)}
                  >
                    <Ionicons name="navigate-outline" size={15} color={Colors.primaryDeep} />
                    <Text style={styles.mapBtnText}>Directions</Text>
                  </TouchableOpacity>

                  {order.status === "WAITING_PAYMENT" && (
                    <TouchableOpacity
                      style={styles.primaryAction}
                      disabled={busy}
                      onPress={() => handleStatusChange(order.id, "IN_PROCESS")}
                    >
                      <Text style={styles.primaryActionText}>Start Preparing</Text>
                    </TouchableOpacity>
                  )}

                  {order.status === "IN_PROCESS" && (
                    <TouchableOpacity
                      style={styles.primaryAction}
                      disabled={busy}
                      onPress={() => handleStatusChange(order.id, "READY_TO_PICKUP")}
                    >
                      <Text style={styles.primaryActionText}>Dispatch Courier</Text>
                    </TouchableOpacity>
                  )}

                  {order.status === "READY_TO_PICKUP" && (
                    <TouchableOpacity
                      style={[styles.primaryAction, { backgroundColor: Colors.emerald }]}
                      disabled={busy}
                      onPress={() => handleStatusChange(order.id, "FINISH")}
                    >
                      <Text style={styles.primaryActionText}>Mark Delivered</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Route Map Modal */}
      <Modal
        visible={Boolean(routeOrder?.delivery)}
        transparent
        animationType="slide"
        onRequestClose={() => setRouteOrder(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalTop}>
              <Text style={styles.modalTitle}>
                Route • {routeOrder?.orderCode} ({routeOrder?.delivery?.distanceKm} km)
              </Text>
              <TouchableOpacity onPress={() => setRouteOrder(null)}>
                <Ionicons name="close" size={22} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {routeOrder?.delivery && (
              <>
                <View style={styles.routeMapFrame}>
                  <LeafletMapView
                    html={buildRouteMapHtml(
                      routeOrder.delivery.lat,
                      routeOrder.delivery.lng,
                      routeOrder.delivery.label
                    )}
                    height={280}
                    title="Courier Route Map"
                  />
                </View>

                <Text style={styles.modalAddr}>{routeOrder.delivery.address}</Text>
                <TouchableOpacity
                  style={styles.gmapsBtn}
                  onPress={() => openGoogleDirections(routeOrder.delivery!)}
                >
                  <Ionicons name="navigate" size={16} color={Colors.textWhite} />
                  <Text style={styles.gmapsBtnText}>Open Turn-by-Turn in Google Maps</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.adminBackground },
  scroll: { paddingHorizontal: 18, paddingBottom: 36 },
  scrollWide: { paddingHorizontal: 28, maxWidth: 1240, width: "100%", alignSelf: "center" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  title: { fontSize: 22, fontWeight: "700", color: Colors.textDark },
  subtitle: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 18,
  },
  kpiGridWide: { flexWrap: "nowrap" },
  kpiCard: {
    width: "48%",
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  kpiCardWide: { flex: 1, width: undefined },
  kpiLabel: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary },
  kpiVal: { fontSize: 24, fontWeight: "800", color: Colors.textDark, marginTop: 6 },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  filterPillActive: {
    backgroundColor: Colors.primaryDeep,
    borderColor: Colors.primaryDeep,
  },
  filterText: { fontSize: 12.5, fontWeight: "600", color: Colors.textSecondary },
  filterTextActive: { color: Colors.textWhite },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 36,
    alignItems: "center",
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: Colors.textDark, marginTop: 10 },
  emptySub: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: "center",
    marginTop: 6,
    maxWidth: 420,
    lineHeight: 19,
  },
  orderCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 14,
    gap: 12,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  codeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  orderCode: { fontSize: 15.5, fontWeight: "800", color: Colors.textDark },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  statusText: { fontSize: 11.5, fontWeight: "700" },
  orderTotal: { fontSize: 15, fontWeight: "800", color: Colors.textDark },
  customerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  customerName: { fontSize: 14, fontWeight: "700", color: Colors.textPrimary },
  customerPhone: { fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  callBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
  },
  callText: { fontSize: 12, fontWeight: "600", color: Colors.primaryDeep },
  destBox: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: Colors.cream,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.borderOlive,
    padding: 12,
  },
  destTitle: { fontSize: 13, fontWeight: "700", color: Colors.primaryDeep },
  destAddr: { fontSize: 12.5, color: Colors.textPrimary, marginTop: 2, lineHeight: 17 },
  destNote: { fontSize: 12, fontStyle: "italic", color: Colors.textSecondary, marginTop: 4 },
  itemsBox: { gap: 3 },
  itemLine: { fontSize: 12.5, color: Colors.textSecondary },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  mapBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
  },
  mapBtnText: { fontSize: 12.5, fontWeight: "600", color: Colors.primaryDeep },
  primaryAction: {
    marginLeft: "auto",
    backgroundColor: Colors.primaryDeep,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radii.sm,
  },
  primaryActionText: { fontSize: 12.5, fontWeight: "700", color: Colors.textWhite },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(30, 27, 24, 0.45)",
    justifyContent: "center",
    padding: 20,
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 18,
    maxWidth: 560,
    width: "100%",
    alignSelf: "center",
  },
  modalTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalTitle: { fontSize: 15, fontWeight: "800", color: Colors.textDark },
  routeMapFrame: {
    width: "100%",
    height: 280,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  modalAddr: { fontSize: 13, color: Colors.textSecondary, marginBottom: 12, lineHeight: 18 },
  gmapsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primaryDeep,
    height: 46,
    borderRadius: Radii.md,
  },
  gmapsBtnText: { color: Colors.textWhite, fontSize: 13.5, fontWeight: "700" },
});

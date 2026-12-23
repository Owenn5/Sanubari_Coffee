import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppHeader } from "@/components/AppHeader";
import { api } from "@/services/api";
import { Colors, formatRupiah, Radii, Shadows } from "@/theme/tokens";
import { InventoryItem, Order, OrderStatus, StaffEmployee } from "@/types";

export default function StaffDashboardScreen() {
  const [tab, setTab] = useState<"ORDERS" | "INVENTORY">("ORDERS");
  const [employees, setEmployees] = useState<StaffEmployee[]>([]);
  const [activeEmployeeId, setActiveEmployeeId] = useState<string>("EM0002");
  const [orders, setOrders] = useState<Order[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [empRes, ordRes, invRes] = await Promise.all([
        api.getStaffEmployees(),
        api.getStaffOrders(),
        api.getStaffInventory(),
      ]);
      setEmployees(empRes.employees);
      setOrders(ordRes.orders);
      setInventory(invRes.inventory);
    } catch {
      Alert.alert("Offline", "Pastikan backend berjalan dan HP terhubung Wi-Fi yang sama.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    try {
      const res = await api.updateStaffOrderStatus(orderId, nextStatus, activeEmployeeId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Gagal update status");
    }
  };

  const handleRestock = async (item: InventoryItem) => {
    try {
      await api.restockIngredient(item.id, 5000);
      Alert.alert("Restock Berhasil", `+5.000 ${item.unit} ditambahkan ke ${item.name}.`);
      loadAll();
    } catch {
      Alert.alert("Error", "Gagal restock bahan.");
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader title="Barista & Staff Dashboard" />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadAll} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Active Staff Selector (from Employee table) */}
        <Text style={styles.sectionLabel}>Staff Aktif (Tabel Employee)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.empRow}>
          {employees.map((emp) => {
            const active = emp.id === activeEmployeeId;
            return (
              <TouchableOpacity
                key={emp.id}
                style={[styles.empChip, active && styles.empChipActive]}
                onPress={() => setActiveEmployeeId(emp.id)}
              >
                <Text style={[styles.empName, active && styles.empTextActive]}>{emp.name}</Text>
                <Text style={[styles.empRole, active && styles.empTextActive]}>{emp.role}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Mode Tabs */}
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === "ORDERS" && styles.tabBtnActive]}
            onPress={() => setTab("ORDERS")}
          >
            <Ionicons
              name="receipt-outline"
              size={16}
              color={tab === "ORDERS" ? Colors.textWhite : Colors.primaryDeep}
            />
            <Text style={[styles.tabText, tab === "ORDERS" && styles.tabTextActive]}>
              Antrean Pesanan ({orders.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, tab === "INVENTORY" && styles.tabBtnActive]}
            onPress={() => setTab("INVENTORY")}
          >
            <Ionicons
              name="cube-outline"
              size={16}
              color={tab === "INVENTORY" ? Colors.textWhite : Colors.primaryDeep}
            />
            <Text style={[styles.tabText, tab === "INVENTORY" && styles.tabTextActive]}>
              Stok Bahan ({inventory.length})
            </Text>
          </TouchableOpacity>
        </View>

        {tab === "ORDERS" ? (
          orders.map((order) => (
            <View key={order.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View>
                  <Text style={styles.orderCode}>{order.orderCode}</Text>
                  <Text style={styles.customerMeta}>
                    {order.user?.name} • {formatRupiah(order.totalAmount)}
                  </Text>
                </View>
                <Text style={styles.statusPill}>{order.status}</Text>
              </View>

              {order.items.map((it) => (
                <View key={it.id} style={styles.orderItemLine}>
                  <Text style={styles.itemTitle}>
                    {it.quantity}x {it.name}
                  </Text>
                  {it.notes ? <Text style={styles.itemNotes}>{it.notes}</Text> : null}
                </View>
              ))}

              {order.status !== "FINISH" && order.status !== "CANCELLED" && (
                <View style={styles.actionRow}>
                  {order.status !== "IN_PROCESS" && order.status !== "READY_TO_PICKUP" && (
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => handleStatusChange(order.id, "IN_PROCESS")}
                    >
                      <Text style={styles.actionBtnText}>Proses</Text>
                    </TouchableOpacity>
                  )}
                  {order.status !== "READY_TO_PICKUP" && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: Colors.primary }]}
                      onPress={() => handleStatusChange(order.id, "READY_TO_PICKUP")}
                    >
                      <Text style={styles.actionBtnText}>Siap Diambil</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: "#166534" }]}
                    onPress={() => handleStatusChange(order.id, "FINISH")}
                  >
                    <Text style={styles.actionBtnText}>Selesai</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))
        ) : (
          inventory.map((inv) => {
            const qty = inv.stockQty ?? inv.stockqty ?? 0;
            const low = Boolean(inv.isLowStock ?? inv.islowstock);
            const phone = inv.supplierPhone ?? inv.supplierphone ?? "";
            return (
              <View key={inv.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.invName}>{inv.name}</Text>
                    <Text style={styles.customerMeta}>
                      {inv.category} • Supplier: {inv.supplier} ({phone})
                    </Text>
                  </View>
                  {low && (
                    <View style={styles.lowBadge}>
                      <Text style={styles.lowBadgeText}>Low Stock</Text>
                    </View>
                  )}
                </View>

                <View style={styles.invFooter}>
                  <Text style={[styles.stockQty, low && { color: Colors.danger }]}>
                    {qty.toLocaleString("id-ID")} {inv.unit}
                  </Text>
                  <TouchableOpacity
                    style={styles.restockBtn}
                    onPress={() => handleRestock(inv)}
                  >
                    <Ionicons name="add-circle-outline" size={16} color={Colors.textWhite} />
                    <Text style={styles.actionBtnText}>+5.000 {inv.unit}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 18, paddingBottom: 40 },
  sectionLabel: { fontSize: 13, fontWeight: "700", color: Colors.textDark, marginBottom: 8 },
  empRow: { marginBottom: 16 },
  empChip: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 10,
    borderWidth: 1,
    borderColor: Colors.primaryTint,
  },
  empChipActive: { backgroundColor: Colors.primaryDark, borderColor: Colors.primaryDark },
  empName: { fontSize: 13, fontWeight: "700", color: Colors.textDark },
  empRole: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  empTextActive: { color: Colors.textWhite },
  tabRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: Colors.surface,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.primaryTint,
  },
  tabBtnActive: { backgroundColor: Colors.primaryDark, borderColor: Colors.primaryDark },
  tabText: { fontSize: 12.5, fontWeight: "700", color: Colors.primaryDeep },
  tabTextActive: { color: Colors.textWhite },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 15,
    marginBottom: 12,
    ...Shadows.card,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  orderCode: { fontSize: 16, fontWeight: "800", color: Colors.primaryDeep },
  customerMeta: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  statusPill: {
    fontSize: 11,
    fontWeight: "700",
    color: Colors.primaryDeep,
    backgroundColor: Colors.primaryIce,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  orderItemLine: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  itemTitle: { fontSize: 13.5, fontWeight: "700", color: Colors.textDark },
  itemNotes: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  actionBtn: {
    flex: 1,
    backgroundColor: Colors.primaryDark,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: "center",
  },
  actionBtnText: { color: Colors.textWhite, fontSize: 12, fontWeight: "700" },
  invName: { fontSize: 15, fontWeight: "700", color: Colors.textDark },
  lowBadge: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  lowBadgeText: { color: Colors.danger, fontSize: 11, fontWeight: "700" },
  invFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  stockQty: { fontSize: 16, fontWeight: "800", color: Colors.primaryDeep },
  restockBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
});

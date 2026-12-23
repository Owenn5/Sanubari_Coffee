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
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/services/api";
import { Colors, Radii, Shadows } from "@/theme/tokens";
import { InventoryItem } from "@/types";

export default function AdminStockScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const router = useRouter();
  const { user } = useAuth();

  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [filter, setFilter] = useState<"ALL" | "LOW">("ALL");
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const invRes = await api.getStaffInventory();
      setInventory(invRes.inventory);
    } catch {
      // ignore offline
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (user && user.role !== "ADMIN") {
      router.replace("/(admin)/pos");
      return;
    }
    load();
  }, [load, user, router]);

  const handleRestock = async (inv: InventoryItem) => {
    try {
      await api.restockIngredient(inv.id, 5000);
      Alert.alert("Restock Berhasil", `+5.000 ${inv.unit} ditambahkan ke ${inv.name}.`);
      load();
    } catch {
      Alert.alert("Error", "Gagal restock bahan.");
    }
  };

  const lowCount = useMemo(
    () => inventory.filter((i) => Boolean(i.isLowStock ?? i.islowstock)).length,
    [inventory]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((inv) => {
      const low = Boolean(inv.isLowStock ?? inv.islowstock);
      if (filter === "LOW" && !low) return false;
      if (!q) return true;
      return (
        inv.name.toLowerCase().includes(q) ||
        inv.category.toLowerCase().includes(q) ||
        inv.supplier.toLowerCase().includes(q)
      );
    });
  }, [inventory, filter, search]);

  return (
    <View style={styles.root}>
      {!isWide && <AppHeader title="Manage Stock" showBack={false} />}

      <ScrollView
        contentContainerStyle={[styles.scroll, isWide && styles.scrollWide]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Toolbar */}
        <View style={isWide ? styles.toolbarWide : styles.toolbarMobile}>
          <View>
            {isWide && <Text style={styles.wideTitle}>Manage Stock</Text>}
            <Text style={styles.subTitle}>
              {inventory.length} ingredients tracked •{" "}
              <Text style={lowCount > 0 ? { color: Colors.danger, fontWeight: "700" } : undefined}>
                {lowCount} low stock (≤ 1,000 units)
              </Text>
            </Text>
          </View>

          <View style={styles.controlsRow}>
            <View style={styles.filterPills}>
              <TouchableOpacity
                style={[styles.filterPill, filter === "ALL" && styles.filterPillActive]}
                onPress={() => setFilter("ALL")}
              >
                <Text
                  style={[styles.filterText, filter === "ALL" && styles.filterTextActive]}
                >
                  All ({inventory.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterPill, filter === "LOW" && styles.filterPillActive]}
                onPress={() => setFilter("LOW")}
              >
                <Text
                  style={[styles.filterText, filter === "LOW" && styles.filterTextActive]}
                >
                  Low Stock ({lowCount})
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={15} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search ingredient or supplier..."
                placeholderTextColor={Colors.textMuted}
                value={search}
                onChangeText={setSearch}
              />
            </View>
          </View>
        </View>

        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="cube-outline" size={30} color={Colors.textMuted} />
            <Text style={styles.emptyText}>
              {filter === "LOW"
                ? "All ingredients are above 1,000 units."
                : "No ingredients match your search."}
            </Text>
          </View>
        ) : (
          <View style={isWide ? styles.grid : undefined}>
            {filtered.map((inv) => {
              const qty = inv.stockQty ?? inv.stockqty ?? 0;
              const low = Boolean(inv.isLowStock ?? inv.islowstock);
              const phone = inv.supplierPhone ?? inv.supplierphone ?? "";
              return (
                <View key={inv.id} style={[styles.stockCard, isWide && styles.cardWide]}>
                  <View style={styles.stockTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{inv.name}</Text>
                      <Text style={styles.meta}>
                        {inv.id} • {inv.category} • {inv.supplier} ({phone})
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, low ? styles.lowBadge : styles.okBadge]}>
                      <Text style={[styles.statusText, low ? styles.lowText : styles.okText]}>
                        {low ? "Low Stock" : "Healthy"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stockFooter}>
                    <Text style={[styles.stockQty, low && { color: Colors.danger }]}>
                      {qty.toLocaleString("id-ID")} {inv.unit}
                    </Text>
                    <TouchableOpacity
                      style={styles.restockBtn}
                      onPress={() => handleRestock(inv)}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="add" size={14} color={Colors.textWhite} />
                      <Text style={styles.restockText}>5.000 {inv.unit}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.adminBackground },
  scroll: { padding: 18, paddingBottom: 32 },
  scrollWide: { padding: 28, maxWidth: 1320, width: "100%", alignSelf: "center" },

  toolbarWide: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 20,
  },
  toolbarMobile: { gap: 12, marginBottom: 16 },
  wideTitle: { fontSize: 24, fontWeight: "800", color: Colors.textDark },
  subTitle: { fontSize: 12.5, color: Colors.textSecondary, marginTop: 2 },

  controlsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  filterPills: {
    flexDirection: "row",
    backgroundColor: "#EFECE6",
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  filterPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  filterPillActive: { backgroundColor: Colors.cream },
  filterText: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary },
  filterTextActive: { color: Colors.primary, fontWeight: "700" },

  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 38,
    minWidth: 210,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: Colors.textPrimary, paddingVertical: 0 },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  stockCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 12,
    ...Shadows.card,
  },
  cardWide: { width: "48.8%", marginBottom: 0 },
  stockTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 },
  name: { fontSize: 15, fontWeight: "700", color: Colors.textDark },
  meta: { fontSize: 12, color: Colors.textSecondary, marginTop: 3 },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  lowBadge: { backgroundColor: "#FEE2E2" },
  okBadge: { backgroundColor: Colors.emeraldSoft },
  statusText: { fontSize: 11, fontWeight: "700" },
  lowText: { color: Colors.danger },
  okText: { color: Colors.emerald },

  stockFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  stockQty: { fontSize: 16, fontWeight: "800", color: Colors.primaryDeep },
  restockBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  restockText: { color: Colors.textWhite, fontSize: 12, fontWeight: "700" },

  emptyBox: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 40,
    alignItems: "center",
    gap: 8,
  },
  emptyText: { fontSize: 13, color: Colors.textSecondary },
});

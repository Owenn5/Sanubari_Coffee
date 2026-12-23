import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RevenueLineChart } from "@/components/RevenueLineChart";
import { useAuth } from "@/context/AuthContext";
import { FALLBACK_MENU } from "@/data/fallbackMenu";
import { api } from "@/services/api";
import { getMenuImageSource } from "@/theme/assets";
import { formatRupiah } from "@/theme/tokens";
import { AdminDashboardData, Order, OrderStatus } from "@/types";
import { confirmAction } from "@/utils/confirm";

const COCOA = "#4A352C";
const COCOA_DEEP = "#3E2C24";
const CREAM = "#F3F1D6";
const INK = "#1E1B18";
const MUTED = "#7A7670";
const SUBTLE = "#A5A19A";
const BORDER = "#E6E4DF";
const CANVAS = "#F7F7F5";

const DEFAULT_TRENDS = [
  { day: "Mon", revenue: 0, orders: 0 },
  { day: "Tue", revenue: 0, orders: 0 },
  { day: "Wed", revenue: 0, orders: 0 },
  { day: "Thu", revenue: 0, orders: 0 },
  { day: "Fri", revenue: 0, orders: 0 },
  { day: "Sat", revenue: 0, orders: 0 },
  { day: "Sun", revenue: 0, orders: 0 },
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
      return { label: "Completed", color: "#059669", border: "#A7F3D0", bg: "#ECFDF5" };
    case "CANCELLED":
      return { label: "Cancelled", color: "#DC2626", border: "#FECACA", bg: "#FEF2F2" };
  }
}

export default function AdminDashboardScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout } = useAuth();

  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [trends, setTrends] = useState(DEFAULT_TRENDS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [range, setRange] = useState<"1D" | "1W" | "1M" | "1Y">("1W");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [dashRes, repRes, ordRes] = await Promise.all([
        api.getAdminDashboard(),
        api.getAdminReports(),
        api.getStaffOrders(),
      ]);
      setData(dashRes);
      if (repRes.trends?.length) setTrends(repRes.trends);
      setOrders(ordRes.orders || []);
    } catch {
      // keep previous state if offline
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

  const handleLogout = () => {
    confirmAction(
      "Logout Admin",
      "Keluar dari akun staff Sanubari Coffee?",
      async () => {
        await logout();
        router.replace("/(auth)/staff-login");
      },
      "Logout"
    );
  };

  const revenueToday = data?.revenueToday ?? 0;
  const profitToday = Math.round(revenueToday * 0.65);
  const lowStockCount = data?.lowStockCount ?? 0;
  const topSellings = data?.topSellings ?? [];

  // Compute chart points dynamically for 1D, 1W, 1M, 1Y from real orders
  const chartData = useMemo(() => {
    const valid = orders.filter((o) => o.status !== "CANCELLED");
    const parseDate = (raw: string) => {
      const d = new Date(raw);
      return Number.isNaN(d.getTime()) ? new Date() : d;
    };
    const now = new Date();
    const sameLocalDay = (a: Date, b: Date) =>
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();

    if (range === "1D") {
      // Orders from today (if none today, show the latest active day's orders)
      let dayOrders = valid.filter((o) => sameLocalDay(parseDate(o.createdAt), now));
      if (dayOrders.length === 0 && valid.length > 0) {
        const latestDate = parseDate(valid[0].createdAt);
        dayOrders = valid.filter((o) => sameLocalDay(parseDate(o.createdAt), latestDate));
      }
      if (dayOrders.length === 0) {
        return [
          { day: "09:00", revenue: 0, orders: 0 },
          { day: "12:00", revenue: 0, orders: 0 },
          { day: "15:00", revenue: 0, orders: 0 },
          { day: "18:00", revenue: 0, orders: 0 },
          { day: "21:00", revenue: 0, orders: 0 },
        ];
      }
      const chronological = [...dayOrders].reverse();
      return [
        { day: "Open", revenue: 0, orders: 0 },
        ...chronological.map((o) => ({
          day: o.orderCode.replace("#", ""),
          revenue: o.totalAmount,
          orders: 1,
        })),
      ];
    }

    if (range === "1W") {
      const daysOrder = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 6);
      weekAgo.setHours(0, 0, 0, 0);

      const recent = valid.filter((o) => parseDate(o.createdAt) >= weekAgo);
      const source = recent.length > 0 ? recent : valid;
      if (source.length === 0) return trends;

      const buckets = new Map<string, { revenue: number; orders: number }>(
        daysOrder.map((d) => [d, { revenue: 0, orders: 0 }])
      );
      for (const o of source) {
        const d = parseDate(o.createdAt);
        const jsDay = d.getDay(); // 0=Sun..6=Sat
        const label = daysOrder[jsDay === 0 ? 6 : jsDay - 1];
        const b = buckets.get(label)!;
        b.revenue += o.totalAmount;
        b.orders += 1;
      }
      return daysOrder.map((d) => ({
        day: d,
        revenue: buckets.get(d)!.revenue,
        orders: buckets.get(d)!.orders,
      }));
    }

    if (range === "1M") {
      const weeks = [
        { day: "Wk 1", revenue: 0, orders: 0 },
        { day: "Wk 2", revenue: 0, orders: 0 },
        { day: "Wk 3", revenue: 0, orders: 0 },
        { day: "Wk 4", revenue: 0, orders: 0 },
      ];
      const monthOrders = valid.filter((o) => {
        const d = parseDate(o.createdAt);
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      });
      const source = monthOrders.length > 0 ? monthOrders : valid;
      for (const o of source) {
        const dom = parseDate(o.createdAt).getDate();
        const idx = dom <= 7 ? 0 : dom <= 14 ? 1 : dom <= 21 ? 2 : 3;
        weeks[idx].revenue += o.totalAmount;
        weeks[idx].orders += 1;
      }
      return weeks;
    }

    // 1Y: Jan - Dec for current year
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    const yearBuckets = months.map((m) => ({ day: m, revenue: 0, orders: 0 }));
    const yearOrders = valid.filter(
      (o) => parseDate(o.createdAt).getFullYear() === now.getFullYear()
    );
    const source = yearOrders.length > 0 ? yearOrders : valid;
    for (const o of source) {
      const mIdx = parseDate(o.createdAt).getMonth();
      yearBuckets[mIdx].revenue += o.totalAmount;
      yearBuckets[mIdx].orders += 1;
    }
    return yearBuckets;
  }, [orders, range, trends]);

  const chartTotalRev = useMemo(
    () => chartData.reduce((sum, pt) => sum + pt.revenue, 0),
    [chartData]
  );
  const chartTotalProfit = Math.round(chartTotalRev * 0.65);

  // Order type breakdown for the "ORDERS" card
  const orderStats = useMemo(() => {
    const valid = orders.filter((o) => o.status !== "CANCELLED");
    const total = valid.length;
    const delivery = valid.filter(
      (o) => o.fulfillmentMode === "DELIVERY" || Boolean(o.delivery)
    ).length;
    const pickup = Math.max(0, total - delivery);
    const completed = valid.filter((o) => o.status === "FINISH").length;
    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
    return {
      total,
      delivery,
      pickup,
      completed,
      deliveryPct: pct(delivery),
      pickupPct: pct(pickup),
      completedPct: pct(completed),
    };
  }, [orders]);

  const recentOrders = useMemo(() => orders.slice(0, 4), [orders]);
  const activeQueue = useMemo(
    () =>
      orders
        .filter(
          (o) =>
            o.status === "WAITING_PAYMENT" ||
            o.status === "IN_PROCESS" ||
            o.status === "READY_TO_PICKUP"
        )
        .slice(0, 4),
    [orders]
  );

  return (
    <View style={[styles.root, { paddingTop: isWide ? 0 : Math.max(insets.top, 8) }]}>
      {/* Alcom Top Header Bar */}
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
          {!isWide && (
            <TouchableOpacity style={styles.topIconBtn} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={17} color="#DC2626" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, isWide && styles.scrollWide]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Page Header */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>Dashboard</Text>
          <View style={styles.headerBtns}>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => router.push("/(admin)/reports")}
            >
              <Ionicons name="bar-chart-outline" size={14} color={INK} />
              <Text style={styles.outlineBtnText}>Reports</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.primaryBlackBtn}
              onPress={() => router.push("/(admin)/pos")}
            >
              <Ionicons name="add" size={15} color="#FFFFFF" />
              <Text style={styles.primaryBlackBtnText}>New Order</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ROW 1: 4 CRISP KPI CARDS */}
        <View style={[styles.kpiGrid, isWide && styles.kpiGridWide]}>
          <TouchableOpacity
            style={[styles.kpiCard, isWide && styles.kpiCardWide]}
            onPress={() => router.push("/(admin)/reports")}
            activeOpacity={0.85}
          >
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>TODAY'S REVENUE</Text>
              <Ionicons name="open-outline" size={14} color={SUBTLE} />
            </View>
            <Text style={styles.kpiValue}>{formatRupiah(revenueToday)}</Text>
            <Text style={styles.kpiSubGreen}>
              ↗ Est. Profit {formatRupiah(profitToday)} (65%)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.kpiCard, isWide && styles.kpiCardWide]}
            onPress={() => router.push("/(admin)/orders")}
            activeOpacity={0.85}
          >
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>ACTIVE ORDERS</Text>
              <Ionicons name="open-outline" size={14} color={SUBTLE} />
            </View>
            <Text style={styles.kpiValue}>
              {String((data?.activeOrders ?? 0) + (data?.pendingOrders ?? 0)).padStart(2, "0")}
            </Text>
            <Text style={styles.kpiSubMuted}>
              <Text style={{ color: "#059669", fontWeight: "700" }}>
                {data?.activeOrders ?? 0}
              </Text>{" "}
              Preparing  •{" "}
              <Text style={{ color: "#D97706", fontWeight: "700" }}>
                {data?.pendingOrders ?? 0}
              </Text>{" "}
              Pending
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.kpiCard, isWide && styles.kpiCardWide]}
            onPress={() => router.push("/(admin)/reports")}
            activeOpacity={0.85}
          >
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>TOTAL CUSTOMERS</Text>
              <Ionicons name="open-outline" size={14} color={SUBTLE} />
            </View>
            <Text style={styles.kpiValue}>
              {String(data?.totalCustomers ?? 0).padStart(2, "0")}
            </Text>
            <Text style={styles.kpiSubMuted}>
              All-time {formatRupiah(data?.totalRevenue ?? 0)}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.kpiCard, isWide && styles.kpiCardWide]}
            onPress={() => router.push("/(admin)/stock")}
            activeOpacity={0.85}
          >
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>LOW STOCK</Text>
              <Ionicons name="open-outline" size={14} color={SUBTLE} />
            </View>
            <Text style={[styles.kpiValue, lowStockCount > 0 && { color: "#DC2626" }]}>
              {String(lowStockCount).padStart(2, "0")}
            </Text>
            <Text style={[styles.kpiSubMuted, lowStockCount > 0 && { color: "#DC2626" }]}>
              {lowStockCount > 0 ? "Ingredients ≤ 1,000 units" : "All ingredients healthy"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ROW 2: REVENUE & PROFIT OVERVIEW (LEFT) + ORDERS BREAKDOWN & RECENT (RIGHT) */}
        <View style={[styles.bentoRow, isWide && styles.bentoRowWide]}>
          {/* Left: Revenue & Profit Overview */}
          <View style={[styles.bentoCard, isWide && { flex: 1.15 }]}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardTitle}>REVENUE & PROFIT OVERVIEW</Text>
                <Text style={styles.chartSubLine}>
                  {range} Total: <Text style={{ color: INK, fontWeight: "700" }}>{formatRupiah(chartTotalRev)}</Text>
                  {"  •  "}
                  Profit: <Text style={{ color: "#059669", fontWeight: "700" }}>{formatRupiah(chartTotalProfit)}</Text>
                </Text>
              </View>
              <View style={styles.rangePills}>
                {(["1D", "1W", "1M", "1Y"] as const).map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[styles.rangePill, range === r && styles.rangePillActive]}
                    onPress={() => setRange(r)}
                  >
                    <Text style={[styles.rangeText, range === r && styles.rangeTextActive]}>
                      {r}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={{ marginTop: 10 }}>
              <RevenueLineChart
                data={chartData}
                height={200}
                variant="light"
                showValues
                showProfit
              />
            </View>
          </View>

          {/* Right: Orders Breakdown + Recent Orders */}
          <View style={[styles.bentoCard, isWide && { flex: 1 }]}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>ORDERS</Text>
              <TouchableOpacity onPress={() => router.push("/(admin)/orders")}>
                <Text style={styles.linkSm}>View All →</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.bigCount}>{orderStats.total}</Text>

            {/* 3 Colored Mini Breakdown Bars (Alcom signature) */}
            <View style={styles.breakdownRow}>
              <View style={styles.breakdownCol}>
                <Text style={styles.breakdownLabel}>Delivery</Text>
                <View style={styles.breakdownBarRow}>
                  <Text style={styles.breakdownNum}>{orderStats.delivery}</Text>
                  <View style={styles.miniTrack}>
                    <View
                      style={[
                        styles.miniFill,
                        { width: `${Math.max(8, orderStats.deliveryPct)}%`, backgroundColor: "#F97316" },
                      ]}
                    />
                  </View>
                  <Text style={styles.breakdownPct}>{orderStats.deliveryPct}%</Text>
                </View>
              </View>

              <View style={styles.breakdownCol}>
                <Text style={styles.breakdownLabel}>Pick Up</Text>
                <View style={styles.breakdownBarRow}>
                  <Text style={styles.breakdownNum}>{orderStats.pickup}</Text>
                  <View style={styles.miniTrack}>
                    <View
                      style={[
                        styles.miniFill,
                        { width: `${Math.max(8, orderStats.pickupPct)}%`, backgroundColor: "#EAB308" },
                      ]}
                    />
                  </View>
                  <Text style={styles.breakdownPct}>{orderStats.pickupPct}%</Text>
                </View>
              </View>

              <View style={styles.breakdownCol}>
                <Text style={styles.breakdownLabel}>Completed</Text>
                <View style={styles.breakdownBarRow}>
                  <Text style={styles.breakdownNum}>{orderStats.completed}</Text>
                  <View style={styles.miniTrack}>
                    <View
                      style={[
                        styles.miniFill,
                        { width: `${Math.max(8, orderStats.completedPct)}%`, backgroundColor: "#10B981" },
                      ]}
                    />
                  </View>
                  <Text style={styles.breakdownPct}>{orderStats.completedPct}%</Text>
                </View>
              </View>
            </View>

            {/* Compact Recent Orders Table */}
            <Text style={styles.miniSectionTitle}>RECENT ORDERS</Text>
            <View style={styles.miniThRow}>
              <Text style={[styles.miniTh, { flex: 1.1 }]}>Order ID</Text>
              <Text style={[styles.miniTh, { width: 62 }]}>Qty</Text>
              <Text style={[styles.miniTh, { width: 76 }]}>Type</Text>
              <Text style={[styles.miniTh, { width: 84 }]}>Price</Text>
              <Text style={[styles.miniTh, { width: 82, textAlign: "right" }]}>Status</Text>
            </View>
            {recentOrders.map((ord) => {
              const meta = statusPillMeta(ord.status);
              const qty = ord.items.reduce((s, i) => s + i.quantity, 0);
              const isDel = ord.fulfillmentMode === "DELIVERY" || Boolean(ord.delivery);
              return (
                <TouchableOpacity
                  key={ord.id}
                  style={styles.miniTr}
                  onPress={() => router.push("/(admin)/orders")}
                >
                  <Text style={[styles.miniTdBold, { flex: 1.1 }]} numberOfLines={1}>
                    {ord.orderCode}
                  </Text>
                  <Text style={[styles.miniTdMuted, { width: 62 }]}>{qty} items</Text>
                  <Text style={[styles.miniTdMuted, { width: 76 }]}>
                    {isDel ? "Delivery" : "Pick Up"}
                  </Text>
                  <Text style={[styles.miniTdBold, { width: 84 }]}>
                    {formatRupiah(ord.totalAmount)}
                  </Text>
                  <View style={{ width: 82, alignItems: "flex-end" }}>
                    <View
                      style={[
                        styles.tinyPill,
                        { borderColor: meta.border, backgroundColor: meta.bg },
                      ]}
                    >
                      <Text style={[styles.tinyPillText, { color: meta.color }]}>
                        {meta.label}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* ROW 3: LIVE ORDER QUEUE (LEFT) + POPULAR ITEMS WITH THUMBNAILS (RIGHT) */}
        <View style={[styles.bentoRow, isWide && styles.bentoRowWide]}>
          {/* Left: Live Order Queue */}
          <View style={[styles.bentoCard, isWide && { flex: 1.3 }]}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>LIVE ORDER QUEUE</Text>
              <TouchableOpacity
                style={styles.smallBlackBtn}
                onPress={() => router.push("/(admin)/orders")}
              >
                <Text style={styles.smallBlackBtnText}>Manage Orders</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.miniThRow}>
              <Text style={[styles.miniTh, { flex: 1.3 }]}>Customer</Text>
              <Text style={[styles.miniTh, { flex: 1 }]}>Order</Text>
              <Text style={[styles.miniTh, { width: 80 }]}>Type</Text>
              <Text style={[styles.miniTh, { width: 92 }]}>Status</Text>
              <Text style={[styles.miniTh, { width: 86, textAlign: "right" }]}>Total</Text>
            </View>

            {activeQueue.length === 0 ? (
              <Text style={styles.emptyText}>No active orders in queue right now.</Text>
            ) : (
              activeQueue.map((ord) => {
                const meta = statusPillMeta(ord.status);
                const isDel = ord.fulfillmentMode === "DELIVERY" || Boolean(ord.delivery);
                return (
                  <TouchableOpacity
                    key={`q-${ord.id}`}
                    style={styles.queueRow}
                    onPress={() => router.push("/(admin)/orders")}
                  >
                    <View style={[styles.custCell, { flex: 1.3 }]}>
                      <View style={styles.rowAvatar}>
                        <Text style={styles.rowAvatarText}>
                          {(ord.user?.name || "C").slice(0, 1).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.miniTdBold} numberOfLines={1}>
                          {ord.user?.name || "Customer"}
                        </Text>
                        <Text style={styles.subTiny} numberOfLines={1}>
                          {ord.items.length} menu item(s)
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.miniTdMuted, { flex: 1 }]}>{ord.orderCode}</Text>
                    <Text style={[styles.miniTdMuted, { width: 80 }]}>
                      {isDel ? "Delivery" : "Pick Up"}
                    </Text>
                    <View style={{ width: 92 }}>
                      <View
                        style={[
                          styles.tinyPill,
                          { borderColor: meta.border, backgroundColor: meta.bg },
                        ]}
                      >
                        <Text style={[styles.tinyPillText, { color: meta.color }]}>
                          {meta.label}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.miniTdBold, { width: 86, textAlign: "right" }]}>
                      {formatRupiah(ord.totalAmount)}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </View>

          {/* Right: Popular Items with Drink Thumbnails */}
          <View style={[styles.bentoCard, isWide && { flex: 0.9 }]}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>POPULAR ITEMS</Text>
              <TouchableOpacity onPress={() => router.push("/(admin)/reports")}>
                <Text style={styles.linkSm}>All →</Text>
              </TouchableOpacity>
            </View>

            {topSellings.length === 0 ? (
              <Text style={styles.emptyText}>No sales data yet.</Text>
            ) : (
              topSellings.map((item) => {
                const matched = FALLBACK_MENU.find(
                  (m) =>
                    m.id === item.id ||
                    m.name.toLowerCase() === item.name.toLowerCase()
                );
                return (
                  <View key={item.id} style={styles.popRow}>
                    <Image
                      source={getMenuImageSource({
                        imageKey: matched?.imageKey,
                        imageUrl: matched?.imageUrl,
                        name: item.name,
                      })}
                      style={styles.popThumb}
                      resizeMode="cover"
                    />
                    <Text style={styles.popName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.popOrders}>{item.soldCount} orders</Text>
                    <Text style={styles.popRev}>{formatRupiah(item.revenue)}</Text>
                  </View>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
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
  scrollWide: { padding: 24, maxWidth: 1320, width: "100%", alignSelf: "center" },

  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  pageTitle: { fontSize: 22, fontWeight: "700", color: INK },
  headerBtns: { flexDirection: "row", gap: 8 },
  outlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 13,
    height: 36,
    borderRadius: 9,
  },
  outlineBtnText: { fontSize: 12.5, fontWeight: "600", color: INK },
  primaryBlackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COCOA,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 9,
  },
  primaryBlackBtnText: { fontSize: 12.5, fontWeight: "600", color: "#FFFFFF" },

  // Row 1 KPIs
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16,
  },
  kpiGridWide: { flexWrap: "nowrap" },
  kpiCard: {
    width: "48%",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
  },
  kpiCardWide: { flex: 1, width: undefined },
  kpiTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  kpiLabel: { fontSize: 11, fontWeight: "600", color: SUBTLE, letterSpacing: 0.5 },
  kpiValue: { fontSize: 26, fontWeight: "800", color: INK, marginTop: 10 },
  kpiSubGreen: { fontSize: 11.5, fontWeight: "600", color: "#059669", marginTop: 6 },
  kpiSubMuted: { fontSize: 11.5, color: MUTED, marginTop: 6 },

  // Bento Rows
  bentoRow: {
    gap: 14,
    marginBottom: 16,
  },
  bentoRowWide: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  bentoCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 18,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  cardTitle: { fontSize: 11.5, fontWeight: "700", color: MUTED, letterSpacing: 0.6 },
  chartSubLine: { fontSize: 11.5, color: MUTED, marginTop: 3 },
  linkSm: { fontSize: 12, fontWeight: "700", color: COCOA },

  rangePills: {
    flexDirection: "row",
    backgroundColor: "#EFECE6",
    borderRadius: 8,
    padding: 2,
    gap: 2,
  },
  rangePill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6 },
  rangePillActive: { backgroundColor: CREAM },
  rangeText: { fontSize: 11, fontWeight: "600", color: MUTED },
  rangeTextActive: { color: COCOA, fontWeight: "700" },

  bigCount: { fontSize: 28, fontWeight: "800", color: INK, marginBottom: 12 },
  breakdownRow: { flexDirection: "row", gap: 14, marginBottom: 16 },
  breakdownCol: { flex: 1, gap: 4 },
  breakdownLabel: { fontSize: 11, color: MUTED, fontWeight: "500" },
  breakdownBarRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  breakdownNum: { fontSize: 12, fontWeight: "700", color: INK },
  miniTrack: {
    flex: 1,
    height: 5,
    backgroundColor: "#F3F4F6",
    borderRadius: 999,
    overflow: "hidden",
  },
  miniFill: { height: "100%", borderRadius: 999 },
  breakdownPct: { fontSize: 10.5, color: SUBTLE, fontWeight: "600" },

  miniSectionTitle: {
    fontSize: 10.5,
    fontWeight: "700",
    color: SUBTLE,
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  miniThRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  miniTh: { fontSize: 11, fontWeight: "600", color: SUBTLE },
  miniTr: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#F7F7F8",
  },
  miniTdBold: { fontSize: 12.5, fontWeight: "600", color: INK },
  miniTdMuted: { fontSize: 12, color: MUTED },
  tinyPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  tinyPillText: { fontSize: 10.5, fontWeight: "600" },

  smallBlackBtn: {
    backgroundColor: COCOA,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
  },
  smallBlackBtnText: { fontSize: 11.5, fontWeight: "600", color: "#FFFFFF" },
  queueRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F0EA",
  },
  custCell: { flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 8 },
  rowAvatar: {
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: CREAM,
    alignItems: "center",
    justifyContent: "center",
  },
  rowAvatarText: { fontSize: 11, fontWeight: "700", color: COCOA },
  subTiny: { fontSize: 10.5, color: SUBTLE },

  popRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#F7F7F8",
  },
  popThumb: { width: 34, height: 34, borderRadius: 8, backgroundColor: "#F3F4F6" },
  popName: { flex: 1, fontSize: 13, fontWeight: "600", color: INK },
  popOrders: { fontSize: 11.5, color: MUTED },
  popRev: { fontSize: 12.5, fontWeight: "700", color: "#059669", minWidth: 74, textAlign: "right" },
  emptyText: { fontSize: 12.5, color: MUTED, paddingVertical: 18, textAlign: "center" },
});

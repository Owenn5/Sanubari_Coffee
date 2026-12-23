import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Image,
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
import { RevenueLineChart } from "@/components/RevenueLineChart";
import { useAuth } from "@/context/AuthContext";
import { FALLBACK_MENU } from "@/data/fallbackMenu";
import { api } from "@/services/api";
import { getMenuImageSource } from "@/theme/assets";
import { formatRupiah } from "@/theme/tokens";
import { AdminDashboardData, AdminReportsData, Order } from "@/types";

const COCOA = "#4A352C";
const COCOA_DEEP = "#3E2C24";
const CREAM = "#F3F1D6";
const INK = "#1E1B18";
const MUTED = "#7A7670";
const SUBTLE = "#A5A19A";
const BORDER = "#E6E4DF";
const CANVAS = "#F7F7F5";

type TimeRange = "1D" | "1W" | "1M" | "1Y";

const DEFAULT_TRENDS = [
  { day: "Mon", revenue: 0, orders: 0 },
  { day: "Tue", revenue: 0, orders: 0 },
  { day: "Wed", revenue: 0, orders: 0 },
  { day: "Thu", revenue: 0, orders: 0 },
  { day: "Fri", revenue: 0, orders: 0 },
  { day: "Sat", revenue: 0, orders: 0 },
  { day: "Sun", revenue: 0, orders: 0 },
];

function paymentBucketLabel(method: string): "QRIS" | "Cash" | "Bank Transfer" {
  if (method === "CASH") return "Cash";
  if (method === "QRIS") return "QRIS";
  return "Bank Transfer";
}

export default function AdminReportsScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const [reports, setReports] = useState<AdminReportsData | null>(null);
  const [dash, setDash] = useState<AdminDashboardData | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [range, setRange] = useState<TimeRange>("1W");
  const [customerQuery, setCustomerQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [repRes, dashRes, ordRes] = await Promise.all([
        api.getAdminReports(),
        api.getAdminDashboard(),
        api.getStaffOrders(),
      ]);
      setReports(repRes);
      setDash(dashRes);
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

  // Dynamic chart series for 1D, 1W, 1M, 1Y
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
      let dayOrders = valid.filter((o) => sameLocalDay(parseDate(o.createdAt), now));
      if (dayOrders.length === 0 && valid.length > 0) {
        const latest = parseDate(valid[0].createdAt);
        dayOrders = valid.filter((o) => sameLocalDay(parseDate(o.createdAt), latest));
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
      return [
        { day: "Open", revenue: 0, orders: 0 },
        ...[...dayOrders].reverse().map((o) => ({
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
      if (source.length === 0) return reports?.trends ?? DEFAULT_TRENDS;

      const buckets = new Map(daysOrder.map((d) => [d, { revenue: 0, orders: 0 }]));
      for (const o of source) {
        const jsDay = parseDate(o.createdAt).getDay();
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
  }, [orders, range, reports]);

  const metrics = useMemo(() => {
    const valid = orders.filter((o) => o.status !== "CANCELLED");
    const cancelled = orders.length - valid.length;
    const periodRevenue = chartData.reduce((s, p) => s + p.revenue, 0);
    const periodOrders = chartData.reduce((s, p) => s + (p.orders ?? 0), 0);
    const estProfit = Math.round(periodRevenue * 0.65);
    const estCogs = Math.max(0, periodRevenue - estProfit);
    const aov = periodOrders > 0 ? Math.round(periodRevenue / periodOrders) : 0;
    const completed = valid.filter((o) => o.status === "FINISH").length;
    const completionRate =
      orders.length > 0 ? Math.round((completed / orders.length) * 100) : 0;

    // Fulfillment split
    const deliveryCount = valid.filter(
      (o) => o.fulfillmentMode === "DELIVERY" || Boolean(o.delivery)
    ).length;
    const pickupCount = Math.max(0, valid.length - deliveryCount);
    const pctOf = (n: number, total: number) =>
      total > 0 ? Math.round((n / total) * 100) : 0;

    // Payment method split
    const payMap = {
      QRIS: { count: 0, revenue: 0, color: COCOA },
      Cash: { count: 0, revenue: 0, color: "#2E7D5B" },
      "Bank Transfer": { count: 0, revenue: 0, color: "#C89B63" },
    };
    for (const o of valid) {
      const key = paymentBucketLabel(o.paymentMethod);
      payMap[key].count += 1;
      payMap[key].revenue += o.totalAmount;
    }

    return {
      periodRevenue,
      periodOrders,
      estProfit,
      estCogs,
      aov,
      completionRate,
      cancelled,
      totalValid: valid.length,
      deliveryCount,
      pickupCount,
      deliveryPct: pctOf(deliveryCount, valid.length),
      pickupPct: pctOf(pickupCount, valid.length),
      paymentBreakdown: (["QRIS", "Cash", "Bank Transfer"] as const).map((label) => ({
        label,
        count: payMap[label].count,
        revenue: payMap[label].revenue,
        pct: pctOf(payMap[label].count, valid.length),
        color: payMap[label].color,
      })),
    };
  }, [orders, chartData]);

  // Customers sorted by highest spend
  const filteredCustomers = useMemo(() => {
    const list = [...(reports?.customers ?? [])].sort(
      (a, b) => b.totalSpent - a.totalSpent || b.orderCount - a.orderCount
    );
    const q = customerQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [reports, customerQuery]);

  const topSellings = dash?.topSellings ?? [];
  const maxSold = Math.max(1, ...topSellings.map((i) => i.soldCount));

  return (
    <View style={[styles.root, { paddingTop: isWide ? 0 : Math.max(insets.top, 8) }]}>
      {/* Alcom Top Header Bar */}
      <View style={styles.topBar}>
        <Text style={styles.welcomeLine} numberOfLines={1}>
          Financial & sales analytics for Sanubari Coffee.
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
        {/* Page Header + Timeframe Switcher */}
        <View style={styles.pageHeader}>
          <View>
            <Text style={styles.pageTitle}>Reports Overview</Text>
            <Text style={styles.pageSubtitle}>
              Revenue, estimated profit margin, payment mix & top customers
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

        {/* ROW 1: 4 CRISP KPI CARDS */}
        <View style={[styles.kpiGrid, isWide && styles.kpiGridWide]}>
          <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>GROSS REVENUE ({range})</Text>
              <Ionicons name="wallet-outline" size={15} color={SUBTLE} />
            </View>
            <Text style={styles.kpiValue}>{formatRupiah(metrics.periodRevenue)}</Text>
            <Text style={styles.kpiSubMuted}>
              Across {metrics.periodOrders} valid order(s)
            </Text>
          </View>

          <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>EST. NET PROFIT ({range})</Text>
              <Ionicons name="trending-up-outline" size={15} color="#059669" />
            </View>
            <Text style={[styles.kpiValue, { color: "#059669" }]}>
              {formatRupiah(metrics.estProfit)}
            </Text>
            <Text style={styles.kpiSubGreen}>
              65% margin • Est. COGS {formatRupiah(metrics.estCogs)}
            </Text>
          </View>

          <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>AVG ORDER VALUE</Text>
              <Ionicons name="receipt-outline" size={15} color={SUBTLE} />
            </View>
            <Text style={styles.kpiValue}>{formatRupiah(metrics.aov)}</Text>
            <Text style={styles.kpiSubMuted}>
              All-time {formatRupiah(dash?.totalRevenue ?? 0)}
            </Text>
          </View>

          <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>COMPLETION RATE</Text>
              <Ionicons name="checkmark-circle-outline" size={15} color={SUBTLE} />
            </View>
            <Text style={styles.kpiValue}>{metrics.completionRate}%</Text>
            <Text style={styles.kpiSubMuted}>
              {metrics.totalValid} valid • {metrics.cancelled} cancelled
            </Text>
          </View>
        </View>

        {/* ROW 2: REVENUE & PROFIT CHART (LEFT) + PAYMENT & FULFILLMENT MIX (RIGHT) */}
        <View style={[styles.bentoRow, isWide && styles.bentoRowWide]}>
          <View style={[styles.bentoCard, isWide && { flex: 1.35 }]}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardTitle}>REVENUE & PROFIT TRENDS</Text>
                <Text style={styles.cardSub}>
                  {range} Revenue {formatRupiah(metrics.periodRevenue)} • Est. Profit{" "}
                  {formatRupiah(metrics.estProfit)}
                </Text>
              </View>
              <View style={styles.periodTag}>
                <Text style={styles.periodTagText}>{range}</Text>
              </View>
            </View>

            <View style={{ marginTop: 8 }}>
              <RevenueLineChart
                data={chartData}
                height={isWide ? 220 : 185}
                variant="light"
                showValues
                showProfit
              />
            </View>
          </View>

          <View style={[styles.bentoCard, isWide && { flex: 0.85 }]}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>CHANNEL & PAYMENT MIX</Text>
              <Text style={styles.cardSubRight}>{metrics.totalValid} orders</Text>
            </View>

            {/* Fulfillment Split */}
            <Text style={styles.subGroupLabel}>FULFILLMENT</Text>
            <View style={styles.mixRow}>
              <View style={styles.mixTop}>
                <View style={styles.mixNameWrap}>
                  <View style={[styles.mixDot, { backgroundColor: "#EAB308" }]} />
                  <Text style={styles.mixName}>Pick Up</Text>
                </View>
                <Text style={styles.mixStat}>
                  {metrics.pickupCount} orders ({metrics.pickupPct}%)
                </Text>
              </View>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.max(4, metrics.pickupPct)}%`, backgroundColor: "#EAB308" },
                  ]}
                />
              </View>
            </View>

            <View style={styles.mixRow}>
              <View style={styles.mixTop}>
                <View style={styles.mixNameWrap}>
                  <View style={[styles.mixDot, { backgroundColor: "#F97316" }]} />
                  <Text style={styles.mixName}>Delivery</Text>
                </View>
                <Text style={styles.mixStat}>
                  {metrics.deliveryCount} orders ({metrics.deliveryPct}%)
                </Text>
              </View>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.max(4, metrics.deliveryPct)}%`, backgroundColor: "#F97316" },
                  ]}
                />
              </View>
            </View>

            {/* Payment Method Split */}
            <Text style={[styles.subGroupLabel, { marginTop: 14 }]}>PAYMENT METHODS</Text>
            {metrics.paymentBreakdown.map((pm) => (
              <View key={pm.label} style={styles.mixRow}>
                <View style={styles.mixTop}>
                  <View style={styles.mixNameWrap}>
                    <View style={[styles.mixDot, { backgroundColor: pm.color }]} />
                    <Text style={styles.mixName}>{pm.label}</Text>
                  </View>
                  <Text style={styles.mixStat}>
                    {formatRupiah(pm.revenue)} ({pm.pct}%)
                  </Text>
                </View>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${Math.max(pm.count > 0 ? 6 : 0, pm.pct)}%`,
                        backgroundColor: pm.color,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* ROW 3: TOP CUSTOMERS TABLE (LEFT) + BEST-SELLING MENU (RIGHT) */}
        <View style={[styles.bentoRow, isWide && styles.bentoRowWide]}>
          <View style={[styles.bentoCard, isWide && { flex: 1.25 }]}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>CUSTOMERS & SPEND</Text>
              <View style={styles.searchWrap}>
                <Ionicons name="search-outline" size={14} color={SUBTLE} />
                <TextInput
                  style={styles.searchInput}
                  value={customerQuery}
                  onChangeText={setCustomerQuery}
                  placeholder="Search customer..."
                  placeholderTextColor={SUBTLE}
                />
              </View>
            </View>

            <View style={styles.tableHead}>
              <Text style={[styles.th, { flex: 1.4 }]}>Customer</Text>
              <Text style={[styles.th, { width: 72 }]}>Orders</Text>
              <Text style={[styles.th, { width: 108, textAlign: "right" }]}>Total Spent</Text>
            </View>

            {filteredCustomers.length === 0 ? (
              <Text style={styles.emptyText}>No matching customers found.</Text>
            ) : (
              filteredCustomers.map((c) => (
                <View key={c.id} style={styles.tableRow}>
                  <View style={[styles.custCell, { flex: 1.4 }]}>
                    <View style={styles.rankAvatar}>
                      <Text style={styles.rankText}>
                        {c.name.slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.nameRow}>
                        <Text style={styles.tdBold} numberOfLines={1}>
                          {c.name}
                        </Text>
                        {c.isNew && c.id !== "CU0000" ? (
                          <View style={styles.newPill}>
                            <Text style={styles.newText}>NEW</Text>
                          </View>
                        ) : null}
                      </View>
                      {c.id !== "CU0000" && c.phone !== "+620000000000" ? (
                        <Text style={styles.tdSub} numberOfLines={1}>
                          {c.phone}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <Text style={[styles.tdMuted, { width: 72 }]}>{c.orderCount} orders</Text>
                  <Text style={[styles.tdMoney, { width: 108, textAlign: "right" }]}>
                    {formatRupiah(c.totalSpent)}
                  </Text>
                </View>
              ))
            )}
          </View>

          <View style={[styles.bentoCard, isWide && { flex: 0.95 }]}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>BEST-SELLING MENU</Text>
              <Text style={styles.cardSubRight}>Top {topSellings.length}</Text>
            </View>

            {topSellings.length === 0 ? (
              <Text style={styles.emptyText}>No product sales recorded yet.</Text>
            ) : (
              topSellings.map((item) => {
                const matched = FALLBACK_MENU.find(
                  (m) =>
                    m.id === item.id ||
                    m.name.toLowerCase() === item.name.toLowerCase()
                );
                const sharePct = Math.round((item.soldCount / maxSold) * 100);
                return (
                  <View key={item.id} style={styles.menuRow}>
                    <Image
                      source={getMenuImageSource({
                        imageKey: matched?.imageKey,
                        imageUrl: matched?.imageUrl,
                        name: item.name,
                      })}
                      style={styles.menuThumb}
                      resizeMode="cover"
                    />
                    <View style={{ flex: 1 }}>
                      <View style={styles.menuTopLine}>
                        <Text style={styles.tdBold} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={styles.menuRev}>{formatRupiah(item.revenue)}</Text>
                      </View>
                      <View style={styles.menuBarRow}>
                        <View style={[styles.barTrack, { flex: 1 }]}>
                          <View
                            style={[
                              styles.barFill,
                              { width: `${Math.max(10, sharePct)}%`, backgroundColor: COCOA },
                            ]}
                          />
                        </View>
                        <Text style={styles.menuCount}>{item.soldCount} sold</Text>
                      </View>
                    </View>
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
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 18,
  },
  pageTitle: { fontSize: 22, fontWeight: "700", color: INK },
  pageSubtitle: { fontSize: 12.5, color: MUTED, marginTop: 2 },

  rangePills: {
    flexDirection: "row",
    backgroundColor: "#EFECE6",
    borderRadius: 10,
    padding: 3,
    gap: 3,
  },
  rangePill: { paddingHorizontal: 13, paddingVertical: 6, borderRadius: 7 },
  rangePillActive: { backgroundColor: CREAM },
  rangeText: { fontSize: 12, fontWeight: "600", color: MUTED },
  rangeTextActive: { color: COCOA, fontWeight: "700" },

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
  kpiValue: { fontSize: 24, fontWeight: "800", color: INK, marginTop: 10 },
  kpiSubGreen: { fontSize: 11.5, fontWeight: "600", color: "#059669", marginTop: 6 },
  kpiSubMuted: { fontSize: 11.5, color: MUTED, marginTop: 6 },

  bentoRow: { gap: 14, marginBottom: 16 },
  bentoRowWide: { flexDirection: "row", alignItems: "stretch" },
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
    gap: 10,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 11.5, fontWeight: "700", color: MUTED, letterSpacing: 0.6 },
  cardSub: { fontSize: 12, color: SUBTLE, marginTop: 2 },
  cardSubRight: { fontSize: 11.5, fontWeight: "600", color: SUBTLE },
  periodTag: {
    backgroundColor: CREAM,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  periodTagText: { fontSize: 11, fontWeight: "700", color: COCOA },

  subGroupLabel: {
    fontSize: 10.5,
    fontWeight: "700",
    color: SUBTLE,
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  mixRow: { marginBottom: 10 },
  mixTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 5,
  },
  mixNameWrap: { flexDirection: "row", alignItems: "center", gap: 7 },
  mixDot: { width: 8, height: 8, borderRadius: 999 },
  mixName: { fontSize: 12.5, fontWeight: "600", color: INK },
  mixStat: { fontSize: 11.5, color: MUTED, fontWeight: "500" },
  barTrack: {
    height: 6,
    backgroundColor: "#F3F4F6",
    borderRadius: 999,
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: 999 },

  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: CANVAS,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 32,
    minWidth: 170,
  },
  searchInput: { flex: 1, fontSize: 12, color: INK, paddingVertical: 0 },

  tableHead: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  th: { fontSize: 11, fontWeight: "600", color: SUBTLE },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F7F7F8",
  },
  custCell: { flexDirection: "row", alignItems: "center", gap: 10, paddingRight: 8 },
  rankAvatar: {
    width: 32,
    height: 32,
    borderRadius: 999,
    backgroundColor: CREAM,
    alignItems: "center",
    justifyContent: "center",
  },
  rankText: { fontSize: 12, fontWeight: "700", color: COCOA },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  tdBold: { fontSize: 13, fontWeight: "600", color: INK },
  tdSub: { fontSize: 11, color: SUBTLE, marginTop: 1 },
  tdMuted: { fontSize: 12, color: MUTED },
  tdMoney: { fontSize: 13, fontWeight: "700", color: INK },

  newPill: {
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  newText: { fontSize: 9.5, fontWeight: "700", color: "#059669" },

  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#F7F7F8",
  },
  menuThumb: { width: 38, height: 38, borderRadius: 9, backgroundColor: "#F3F4F6" },
  menuTopLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 5,
    gap: 8,
  },
  menuRev: { fontSize: 12.5, fontWeight: "700", color: "#059669" },
  menuBarRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  menuCount: { fontSize: 11, color: MUTED, fontWeight: "600", minWidth: 44, textAlign: "right" },
  emptyText: { fontSize: 12.5, color: MUTED, paddingVertical: 18, textAlign: "center" },
});

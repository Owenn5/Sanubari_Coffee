import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { CustomizeModal } from "@/components/CustomizeModal";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/services/api";
import { getMenuImageSource } from "@/theme/assets";
import { formatRupiah } from "@/theme/tokens";
import { AdminCustomerRow, MenuCategory, MenuItem, PaymentMethod } from "@/types";

const COCOA = "#4A352C";
const COCOA_DEEP = "#3E2C24";
const CREAM = "#F3F1D6";
const CREAM_SOFT = "#FAF8EC";
const SAGE_BORDER = "#C8C5A3";
const INK = "#1E1B18";
const MUTED = "#7A7670";
const SUBTLE = "#A5A19A";
const BORDER = "#E6E4DF";
const CANVAS = "#F7F7F5";

interface PosLine {
  key: string;
  item: MenuItem;
  quantity: number;
  notes: string;
}

const PAY_OPTIONS: {
  key: PaymentMethod;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: "CASH", label: "Cash", icon: "cash-outline" },
  { key: "QRIS", label: "QRIS", icon: "qr-code-outline" },
  { key: "VA_BCA", label: "Bank", icon: "card-outline" },
];

const ORDER_TYPES = ["Dine-In", "Take Away"] as const;

function categoryLabel(cat: MenuCategory): string {
  if (cat === "COFFE") return "Coffee";
  if (cat === "NON_COFFE") return "Non-Coffee";
  return "Snacks";
}

function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return `62${digits}`;
}

export default function CashierPosScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 940;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [phoneInput, setPhoneInput] = useState("");
  const [category, setCategory] = useState<MenuCategory | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [orderType, setOrderType] = useState<(typeof ORDER_TYPES)[number]>("Dine-In");
  const [cart, setCart] = useState<PosLine[]>([]);
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [menuRes, custRes] = await Promise.all([
        api.getMenu(),
        api.getStaffCustomers(),
      ]);
      setMenu(menuRes.items);
      setCustomers(custRes.customers);
    } catch {
      // ignore offline
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const catCounts = useMemo(
    () => ({
      ALL: menu.length,
      COFFE: menu.filter((m) => m.category === "COFFE").length,
      NON_COFFE: menu.filter((m) => m.category === "NON_COFFE").length,
      SNACK: menu.filter((m) => m.category === "SNACK").length,
    }),
    [menu]
  );

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menu.filter((m) => {
      if (category !== "ALL" && m.category !== category) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q);
    });
  }, [menu, category, searchQuery]);

  const qtyById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of cart) {
      map[c.item.id] = (map[c.item.id] || 0) + c.quantity;
    }
    return map;
  }, [cart]);

  const addItem = (item: MenuItem, customNotes?: string, quantity = 1) => {
    if (item.isOutOfStock) return;
    const notes =
      customNotes ||
      (item.category === "SNACK" ? "Freshly made" : "Iced • Regular Ice • Fresh Milk");
    const key = `${item.id}::${notes}`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
        return next;
      }
      return [...prev, { key, item, quantity, notes }];
    });
  };

  const updateLineQty = (lineKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === lineKey ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const decrementByItemId = (itemId: string) => {
    setCart((prev) => {
      const idx = [...prev].reverse().findIndex((c) => c.item.id === itemId);
      if (idx < 0) return prev;
      const realIdx = prev.length - 1 - idx;
      const next = [...prev];
      if (next[realIdx].quantity <= 1) {
        next.splice(realIdx, 1);
      } else {
        next[realIdx] = { ...next[realIdx], quantity: next[realIdx].quantity - 1 };
      }
      return next;
    });
  };

  const phoneDigits = phoneInput.replace(/\D/g, "");
  const isPhoneValid = phoneDigits.length >= 8;

  const matchedCustomer = useMemo(() => {
    if (phoneDigits.length < 6) return null;
    const norm = normalizePhoneDigits(phoneInput);
    return (
      customers.find((c) => {
        const cNorm = normalizePhoneDigits(c.phone);
        const cRaw = c.phone.replace(/\D/g, "");
        return cNorm === norm || cRaw === phoneDigits;
      }) || null
    );
  }, [customers, phoneInput, phoneDigits]);

  const totalItemsCount = cart.reduce((s, c) => s + c.quantity, 0);
  const subtotal = cart.reduce((s, c) => s + c.item.price * c.quantity, 0);
  const tax = Math.round(subtotal * 0.1);
  const total = subtotal + tax;

  const handleSubmitOrder = async () => {
    if (cart.length === 0) {
      Alert.alert("Cart Empty", "Select at least 1 menu item first.");
      return;
    }
    if (!isPhoneValid) {
      Alert.alert("Phone Required", "Enter a valid customer phone number (at least 8 digits).");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createPosOrder({
        ...(matchedCustomer
          ? { customerId: matchedCustomer.id }
          : { customerPhone: phoneInput.trim() }),
        paymentMethod,
        items: cart.map((c) => ({
          menuItemId: c.item.id,
          quantity: c.quantity,
          notes: `${orderType} • ${c.notes}`,
        })),
      });
      setCart([]);
      setPhoneInput("");
      load();
      Alert.alert(
        "Order Confirmed",
        `Order ${res.order.orderCode} (${formatRupiah(res.order.totalAmount)}) has been sent to kitchen.`,
        [
          { text: "New Order" },
          { text: "View Orders", onPress: () => router.push("/(admin)/orders") },
        ]
      );
    } catch (err) {
      Alert.alert("Order Failed", err instanceof Error ? err.message : "Could not create order.");
    } finally {
      setSubmitting(false);
    }
  };

  // Responsive card width for circular-photo menu cards
  const numCols = width >= 1340 ? 4 : width >= 1060 ? 3 : 2;
  const tileBasis = numCols === 4 ? "23.5%" : numCols === 3 ? "31.7%" : "48.2%";

  const rightSummaryPanel = (
    <View style={[styles.rightPanel, isWide && styles.rightPanelWide]}>
      {/* Order Header */}
      <View style={styles.rightTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.rightTitle} numberOfLines={1}>
            {matchedCustomer ? matchedCustomer.name : "New POS Order"}
          </Text>
          <Text style={styles.rightSub}>{orderType} • Cashier Checkout</Text>
        </View>
        <View style={styles.rightTopActions}>
          <TouchableOpacity
            style={styles.typeToggleChip}
            onPress={() =>
              setOrderType((prev) => (prev === "Dine-In" ? "Take Away" : "Dine-In"))
            }
          >
            <Ionicons name="swap-horizontal-outline" size={13} color={COCOA} />
            <Text style={styles.typeToggleText}>{orderType}</Text>
          </TouchableOpacity>
          {cart.length > 0 && (
            <TouchableOpacity style={styles.trashIconBtn} onPress={() => setCart([])}>
              <Ionicons name="trash-outline" size={16} color="#EF4444" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Customer Phone Number Input */}
      <View style={styles.phoneSection}>
        <Text style={styles.phoneLabel}>Customer Phone Number</Text>
        <View
          style={[
            styles.phoneInputWrap,
            matchedCustomer && styles.phoneInputMatched,
          ]}
        >
          <Ionicons
            name="call-outline"
            size={15}
            color={matchedCustomer ? COCOA : SUBTLE}
          />
          <TextInput
            style={styles.phoneInput}
            placeholder="e.g. 08142814281 or +628..."
            placeholderTextColor={SUBTLE}
            value={phoneInput}
            onChangeText={setPhoneInput}
            keyboardType="phone-pad"
          />
          {phoneInput.length > 0 && (
            <TouchableOpacity onPress={() => setPhoneInput("")}>
              <Ionicons name="close-circle" size={15} color={SUBTLE} />
            </TouchableOpacity>
          )}
        </View>

        {matchedCustomer ? (
          <View style={styles.phoneHintRow}>
            <Ionicons name="checkmark-circle" size={13} color="#2E7D5B" />
            <Text style={styles.phoneHintMatched}>
              Member found: {matchedCustomer.name}
            </Text>
          </View>
        ) : isPhoneValid ? (
          <View style={styles.phoneHintRow}>
            <Ionicons name="person-outline" size={13} color={MUTED} />
            <Text style={styles.phoneHintNew}>Walk-in guest order</Text>
          </View>
        ) : (
          <Text style={styles.phoneHintIdle}>
            Enter phone number to link order to customer
          </Text>
        )}
      </View>

      <View style={styles.sectionDivider} />

      {/* Ordered Items List */}
      <View style={styles.orderedHeader}>
        <Text style={styles.orderedTitle}>Ordered Items</Text>
        <Text style={styles.orderedCount}>{String(totalItemsCount).padStart(2, "0")}</Text>
      </View>

      {cart.length === 0 ? (
        <View style={styles.emptyCartBox}>
          <Ionicons name="cafe-outline" size={26} color={SUBTLE} />
          <Text style={styles.emptyCartText}>Tap + on any item to add to order</Text>
        </View>
      ) : (
        <View style={styles.orderedList}>
          {cart.map((line) => (
            <View key={line.key} style={styles.orderedRow}>
              <TouchableOpacity
                style={styles.qtyBadgeBtn}
                onPress={() => updateLineQty(line.key, -1)}
              >
                <Text style={styles.qtyBadgeText}>{line.quantity}x</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.orderedName} numberOfLines={1}>
                  {line.item.name}
                </Text>
                <Text style={styles.orderedNotes} numberOfLines={1}>
                  {line.notes}
                </Text>
              </View>
              <Text style={styles.orderedPrice}>
                {formatRupiah(line.item.price * line.quantity)}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.sectionDivider} />

      {/* Payment Summary */}
      <Text style={styles.orderedTitle}>Payment Summary</Text>
      <View style={styles.summaryRows}>
        <View style={styles.sumRow}>
          <Text style={styles.sumLabel}>Subtotal</Text>
          <Text style={styles.sumVal}>{formatRupiah(subtotal)}</Text>
        </View>
        <View style={styles.sumRow}>
          <Text style={styles.sumLabel}>Tax (10%)</Text>
          <Text style={styles.sumVal}>{formatRupiah(tax)}</Text>
        </View>
        <View style={styles.sumDivider} />
        <View style={styles.sumRow}>
          <Text style={styles.payableLabel}>Total Payable</Text>
          <Text style={styles.payableVal}>{formatRupiah(total)}</Text>
        </View>
      </View>

      {/* Payment Method 3 Tiles */}
      <Text style={[styles.orderedTitle, { marginTop: 14, marginBottom: 10 }]}>
        Payment Method
      </Text>
      <View style={styles.payRow}>
        {PAY_OPTIONS.map((p) => {
          const active = paymentMethod === p.key;
          return (
            <TouchableOpacity
              key={p.key}
              style={[styles.payTile, active && styles.payTileActive]}
              onPress={() => setPaymentMethod(p.key)}
              activeOpacity={0.85}
            >
              <Ionicons name={p.icon} size={16} color={active ? COCOA : MUTED} />
              <Text style={[styles.payTileText, active && styles.payTileTextActive]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Primary Place Order Button */}
      <TouchableOpacity
        style={[
          styles.placeBtn,
          (cart.length === 0 || !isPhoneValid || submitting) && styles.placeBtnDisabled,
        ]}
        onPress={handleSubmitOrder}
        disabled={cart.length === 0 || !isPhoneValid || submitting}
        activeOpacity={0.9}
      >
        {submitting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.placeBtnText}>
            {cart.length > 0 ? `Place Order • ${formatRupiah(total)}` : "Place Order"}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={[styles.root, { paddingTop: isWide ? 0 : Math.max(insets.top, 8) }]}>
      {/* Top Search + Staff Profile Bar */}
      <View style={styles.topBar}>
        <View style={styles.topSearchWrap}>
          <Ionicons name="search-outline" size={16} color={SUBTLE} />
          <TextInput
            style={styles.topSearchInput}
            placeholder="Search menu..."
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

        <View style={styles.topRight}>
          <TouchableOpacity style={styles.iconCircle} onPress={load}>
            <Ionicons
              name={refreshing ? "sync" : "refresh-outline"}
              size={17}
              color={INK}
            />
          </TouchableOpacity>
          <View style={styles.staffBlock}>
            <View style={styles.staffAvatar}>
              <Text style={styles.staffAvatarText}>
                {(user?.name || "C").slice(0, 1).toUpperCase()}
              </Text>
            </View>
            {isWide && (
              <View>
                <Text style={styles.staffName}>{user?.name || "Cashier"}</Text>
                <Text style={styles.staffRole}>
                  {user?.role === "ADMIN" ? "Admin" : "Cashier"}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.bodyScroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={isWide ? styles.splitLayout : undefined}>
          {/* LEFT MAIN WORKSPACE: SANUBARI MENU */}
          <View style={isWide ? styles.leftCol : undefined}>
            <View style={styles.menuHeadingRow}>
              <Text style={styles.sectionHeading}>Sanubari Menu</Text>
              <Text style={styles.menuSubCount}>{filteredMenu.length} items</Text>
            </View>

            {/* Category Cards with Icons */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catCardsRow}
            >
              {(
                [
                  {
                    key: "ALL",
                    label: "All Menu",
                    count: catCounts.ALL,
                    icon: "grid-outline" as const,
                    tint: CREAM,
                    iconColor: COCOA,
                  },
                  {
                    key: "COFFE",
                    label: "Coffee",
                    count: catCounts.COFFE,
                    icon: "cafe-outline" as const,
                    tint: "#EFE5DC",
                    iconColor: COCOA_DEEP,
                  },
                  {
                    key: "NON_COFFE",
                    label: "Non-Coffee",
                    count: catCounts.NON_COFFE,
                    icon: "leaf-outline" as const,
                    tint: "#E8ECD8",
                    iconColor: "#4D5D2E",
                  },
                  {
                    key: "SNACK",
                    label: "Snacks",
                    count: catCounts.SNACK,
                    icon: "fast-food-outline" as const,
                    tint: "#F5EAD8",
                    iconColor: "#8A5A2B",
                  },
                ] as const
              ).map((c) => {
                const active = category === c.key;
                return (
                  <TouchableOpacity
                    key={c.key}
                    style={[styles.catCard, active && styles.catCardActive]}
                    onPress={() => setCategory(c.key)}
                    activeOpacity={0.85}
                  >
                    <View style={[styles.catIconBox, { backgroundColor: c.tint }]}>
                      <Ionicons name={c.icon} size={17} color={c.iconColor} />
                    </View>
                    <View>
                      <Text style={[styles.catCardTitle, active && { color: COCOA }]}>
                        {c.label}
                      </Text>
                      <Text style={styles.catCardSub}>{c.count} items</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Circular-Photo Menu Grid */}
            <View style={styles.menuGrid}>
              {filteredMenu.map((item) => {
                const qty = qtyById[item.id] || 0;
                const soldOut = Boolean(item.isOutOfStock);
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.menuCard,
                      { width: tileBasis },
                      qty > 0 && styles.menuCardSelected,
                    ]}
                  >
                    <TouchableOpacity
                      onPress={() => !soldOut && setCustomizingItem(item)}
                      disabled={soldOut}
                      activeOpacity={0.8}
                    >
                      <View style={styles.circleImgWrap}>
                        <Image
                          source={getMenuImageSource(item)}
                          style={styles.circleImg}
                          resizeMode="cover"
                        />
                      </View>

                      <Text style={styles.cardCategory}>{categoryLabel(item.category)}</Text>
                      <Text style={styles.cardName} numberOfLines={1}>
                        {item.name}
                      </Text>
                    </TouchableOpacity>

                    <View style={styles.cardFooter}>
                      <Text style={styles.cardPrice}>{formatRupiah(item.price)}</Text>
                      {soldOut ? (
                        <View style={styles.soldOutTag}>
                          <Text style={styles.soldOutText}>Out</Text>
                        </View>
                      ) : (
                        <View style={styles.stepper}>
                          <TouchableOpacity
                            style={[
                              styles.stepMinus,
                              qty === 0 && styles.stepMinusDisabled,
                            ]}
                            onPress={() => qty > 0 && decrementByItemId(item.id)}
                            disabled={qty === 0}
                          >
                            <Ionicons
                              name="remove"
                              size={12}
                              color={qty > 0 ? INK : SUBTLE}
                            />
                          </TouchableOpacity>
                          <Text style={styles.stepQty}>{qty}</Text>
                          <TouchableOpacity
                            style={styles.stepPlus}
                            onPress={() => addItem(item)}
                          >
                            <Ionicons name="add" size={13} color="#FFFFFF" />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          {/* RIGHT SUMMARY & PAYMENT SIDEBAR */}
          {rightSummaryPanel}
        </View>
      </ScrollView>

      <CustomizeModal
        item={customizingItem}
        onClose={() => setCustomizingItem(null)}
        onConfirm={(item, notes, quantity) => addItem(item, notes, quantity)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CANVAS },

  // Top Header Bar
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    gap: 12,
  },
  topSearchWrap: {
    flex: 1,
    maxWidth: 380,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: CANVAS,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 38,
  },
  topSearchInput: { flex: 1, fontSize: 13, color: INK, paddingVertical: 0 },
  topRight: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: CANVAS,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: "center",
    justifyContent: "center",
  },
  staffBlock: { flexDirection: "row", alignItems: "center", gap: 9 },
  staffAvatar: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: COCOA_DEEP,
    alignItems: "center",
    justifyContent: "center",
  },
  staffAvatarText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  staffName: { fontSize: 13, fontWeight: "700", color: INK },
  staffRole: { fontSize: 11, color: MUTED },

  bodyScroll: { padding: 18, paddingBottom: 38 },
  splitLayout: { flexDirection: "row", gap: 18, alignItems: "flex-start" },
  leftCol: { flex: 1, minWidth: 0 },

  sectionHeading: {
    fontSize: 18,
    fontWeight: "700",
    color: INK,
    marginBottom: 12,
  },

  // Menu Category Cards
  menuHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  menuSubCount: { fontSize: 12, color: SUBTLE, fontWeight: "600", marginBottom: 12 },
  catCardsRow: { gap: 10, paddingBottom: 16 },
  catCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    minWidth: 132,
  },
  catCardActive: {
    borderColor: COCOA,
    backgroundColor: CREAM,
  },
  catIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  catCardTitle: { fontSize: 13, fontWeight: "700", color: INK },
  catCardSub: { fontSize: 11, color: SUBTLE, marginTop: 1 },

  // Circular-Photo Menu Grid
  menuGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 18,
  },
  menuCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: BORDER,
    padding: 13,
  },
  menuCardSelected: {
    borderColor: COCOA,
    backgroundColor: CREAM_SOFT,
  },
  circleImgWrap: {
    width: 82,
    height: 82,
    borderRadius: 999,
    alignSelf: "center",
    overflow: "hidden",
    backgroundColor: CREAM,
    marginBottom: 12,
    borderWidth: 3,
    borderColor: CREAM,
  },
  circleImg: { width: "100%", height: "100%" },
  cardCategory: { fontSize: 11, color: SUBTLE, fontWeight: "500" },
  cardName: {
    fontSize: 13.5,
    fontWeight: "700",
    color: INK,
    marginTop: 2,
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  cardPrice: { fontSize: 13, fontWeight: "800", color: INK },
  stepper: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepMinus: {
    width: 22,
    height: 22,
    borderRadius: 999,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  stepMinusDisabled: { opacity: 0.45 },
  stepQty: { fontSize: 12.5, fontWeight: "700", color: INK, minWidth: 14, textAlign: "center" },
  stepPlus: {
    width: 22,
    height: 22,
    borderRadius: 999,
    backgroundColor: COCOA,
    alignItems: "center",
    justifyContent: "center",
  },
  soldOutTag: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  soldOutText: { fontSize: 10.5, fontWeight: "700", color: "#DC2626" },

  // Right Sidebar Order & Payment Panel
  rightPanel: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 18,
  },
  rightPanelWide: { width: 336 },
  rightTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  rightTitle: { fontSize: 16, fontWeight: "800", color: INK },
  rightSub: { fontSize: 12, color: SUBTLE, marginTop: 2 },
  rightTopActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  typeToggleChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: CREAM,
    borderWidth: 1,
    borderColor: SAGE_BORDER,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  typeToggleText: { fontSize: 11, fontWeight: "700", color: COCOA },
  trashIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
  },

  // Phone Input
  phoneSection: { marginTop: 14 },
  phoneLabel: {
    fontSize: 11.5,
    fontWeight: "600",
    color: MUTED,
    marginBottom: 6,
  },
  phoneInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: CANVAS,
    borderWidth: 1.2,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 11,
    height: 40,
  },
  phoneInputMatched: {
    borderColor: COCOA,
    backgroundColor: CREAM_SOFT,
  },
  phoneInput: { flex: 1, fontSize: 13, fontWeight: "600", color: INK, paddingVertical: 0 },
  phoneHintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 6,
  },
  phoneHintMatched: { fontSize: 11.5, fontWeight: "600", color: "#2E7D5B" },
  phoneHintNew: { fontSize: 11.5, color: MUTED },
  phoneHintIdle: { fontSize: 11, color: SUBTLE, marginTop: 6 },

  sectionDivider: { height: 1, backgroundColor: BORDER, marginVertical: 14 },

  orderedHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  orderedTitle: { fontSize: 14.5, fontWeight: "700", color: INK },
  orderedCount: { fontSize: 13.5, fontWeight: "700", color: SUBTLE },
  emptyCartBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
    backgroundColor: CANVAS,
    borderRadius: 12,
    gap: 6,
  },
  emptyCartText: { fontSize: 12, color: SUBTLE },
  orderedList: { gap: 10 },
  orderedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  qtyBadgeBtn: {
    backgroundColor: CANVAS,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  qtyBadgeText: { fontSize: 12, fontWeight: "700", color: INK },
  orderedName: { fontSize: 13, color: INK, fontWeight: "600" },
  orderedNotes: { fontSize: 11, color: SUBTLE, marginTop: 1 },
  orderedPrice: { fontSize: 13, fontWeight: "700", color: INK },

  summaryRows: { gap: 8, marginTop: 10 },
  sumRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sumLabel: { fontSize: 12.5, color: MUTED },
  sumVal: { fontSize: 12.5, fontWeight: "700", color: INK },
  sumDivider: { height: 1, backgroundColor: BORDER, marginVertical: 4 },
  payableLabel: { fontSize: 14, fontWeight: "800", color: INK },
  payableVal: { fontSize: 15, fontWeight: "800", color: INK },

  payRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  payTile: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: BORDER,
    backgroundColor: "#FFFFFF",
  },
  payTileActive: {
    borderColor: COCOA,
    backgroundColor: CREAM,
  },
  payTileText: { fontSize: 12, fontWeight: "600", color: MUTED },
  payTileTextActive: { color: COCOA, fontWeight: "700" },

  placeBtn: {
    backgroundColor: COCOA,
    height: 44,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  placeBtnDisabled: { opacity: 0.45 },
  placeBtnText: { fontSize: 13.5, fontWeight: "700", color: "#FFFFFF" },
});

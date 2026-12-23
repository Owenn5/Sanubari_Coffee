import React, { useEffect, useMemo, useState } from "react";
import {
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
import { DeliveryMapModal } from "@/components/DeliveryMapModal";
import { useAuth } from "@/context/AuthContext";
import { STORE_LOCATION, useCart } from "@/context/CartContext";
import { useOrders } from "@/context/OrderContext";
import { FALLBACK_MENU } from "@/data/fallbackMenu";
import { api } from "@/services/api";
import { getMenuImageSource, Images } from "@/theme/assets";
import { Colors, formatRupiah, Radii, Shadows } from "@/theme/tokens";
import { MenuCategory, MenuItem } from "@/types";

type TabKey = "SIGNATURE" | MenuCategory;

const CATEGORY_TABS: { key: TabKey; label: string }[] = [
  { key: "SIGNATURE", label: "Signature Blends" },
  { key: "COFFE", label: "Coffee" },
  { key: "NON_COFFE", label: "Non-Coffee" },
  { key: "SNACK", label: "Snacks" },
];

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user, refreshUser } = useAuth();
  const {
    items: cartItems,
    addItem,
    itemCount,
    subtotal,
    fulfillmentMode,
    setFulfillmentMode,
    deliveryLocation,
    setDeliveryLocation,
  } = useCart();
  const { activeOrder, refreshOrders } = useOrders();

  const [menu, setMenu] = useState<MenuItem[]>(FALLBACK_MENU);
  const [selectedTab, setSelectedTab] = useState<TabKey>("SIGNATURE");
  const [searchQuery, setSearchQuery] = useState("");
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [mapModalOpen, setMapModalOpen] = useState(false);

  useEffect(() => {
    api
      .getMenu()
      .then((res) => {
        if (res.items.length > 0) setMenu(res.items);
      })
      .catch(() => {});
    refreshOrders();
    refreshUser();
  }, [refreshOrders, refreshUser]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menu.filter((m) => {
      if (m.name.toLowerCase().includes("bundle")) return false;
      if (q) {
        return m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q);
      }
      if (selectedTab === "SIGNATURE") return true;
      return m.category === selectedTab;
    });
  }, [menu, searchQuery, selectedTab]);

  const featuredItem = useMemo(
    () => menu.find((m) => m.name.toLowerCase().includes("matcha")) || menu[0],
    [menu]
  );

  const activeTabLabel =
    CATEGORY_TABS.find((t) => t.key === selectedTab)?.label || "Coffee";

  const numCols = width >= 1024 ? 4 : width >= 680 ? 3 : 2;
  const gap = 14;
  const horizontalPad = width >= 768 ? 28 : 20;
  const containerWidth = Math.min(width, 1080) - horizontalPad * 2;
  const cardWidth = Math.floor((containerWidth - gap * (numCols - 1)) / numCols);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top + 12, 20),
            paddingHorizontal: horizontalPad,
            paddingBottom: itemCount > 0 ? 102 : 28,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.innerWrap}>
          {/* Top Brand Emblem + Pick Up / Delivery Switcher + Bag */}
          <View style={styles.topBar}>
            <View style={styles.logoCircle}>
              <Image source={Images["logo-splash"]} style={styles.logo} resizeMode="contain" />
            </View>

            <View style={styles.topRight}>
              {/* Compact Pick Up / Delivery Pill */}
              <View style={styles.modeSwitch}>
                <TouchableOpacity
                  style={[
                    styles.modePillBtn,
                    fulfillmentMode === "PICKUP" && styles.modePillBtnActive,
                  ]}
                  onPress={() => setFulfillmentMode("PICKUP")}
                >
                  <Text
                    style={[
                      styles.modePillText,
                      fulfillmentMode === "PICKUP" && styles.modePillTextActive,
                    ]}
                  >
                    Pick Up
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modePillBtn,
                    fulfillmentMode === "DELIVERY" && styles.modePillBtnActive,
                  ]}
                  onPress={() => {
                    setFulfillmentMode("DELIVERY");
                    setMapModalOpen(true);
                  }}
                >
                  <Text
                    style={[
                      styles.modePillText,
                      fulfillmentMode === "DELIVERY" && styles.modePillTextActive,
                    ]}
                  >
                    Delivery
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.bagBtn}
                onPress={() => router.push("/chat")}
                activeOpacity={0.8}
              >
                <Ionicons name="chatbubble-ellipses-outline" size={19} color={Colors.primaryDeep} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.bagBtn}
                onPress={() => router.push("/cart")}
                activeOpacity={0.8}
              >
                <Ionicons name="bag-handle-outline" size={20} color={Colors.primaryDeep} />
                {itemCount > 0 && (
                  <View style={styles.bagBadge}>
                    <Text style={styles.bagBadgeText}>{itemCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Signature Greeting */}
          <Text style={styles.greetingTitle}>
            Good to see you,{" "}
            <Text style={styles.greetingName}>{user?.name || "Friend"}!</Text>
          </Text>
          <Text style={styles.greetingSub}>Ready for coffee today?</Text>

          {/* Iconic Cream Search Bar */}
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color={Colors.primaryDeep} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search your coffee..."
              placeholderTextColor={Colors.borderOlive}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={18} color={Colors.borderOlive} />
              </TouchableOpacity>
            )}
          </View>

          {/* Location / Delivery Map Strip */}
          <TouchableOpacity
            style={styles.locationStrip}
            onPress={() => setMapModalOpen(true)}
            activeOpacity={0.85}
          >
            <Ionicons
              name={fulfillmentMode === "PICKUP" ? "storefront-outline" : "location-outline"}
              size={16}
              color={Colors.primaryDeep}
            />
            <Text style={styles.locationText} numberOfLines={1}>
              {fulfillmentMode === "PICKUP"
                ? `${STORE_LOCATION.label} • Self Pick-Up`
                : `Deliver to ${deliveryLocation.label} (${deliveryLocation.distanceKm} km)`}
            </Text>
            <Text style={styles.locationAction}>Map</Text>
            <Ionicons name="chevron-forward" size={15} color={Colors.primaryDeep} />
          </TouchableOpacity>

          {/* Active Order Strip */}
          {activeOrder && (
            <TouchableOpacity
              style={styles.activeOrderBanner}
              onPress={() => router.push(`/order/${activeOrder.id}`)}
              activeOpacity={0.88}
            >
              <View>
                <Text style={styles.activeStatus}>
                  {activeOrder.status === "READY_TO_PICKUP" ? "Ready for Pick-Up" : "Order in Process"}
                </Text>
                <Text style={styles.activeCode}>{activeOrder.orderCode}</Text>
              </View>
              <Text style={styles.activeEstTime}>{activeOrder.estimatedReadyTime || "15 min"}</Text>
            </TouchableOpacity>
          )}

          {/* Olive-Sage Feature Banner ("What's New?" / "Discover your...") */}
          {featuredItem && !searchQuery && (
            <View style={styles.bannerWrap}>
              <View style={styles.whatsNewTag}>
                <Text style={styles.whatsNewText}>What's New?</Text>
              </View>
              <TouchableOpacity
                style={styles.featureBanner}
                onPress={() => setCustomizingItem(featuredItem)}
                activeOpacity={0.92}
              >
                <View style={styles.bannerLeft}>
                  <Text style={styles.bannerKicker}>Discover our</Text>
                  <Text style={styles.bannerHeadline} numberOfLines={1}>
                    {featuredItem.name}
                  </Text>
                  <View style={styles.tryBtn}>
                    <Text style={styles.tryBtnText}>Try it Today</Text>
                  </View>
                </View>
                <Image
                  source={getMenuImageSource(featuredItem)}
                  style={styles.bannerImg}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            </View>
          )}

          {/* Outlined Category Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabRow}
          >
            {CATEGORY_TABS.map((tab) => {
              const active = selectedTab === tab.key && !searchQuery;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.tabChip, active && styles.tabChipActive]}
                  onPress={() => {
                    setSelectedTab(tab.key);
                    setSearchQuery("");
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Section Header */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {searchQuery ? `Results for "${searchQuery}"` : activeTabLabel}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={Colors.textPrimary} />
          </View>

          {/* 2-Column Clean Product Grid */}
          <View style={[styles.grid, { gap }]}>
            {filteredItems.map((item) => {
              const soldOut = Boolean(item.isOutOfStock);
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.productCard, { width: cardWidth }, soldOut && { opacity: 0.55 }]}
                  onPress={() => !soldOut && setCustomizingItem(item)}
                  activeOpacity={0.88}
                  disabled={soldOut}
                >
                  <View style={styles.photoWrap}>
                    <Image
                      source={getMenuImageSource(item)}
                      style={styles.photo}
                      resizeMode="cover"
                    />
                    {soldOut && (
                      <View style={styles.soldOutOverlay}>
                        <Text style={styles.soldOutText}>Habis</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemPrice}>{formatRupiah(item.price)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Drink Detail & Customization Modal */}
      <CustomizeModal
        item={customizingItem}
        onClose={() => setCustomizingItem(null)}
        onConfirm={(item, notes, qty) => addItem(item, notes, qty)}
      />

      {/* Interactive Delivery / Store Map Modal */}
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

      {/* Floating Bag Bar */}
      {itemCount > 0 && (
        <TouchableOpacity
          style={styles.floatingBag}
          onPress={() => router.push("/cart")}
          activeOpacity={0.92}
        >
          <View style={styles.floatingLeft}>
            <View style={styles.floatingCount}>
              <Text style={styles.floatingCountText}>{itemCount}</Text>
            </View>
            <View>
              <Text style={styles.floatingTitle}>My Bag</Text>
              <Text style={styles.floatingSub}>{formatRupiah(subtotal)}</Text>
            </View>
          </View>
          <Ionicons name="arrow-forward" size={18} color={Colors.textWhite} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1 },
  innerWrap: {
    width: "100%",
    maxWidth: 1080,
    alignSelf: "center",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  logoCircle: {
    width: 38,
    height: 38,
    borderRadius: Radii.pill,
    backgroundColor: Colors.cream,
    borderWidth: 1,
    borderColor: Colors.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: { width: 26, height: 26 },
  topRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modeSwitch: {
    flexDirection: "row",
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modePillBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  modePillBtnActive: {
    backgroundColor: Colors.primaryDeep,
  },
  modePillText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
  modePillTextActive: {
    color: Colors.textWhite,
  },
  bagBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  bagBadge: {
    position: "absolute",
    top: -3,
    right: -3,
    backgroundColor: Colors.primaryDeep,
    minWidth: 17,
    height: 17,
    borderRadius: Radii.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  bagBadgeText: { color: Colors.textWhite, fontSize: 10, fontWeight: "700" },

  greetingTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: Colors.textPrimary,
  },
  greetingName: {
    color: Colors.primary,
  },
  greetingSub: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.cream,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    height: 44,
    borderWidth: 1,
    borderColor: Colors.borderOlive,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },

  locationStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
  },
  locationText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  locationAction: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.primary,
  },

  activeOrderBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: Colors.primaryDeep,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
  },
  activeStatus: { color: Colors.cream, fontSize: 11, fontWeight: "600" },
  activeCode: { color: Colors.textWhite, fontSize: 15, fontWeight: "700", marginTop: 1 },
  activeEstTime: { color: Colors.cream, fontSize: 14, fontWeight: "700" },

  bannerWrap: {
    marginTop: 6,
    marginBottom: 18,
    position: "relative",
  },
  whatsNewTag: {
    position: "absolute",
    top: -10,
    right: 28,
    zIndex: 2,
    backgroundColor: Colors.primaryDeep,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  whatsNewText: {
    color: Colors.textWhite,
    fontSize: 10,
    fontWeight: "700",
  },
  featureBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.sage,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    overflow: "hidden",
  },
  bannerLeft: {
    flex: 1,
    paddingRight: 12,
  },
  bannerKicker: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.textWhite,
  },
  bannerHeadline: {
    fontSize: 20,
    fontWeight: "900",
    color: Colors.primaryDeep,
    marginTop: 1,
    marginBottom: 10,
  },
  tryBtn: {
    alignSelf: "flex-start",
    backgroundColor: Colors.primaryDeep,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  tryBtnText: {
    color: Colors.textWhite,
    fontSize: 11.5,
    fontWeight: "700",
  },
  bannerImg: {
    width: 86,
    height: 86,
    borderRadius: 14,
    backgroundColor: Colors.cream,
  },

  tabRow: {
    gap: 8,
    paddingBottom: 16,
    alignItems: "center",
  },
  tabChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: "transparent",
  },
  tabChipActive: {
    borderColor: Colors.primaryDeep,
    backgroundColor: Colors.surface,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
  tabTextActive: {
    color: Colors.primaryDeep,
    fontWeight: "700",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: "800",
    color: Colors.textPrimary,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  productCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 10,
    marginBottom: 4,
  },
  photoWrap: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 10,
    backgroundColor: Colors.surfaceMuted,
    overflow: "hidden",
    marginBottom: 10,
  },
  photo: {
    width: "100%",
    height: "100%",
  },
  soldOutOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(30, 27, 24, 0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  soldOutText: { color: Colors.textWhite, fontSize: 12, fontWeight: "700" },
  itemName: {
    fontSize: 13.5,
    fontWeight: "700",
    color: Colors.textPrimary,
    lineHeight: 18,
  },
  itemPrice: {
    fontSize: 12.5,
    fontWeight: "600",
    color: Colors.textSecondary,
    marginTop: 4,
  },

  floatingBag: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 14,
    maxWidth: 520,
    alignSelf: "center",
    backgroundColor: Colors.primaryDeep,
    borderRadius: Radii.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    ...Shadows.floating,
  },
  floatingLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  floatingCount: {
    width: 28,
    height: 28,
    borderRadius: Radii.pill,
    backgroundColor: Colors.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  floatingCountText: { color: Colors.primaryDeep, fontWeight: "800", fontSize: 13 },
  floatingTitle: { color: Colors.textWhite, fontSize: 14, fontWeight: "700" },
  floatingSub: { color: Colors.cream, fontSize: 12 },
});

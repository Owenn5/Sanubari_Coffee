import React from "react";
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Slot, Tabs, usePathname, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { Images } from "@/theme/assets";
import { confirmAction } from "@/utils/confirm";

const COCOA = "#4A352C";
const COCOA_DEEP = "#3E2C24";
const CREAM = "#F3F1D6";
const INK = "#1E1B18";
const MUTED = "#7A7670";
const BORDER = "#E6E4DF";
const CANVAS = "#F7F7F5";
const ACTIVE_BG = CREAM;
const BRAND_OLIVE = COCOA_DEEP;

type AdminHref =
  | "/(admin)/dashboard"
  | "/(admin)/pos"
  | "/(admin)/orders"
  | "/(admin)/delivery"
  | "/(admin)/chat"
  | "/(admin)/menu"
  | "/(admin)/stock"
  | "/(admin)/manage"
  | "/(admin)/reports";

interface NavItem {
  href: AdminHref;
  match: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  adminOnly?: boolean;
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    href: "/(admin)/dashboard",
    match: "/dashboard",
    label: "Dashboard",
    icon: "grid-outline",
    adminOnly: true,
  },
  { href: "/(admin)/pos", match: "/pos", label: "Menu Order", icon: "restaurant-outline" },
  { href: "/(admin)/orders", match: "/orders", label: "Orders", icon: "bag-handle-outline" },
  { href: "/(admin)/delivery", match: "/delivery", label: "Delivery", icon: "bicycle-outline" },
  { href: "/(admin)/chat", match: "/chat", label: "Chat", icon: "chatbubble-ellipses-outline" },
  {
    href: "/(admin)/menu",
    match: "/menu",
    label: "Manage Menu",
    icon: "cafe-outline",
    adminOnly: true,
  },
  {
    href: "/(admin)/stock",
    match: "/stock",
    label: "Manage Stock",
    icon: "cube-outline",
    adminOnly: true,
  },
  {
    href: "/(admin)/manage",
    match: "/manage",
    label: "Staff & Customers",
    icon: "people-outline",
    adminOnly: true,
  },
  {
    href: "/(admin)/reports",
    match: "/reports",
    label: "Reports",
    icon: "bar-chart-outline",
    adminOnly: true,
  },
];

export default function AdminTabsLayout() {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const isAdmin = user?.role === "ADMIN";
  const navItems = ALL_NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const handleLogout = () => {
    confirmAction(
      "Logout",
      "Keluar dari akun Sanubari Coffee?",
      async () => {
        await logout();
        router.replace("/(auth)/staff-login");
      },
      "Logout"
    );
  };

  if (isWide) {
    return (
      <View style={styles.wideRoot}>
        {/* Alcom-Style Crisp White Minimal Sidebar */}
        <View style={styles.sidebar}>
          <View>
            <View style={styles.brandHeader}>
              <Image source={Images["logo-splash"]} style={styles.logo} resizeMode="contain" />
              <Text style={styles.brandWordmark}>Sanubari</Text>
            </View>

            <View style={styles.navList}>
              {navItems.map((item) => {
                const active = pathname.endsWith(item.match);
                return (
                  <TouchableOpacity
                    key={item.href}
                    style={[styles.navItem, active && styles.navItemActive]}
                    onPress={() => router.replace(item.href)}
                    activeOpacity={0.75}
                  >
                    <Ionicons
                      name={item.icon}
                      size={18}
                      color={active ? COCOA : MUTED}
                    />
                    <Text style={[styles.navText, active && styles.navTextActive]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={18} color={MUTED} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.mainPane}>
          <Slot />
        </View>
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COCOA,
        tabBarInactiveTintColor: MUTED,
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopColor: BORDER,
          borderTopWidth: 1,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          href: isAdmin ? "/(admin)/dashboard" : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="grid-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="pos"
        options={{
          title: "POS",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="restaurant-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: "Orders",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bag-handle-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="delivery"
        options={{
          title: "Delivery",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bicycle-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: "Chat",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubble-ellipses-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="menu"
        options={{
          title: "Menu",
          href: isAdmin ? "/(admin)/menu" : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cafe-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="stock"
        options={{
          title: "Stock",
          href: isAdmin ? "/(admin)/stock" : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cube-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="manage"
        options={{
          title: "Staff",
          href: isAdmin ? "/(admin)/manage" : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: "Reports",
          href: isAdmin ? "/(admin)/reports" : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bar-chart-outline" size={size} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wideRoot: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: CANVAS,
  },
  sidebar: {
    width: 224,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 20,
    justifyContent: "space-between",
    borderRightWidth: 1,
    borderRightColor: BORDER,
  },
  brandHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingBottom: 18,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  logo: {
    width: 28,
    height: 28,
  },
  brandWordmark: {
    fontSize: 19,
    fontWeight: "800",
    color: BRAND_OLIVE,
    letterSpacing: -0.4,
  },
  navList: { gap: 4 },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  navItemActive: {
    backgroundColor: ACTIVE_BG,
  },
  navText: { fontSize: 13.5, fontWeight: "500", color: MUTED },
  navTextActive: { color: COCOA, fontWeight: "700" },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingTop: 14,
  },
  logoutText: { fontSize: 13, fontWeight: "600", color: MUTED },
  mainPane: { flex: 1, backgroundColor: CANVAS },
});

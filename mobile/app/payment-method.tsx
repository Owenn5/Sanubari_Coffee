import React from "react";
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { useCart } from "@/context/CartContext";
import { getImageAsset } from "@/theme/assets";
import { Colors, Radii, Shadows } from "@/theme/tokens";
import { PAYMENT_METHOD_META, PaymentMethod } from "@/types";

const BANK_METHODS: PaymentMethod[] = ["VA_BNI", "VA_MANDIRI", "VA_BCA", "VA_BRIVA"];
const OTHER_METHODS: PaymentMethod[] = ["QRIS", "CASH"];

export default function PaymentMethodScreen() {
  const router = useRouter();
  const { paymentMethod, setPaymentMethod } = useCart();

  const handleSelect = (method: PaymentMethod) => {
    setPaymentMethod(method);
    router.back();
  };

  return (
    <View style={styles.root}>
      <AppHeader title="Pilih Pembayaran" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.groupTitle}>Bank</Text>
        <View style={styles.card}>
          {BANK_METHODS.map((method, idx) => (
            <OptionRow
              key={method}
              method={method}
              selected={paymentMethod === method}
              isLast={idx === BANK_METHODS.length - 1}
              onPress={() => handleSelect(method)}
            />
          ))}
        </View>

        <Text style={styles.groupTitle}>E-Wallet & Tunai</Text>
        <View style={styles.card}>
          {OTHER_METHODS.map((method, idx) => (
            <OptionRow
              key={method}
              method={method}
              selected={paymentMethod === method}
              isLast={idx === OTHER_METHODS.length - 1}
              onPress={() => handleSelect(method)}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function OptionRow({
  method,
  selected,
  isLast,
  onPress,
}: {
  method: PaymentMethod;
  selected: boolean;
  isLast: boolean;
  onPress: () => void;
}) {
  const meta = PAYMENT_METHOD_META[method];
  return (
    <TouchableOpacity
      style={[styles.row, !isLast && styles.rowBorder]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.rowLeft}>
        <Image source={getImageAsset(meta.imageKey)} style={styles.logo} resizeMode="contain" />
        <Text style={styles.label}>{meta.label}</Text>
      </View>
      <Ionicons
        name={selected ? "radio-button-on" : "radio-button-off"}
        size={22}
        color={selected ? Colors.primaryDark : Colors.textMuted}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 18 },
  groupTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.textDark,
    marginBottom: 10,
    marginTop: 6,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    paddingHorizontal: 16,
    marginBottom: 18,
    ...Shadows.card,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 15,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  logo: {
    width: 44,
    height: 28,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
});

import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { useOrders } from "@/context/OrderContext";
import { getImageAsset } from "@/theme/assets";
import { Colors, formatRupiah, Radii, Shadows } from "@/theme/tokens";

export default function PaymentCashScreen() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { getOrderById, confirmPayment, cancelOrder } = useOrders();
  const order = orderId ? getOrderById(orderId) : undefined;

  const [secondsLeft, setSecondsLeft] = useState(15 * 60 + 20);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const handleConfirm = async () => {
    if (!order) return;
    await confirmPayment(order.id);
    router.replace(`/order/${order.id}`);
  };

  const handleCancel = () => {
    Alert.alert(
      "Batalkan Pesanan",
      "Apakah Anda yakin ingin membatalkan pesanan ini?",
      [
        { text: "Tidak", style: "cancel" },
        {
          text: "Ya, Batalkan",
          style: "destructive",
          onPress: async () => {
            if (order) await cancelOrder(order.id);
            router.replace("/(tabs)");
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <AppHeader title="Pembayaran" />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.waitingRow}>
          <View>
            <Text style={styles.waitingTitle}>Waiting for payment</Text>
            <Text style={styles.waitingAmount}>
              {formatRupiah(order?.totalAmount ?? 40000)}
            </Text>
          </View>
          <Ionicons name="time" size={44} color={Colors.primaryDark} />
        </View>

        <View style={styles.expiryBar}>
          <Text style={styles.expiryText}>
            Expires in{" "}
            <Text style={styles.expiryBold}>
              {mins} minutes : {secs} seconds
            </Text>
          </Text>
        </View>

        <View style={styles.cashCard}>
          <Text style={styles.cashInstruction}>
            Mohon tunjukkan nomor order berikut saat pembayaran di kasir:
          </Text>
          <Text style={styles.orderCode}>Nomor {order?.orderCode || "#TR007"}</Text>
          <Text style={styles.cashAmount}>{formatRupiah(order?.totalAmount ?? 40000)}</Text>
        </View>

        {order && (
          <View style={styles.itemsCard}>
            <Text style={styles.cardTitle}>Ringkasan Pesanan</Text>
            {order.items.map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <Image
                  source={getImageAsset(item.menuItem?.imageKey || "menu-americano-ice")}
                  style={styles.itemImg}
                />
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemNotes}>{item.notes || "Regular ice"}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.itemQty}>x{item.quantity}</Text>
                  <Text style={styles.itemPrice}>
                    {formatRupiah(item.unitPrice * item.quantity)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <TouchableOpacity style={styles.confirmBtn} onPress={handleConfirm}>
          <Text style={styles.confirmBtnText}>Konfirmasi Bayar di Kasir</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel}>
          <Text style={styles.cancelBtnText}>Batalkan Pesanan</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 20, paddingBottom: 40 },
  waitingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  waitingTitle: { fontSize: 19, fontWeight: "700", color: Colors.textPrimary },
  waitingAmount: { fontSize: 20, fontWeight: "800", color: Colors.primaryDeep, marginTop: 2 },
  expiryBar: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    marginBottom: 20,
  },
  expiryText: { color: Colors.textWhite, fontSize: 14 },
  expiryBold: { fontWeight: "700" },
  cashCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: 22,
    alignItems: "center",
    marginBottom: 18,
    ...Shadows.card,
  },
  cashInstruction: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  orderCode: {
    fontSize: 26,
    fontWeight: "800",
    color: Colors.primaryDeep,
    marginTop: 12,
  },
  cashAmount: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.primary,
    marginTop: 6,
  },
  itemsCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 16,
    marginBottom: 22,
    ...Shadows.card,
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: Colors.textDark, marginBottom: 10 },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  itemImg: { width: 48, height: 48, borderRadius: 8 },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 14, fontWeight: "600", color: Colors.textDark },
  itemNotes: { fontSize: 12, color: Colors.textMuted },
  itemQty: { fontSize: 12, color: Colors.textMuted },
  itemPrice: { fontSize: 13, fontWeight: "700", color: Colors.primaryDeep },
  confirmBtn: {
    height: 54,
    backgroundColor: Colors.primaryDark,
    borderRadius: Radii.lg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  confirmBtnText: { color: Colors.textWhite, fontSize: 15, fontWeight: "700" },
  cancelBtn: {
    height: 50,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
    borderColor: Colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: { color: Colors.danger, fontSize: 15, fontWeight: "700" },
});

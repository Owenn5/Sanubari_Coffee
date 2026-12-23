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
import { Images } from "@/theme/assets";
import { Colors, formatRupiah, Radii, Shadows } from "@/theme/tokens";

const QRIS_STEPS = [
  "Buka aplikasi mobile banking atau e-wallet di ponsel.",
  "Pilih menu Scan QR atau QRIS.",
  "Arahkan kamera ponsel untuk memindai kode QR yang tersedia.",
  "Masukkan nominal pembayaran jika belum muncul otomatis.",
  "Periksa kembali nama merchant dan jumlah pembayaran.",
  "Tekan tombol Bayar atau Pay.",
  "Masukkan PIN atau lakukan verifikasi sesuai aplikasi.",
  "Pembayaran selesai dan bukti transaksi akan muncul di aplikasi.",
];

export default function PaymentQrisScreen() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { getOrderById, confirmPayment } = useOrders();
  const order = orderId ? getOrderById(orderId) : undefined;

  const [secondsLeft, setSecondsLeft] = useState(15 * 60 + 20);
  const [confirming, setConfirming] = useState(false);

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
    setConfirming(true);
    try {
      await confirmPayment(order.id);
      router.replace(`/order/${order.id}`);
    } finally {
      setConfirming(false);
    }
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

        <View style={styles.qrCard}>
          <Image source={Images["qris-code"]} style={styles.qrImage} resizeMode="contain" />
        </View>

        <TouchableOpacity
          style={styles.saveBtn}
          onPress={() => Alert.alert("QR Disimpan", "Kode QRIS telah disimpan ke galeri perangkat.")}
        >
          <Ionicons name="download-outline" size={20} color={Colors.textWhite} />
          <Text style={styles.saveBtnText}>Save QR</Text>
        </TouchableOpacity>

        <View style={styles.instructionsCard}>
          <Text style={styles.instructionsTitle}>Tata cara pembayaran menggunakan QR:</Text>
          {QRIS_STEPS.map((step, index) => (
            <Text key={index} style={styles.stepText}>
              {index + 1}. {step}
            </Text>
          ))}
        </View>

        <TouchableOpacity
          style={styles.confirmBtn}
          onPress={handleConfirm}
          disabled={confirming}
          activeOpacity={0.9}
        >
          <Text style={styles.confirmBtnText}>
            {confirming ? "Memverifikasi..." : "Konfirmasi"}
          </Text>
          <Ionicons name="checkmark-circle-outline" size={22} color={Colors.textWhite} />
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
  qrCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: 20,
    alignItems: "center",
    marginBottom: 16,
    ...Shadows.card,
  },
  qrImage: { width: 250, height: 250 },
  saveBtn: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    height: 48,
    paddingHorizontal: 36,
    borderRadius: Radii.lg,
    marginBottom: 22,
  },
  saveBtnText: { color: Colors.textWhite, fontSize: 15, fontWeight: "600" },
  instructionsCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 16,
    marginBottom: 22,
    ...Shadows.card,
  },
  instructionsTitle: { fontSize: 14, fontWeight: "700", color: Colors.textPrimary, marginBottom: 10 },
  stepText: { fontSize: 12.5, lineHeight: 20, color: Colors.textSecondary, marginBottom: 4 },
  confirmBtn: {
    height: 54,
    backgroundColor: Colors.primaryDark,
    borderRadius: Radii.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  confirmBtnText: { color: Colors.textWhite, fontSize: 16, fontWeight: "700" },
});

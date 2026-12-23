import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { useOrders } from "@/context/OrderContext";
import { getImageAsset } from "@/theme/assets";
import { Colors, formatRupiah, Radii, Shadows } from "@/theme/tokens";
import { PAYMENT_METHOD_META } from "@/types";

export default function PaymentVaScreen() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { getOrderById, confirmPayment } = useOrders();
  const order = orderId ? getOrderById(orderId) : undefined;

  const [secondsLeft, setSecondsLeft] = useState(15 * 60 + 20);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const payMeta = PAYMENT_METHOD_META[order?.paymentMethod ?? "VA_MANDIRI"];
  const vaCode = order?.virtualAccountCode || "888981000128984";

  const copyVa = async () => {
    await Clipboard.setStringAsync(vaCode);
    Alert.alert("Disalin", "Nomor Virtual Account berhasil disalin.");
  };

  const handleConfirm = async () => {
    setShowConfirmModal(false);
    if (!order) return;
    await confirmPayment(order.id);
    router.replace(`/order/${order.id}`);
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

        <View style={styles.vaCard}>
          <View style={styles.bankHeader}>
            <Image source={getImageAsset(payMeta.imageKey)} style={styles.bankLogo} resizeMode="contain" />
            <Text style={styles.bankName}>{payMeta.label}</Text>
          </View>

          <Text style={styles.vaLabel}>Nomor Virtual Account</Text>
          <View style={styles.vaNumberRow}>
            <Text style={styles.vaNumber}>{vaCode}</Text>
            <TouchableOpacity style={styles.copyBtn} onPress={copyVa}>
              <Ionicons name="copy-outline" size={16} color={Colors.primaryDark} />
              <Text style={styles.copyText}>Salin</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.vaHint}>
            Silahkan melakukan pembayaran sesuai nomor virtual account di atas ini, verifikasi
            akan dilakukan setelah proses pembayaran selesai.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.payBtn}
          onPress={() => setShowConfirmModal(true)}
          activeOpacity={0.9}
        >
          <Text style={styles.payBtnText}>Bayar</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Pop-up Konfirmasi Bayar (matching Figma 402:724) */}
      <Modal visible={showConfirmModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Ionicons name="shield-checkmark" size={44} color={Colors.primaryDark} />
            <Text style={styles.modalTitle}>Konfirmasi Pembayaran</Text>
            <Text style={styles.modalDesc}>
              Pastikan Anda sudah mentransfer{" "}
              <Text style={{ fontWeight: "700" }}>{formatRupiah(order?.totalAmount ?? 40000)}</Text>{" "}
              ke {payMeta.label} ({vaCode}).
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowConfirmModal(false)}
              >
                <Text style={styles.modalCancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirmBtn} onPress={handleConfirm}>
                <Text style={styles.modalConfirmText}>Sudah Bayar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 20 },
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
  vaCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 18,
    marginBottom: 24,
    ...Shadows.card,
  },
  bankHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    marginBottom: 14,
  },
  bankLogo: { width: 48, height: 28 },
  bankName: { fontSize: 15, fontWeight: "700", color: Colors.textDark },
  vaLabel: { fontSize: 12, color: Colors.textMuted, marginBottom: 6 },
  vaNumberRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.primaryTint,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
  },
  vaNumber: { fontSize: 17, fontWeight: "800", color: Colors.primaryDeep, letterSpacing: 0.6 },
  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  copyText: { fontSize: 12, fontWeight: "700", color: Colors.primaryDark },
  vaHint: { fontSize: 12.5, lineHeight: 19, color: Colors.textSecondary },
  payBtn: {
    height: 54,
    backgroundColor: Colors.primaryDark,
    borderRadius: Radii.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  payBtnText: { color: Colors.textWhite, fontSize: 16, fontWeight: "700" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: 24,
    alignItems: "center",
  },
  modalTitle: { fontSize: 18, fontWeight: "700", color: Colors.textDark, marginTop: 12 },
  modalDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 20,
  },
  modalActions: { flexDirection: "row", gap: 12, width: "100%" },
  modalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelText: { fontSize: 14, fontWeight: "600", color: Colors.textSecondary },
  modalConfirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: Colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
  },
  modalConfirmText: { fontSize: 14, fontWeight: "700", color: Colors.textWhite },
});

import React from "react";
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { useOrders } from "@/context/OrderContext";
import { getMenuImageSource, Images } from "@/theme/assets";
import { Colors, formatRupiah, Radii, Shadows } from "@/theme/tokens";
import { OrderStatus, PAYMENT_METHOD_META } from "@/types";

const STEP_GREEN = "#00B14F";
const STEP_TRACK_DONE = "#7BD8A4";

function getSteps(isDelivery: boolean): { key: OrderStatus; num: string; label: string }[] {
  return isDelivery
    ? [
        { key: "IN_PROCESS", num: "1", label: "In Process" },
        { key: "READY_TO_PICKUP", num: "2", label: "On Delivery" },
        { key: "FINISH", num: "3", label: "Delivered" },
      ]
    : [
        { key: "IN_PROCESS", num: "1", label: "In Process" },
        { key: "READY_TO_PICKUP", num: "2", label: "Ready to pick up" },
        { key: "FINISH", num: "3", label: "Finish" },
      ];
}

export default function OrderDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getOrderById, advanceOrderStatus } = useOrders();
  const order = id ? getOrderById(id) : undefined;

  if (!order) {
    return (
      <View style={styles.root}>
        <AppHeader title="Detail Pesanan" onBack={() => router.replace("/(tabs)/riwayat")} />
        <View style={styles.center}>
          <Text style={styles.emptyText}>Pesanan tidak ditemukan.</Text>
        </View>
      </View>
    );
  }

  const isDelivery = order.fulfillmentMode === "DELIVERY" || Boolean(order.delivery);
  const steps = getSteps(isDelivery);
  const currentIdx = Math.max(
    0,
    steps.findIndex((s) => s.key === order.status)
  );
  const payMeta = PAYMENT_METHOD_META[order.paymentMethod];
  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0);
  const deliveryFee = order.deliveryFee ?? order.delivery?.fee ?? 0;

  const handleNextStep = async () => {
    if (order.status === "IN_PROCESS") {
      await advanceOrderStatus(order.id, "READY_TO_PICKUP");
    } else if (order.status === "READY_TO_PICKUP") {
      await advanceOrderStatus(order.id, "FINISH");
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader title="Detail Pesanan" onBack={() => router.replace("/(tabs)")} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Fulfillment Mode Badge (Delivery vs Pick Up) */}
        <View style={styles.modeBannerWrap}>
          <View style={[styles.modePill, isDelivery && styles.modePillDelivery]}>
            <Ionicons
              name={isDelivery ? "bicycle-outline" : "cafe-outline"}
              size={14}
              color={Colors.primaryDeep}
            />
            <Text style={styles.modePillText}>
              {isDelivery ? "Delivery Order" : "Pick Up at Store"}
            </Text>
          </View>
        </View>

        {/* Green Numbered 3-Step Progress Bar (matches Figma 1 - 2 - 3) */}
        <View style={styles.stepperContainer}>
          <View style={styles.stepperCirclesRow}>
            {steps.map((step, idx) => {
              const reached = idx <= currentIdx && order.status !== "CANCELLED";
              const lineReached = idx < currentIdx && order.status !== "CANCELLED";
              return (
                <React.Fragment key={step.key}>
                  <View
                    style={[
                      styles.stepCircle,
                      reached ? styles.stepCircleActive : styles.stepCircleInactive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.stepNumber,
                        reached ? styles.stepNumberActive : styles.stepNumberInactive,
                      ]}
                    >
                      {step.num}
                    </Text>
                  </View>
                  {idx < steps.length - 1 && (
                    <View
                      style={[
                        styles.stepConnector,
                        lineReached ? styles.stepConnectorActive : styles.stepConnectorInactive,
                      ]}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </View>
          <View style={styles.stepperLabelsRow}>
            {steps.map((step, idx) => {
              const reached = idx <= currentIdx && order.status !== "CANCELLED";
              return (
                <Text
                  key={`lbl-${step.key}`}
                  style={[styles.stepLabel, reached && styles.stepLabelActive]}
                >
                  {step.label}
                </Text>
              );
            })}
          </View>
        </View>

        {/* State-Specific Hero Section */}
        {order.status === "FINISH" ? (
          <View style={styles.finishCard}>
            <View style={styles.finishIllustWrap}>
              <View style={styles.finishAura} />
              <Ionicons name="sparkles" size={18} color="#F5C542" style={styles.sparkleLeft} />
              <Ionicons name="sparkles" size={14} color="#F5C542" style={styles.sparkleRight} />
              <Image
                source={Images["finish-cup"]}
                style={styles.finishCupImg}
                resizeMode="contain"
              />
              <View style={styles.finishCheckBadge}>
                <Ionicons name="checkmark" size={20} color={STEP_GREEN} />
              </View>
            </View>

            <View style={styles.finishPill}>
              <Text style={styles.finishPillText}>
                {isDelivery ? "Pesanan Anda Telah Diantar!" : "Pesanan Anda Telah Selesai!"}
              </Text>
            </View>

            <View style={styles.thanksRow}>
              <Ionicons name="cafe-outline" size={20} color={Colors.primaryDark} />
              <Text style={styles.thanksText}>
                Terimakasih telah memesan di Sanubari.{"\n"}Sampai jumpa kembali!
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.ticketSection}>
            {order.status === "READY_TO_PICKUP" ? (
              <Text style={styles.readyHeadline}>
                {isDelivery
                  ? "Driver sedang menuju lokasi Anda"
                  : "Pesanan Anda siap diambil di kasir"}
              </Text>
            ) : (
              <View style={styles.etaBanner}>
                <Text style={styles.etaBannerText}>
                  {isDelivery ? (
                    <>
                      pesanan disiapkan • estimasi antar{" "}
                      <Text style={styles.etaBannerBold}>
                        {order.delivery?.eta || "20-30 menit"}
                      </Text>
                    </>
                  ) : (
                    <>
                      pesanan siap diambil dalam <Text style={styles.etaBannerBold}>5 menit</Text>
                    </>
                  )}
                </Text>
              </View>
            )}

            <Text style={styles.nomorOrderLabel}>Nomor Order:</Text>

            {/* Ticket-Shaped Order Number Badge */}
            <View style={styles.ticketWrap}>
              <View style={styles.ticketBox}>
                <Text style={styles.ticketCode}>{order.orderCode}</Text>
              </View>
              <View style={[styles.ticketNotch, styles.ticketNotchLeft]} />
              <View style={[styles.ticketNotch, styles.ticketNotchRight]} />
            </View>

            {order.status !== "CANCELLED" && (
              <TouchableOpacity style={styles.advanceBtn} onPress={handleNextStep}>
                <Text style={styles.advanceBtnText}>
                  {order.status === "IN_PROCESS"
                    ? isDelivery
                      ? "Tandai Sedang Diantar"
                      : "Tandai Siap Diambil"
                    : "Konfirmasi Pesanan Diterima"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Section Divider */}
        <View style={styles.sectionBand} />

        {/* Delivery Destination Card (only for Delivery orders) */}
        {isDelivery && order.delivery && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Alamat Pengiriman</Text>
              <Text style={styles.totalCount}>
                {order.delivery.distanceKm.toFixed(1)} km
              </Text>
            </View>
            <View style={styles.deliveryInfoBox}>
              <Ionicons name="location-outline" size={18} color={Colors.primaryDeep} />
              <View style={{ flex: 1 }}>
                <Text style={styles.deliveryLabel}>{order.delivery.label}</Text>
                <Text style={styles.deliveryAddr}>{order.delivery.address}</Text>
                {order.delivery.note ? (
                  <Text style={styles.deliveryNote}>Catatan: {order.delivery.note}</Text>
                ) : null}
              </View>
            </View>
          </View>
        )}

        {/* Detail Pesanan Items Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.detailHeading}>Detail Pesanan</Text>
            <Text style={styles.totalCount}>Total Pesanan: {totalQty}</Text>
          </View>

          {order.items.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemNotes}>{item.notes || "Regular ice"}</Text>
                <View style={styles.itemPriceRow}>
                  <Text style={styles.itemPrice}>{formatRupiah(item.unitPrice)}</Text>
                  <Text style={styles.itemQty}>x{item.quantity}</Text>
                </View>
              </View>
              <Image
                source={getMenuImageSource({
                  imageKey: item.menuItem?.imageKey,
                  imageUrl: item.menuItem?.imageUrl,
                  name: item.name,
                })}
                style={styles.itemImg}
              />
            </View>
          ))}
        </View>

        {/* Rincian Pembayaran */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Rincian Pembayaran</Text>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Pelanggan</Text>
            <Text style={styles.rowVal}>{order.user?.name || "Customer"}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Tipe Pesanan</Text>
            <Text style={styles.rowVal}>{isDelivery ? "Delivery" : "Pick Up"}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Metode Pembayaran</Text>
            <Text style={styles.rowVal}>{payMeta.shortLabel}</Text>
          </View>
          <View style={styles.divider} />
          {order.items.map((item) => (
            <View key={`pay-${item.id}`} style={styles.row}>
              <Text style={styles.rowLabel}>
                {item.name} x{item.quantity}
              </Text>
              <Text style={styles.rowVal}>
                {formatRupiah(item.unitPrice * item.quantity)}
              </Text>
            </View>
          ))}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Tax (10%)</Text>
            <Text style={styles.rowVal}>{formatRupiah(order.taxAmount)}</Text>
          </View>
          {isDelivery && deliveryFee > 0 && (
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Ongkos Kirim</Text>
              <Text style={styles.rowVal}>{formatRupiah(deliveryFee)}</Text>
            </View>
          )}
          <View style={styles.divider} />
          <View style={styles.row}>
            <Text style={styles.totalLabel}>Total Pembayaran</Text>
            <Text style={styles.totalVal}>{formatRupiah(order.totalAmount)}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 15, color: Colors.textSecondary },
  scroll: { paddingBottom: 40 },
  modeBannerWrap: {
    alignItems: "center",
    paddingTop: 14,
  },
  modePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.cream,
    borderWidth: 1,
    borderColor: Colors.borderOlive,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  modePillDelivery: {
    backgroundColor: Colors.cream,
  },
  modePillText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.primaryDeep,
  },
  deliveryInfoBox: {
    flexDirection: "row",
    gap: 9,
    backgroundColor: Colors.cream,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.borderOlive,
    padding: 12,
    marginTop: 4,
  },
  deliveryLabel: { fontSize: 13, fontWeight: "700", color: Colors.primaryDeep },
  deliveryAddr: { fontSize: 12.5, color: Colors.textPrimary, marginTop: 2, lineHeight: 17 },
  deliveryNote: { fontSize: 12, fontStyle: "italic", color: Colors.textSecondary, marginTop: 4 },

  // Green Numbered 3-Step Stepper
  stepperContainer: {
    paddingHorizontal: 28,
    paddingTop: 22,
    paddingBottom: 16,
  },
  stepperCirclesRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  stepCircle: {
    width: 34,
    height: 34,
    borderRadius: Radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCircleActive: {
    backgroundColor: STEP_GREEN,
  },
  stepCircleInactive: {
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: STEP_TRACK_DONE,
  },
  stepNumber: { fontSize: 15, fontWeight: "700" },
  stepNumberActive: { color: Colors.textWhite },
  stepNumberInactive: { color: Colors.textPrimary },
  stepConnector: {
    flex: 1,
    height: 4,
    marginHorizontal: -1,
  },
  stepConnectorActive: {
    backgroundColor: STEP_TRACK_DONE,
  },
  stepConnectorInactive: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: STEP_TRACK_DONE,
  },
  stepperLabelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  stepLabel: {
    width: 96,
    textAlign: "center",
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: "500",
  },
  stepLabelActive: {
    color: Colors.textPrimary,
    fontWeight: "700",
  },

  // In Process / Ready Ticket Section
  ticketSection: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    alignItems: "center",
  },
  etaBanner: {
    width: "100%",
    backgroundColor: Colors.primary,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 6,
    marginBottom: 18,
  },
  etaBannerText: {
    color: Colors.textWhite,
    fontSize: 13.5,
    textAlign: "center",
  },
  etaBannerBold: {
    fontWeight: "800",
  },
  readyHeadline: {
    alignSelf: "flex-start",
    fontSize: 17,
    fontWeight: "800",
    color: Colors.textPrimary,
    marginBottom: 16,
  },
  nomorOrderLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginBottom: 10,
  },
  ticketWrap: {
    width: "82%",
    position: "relative",
    justifyContent: "center",
  },
  ticketBox: {
    backgroundColor: Colors.cream,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.card,
  },
  ticketCode: {
    fontSize: 30,
    fontWeight: "800",
    color: Colors.primaryDark,
    letterSpacing: 1,
  },
  ticketNotch: {
    position: "absolute",
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.background,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  ticketNotchLeft: {
    left: -13,
  },
  ticketNotchRight: {
    right: -13,
  },
  advanceBtn: {
    marginTop: 18,
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Radii.pill,
  },
  advanceBtnText: {
    color: Colors.textWhite,
    fontSize: 13,
    fontWeight: "700",
  },

  // Finish Celebration Card (matches Figma 3rd frame)
  finishCard: {
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: Colors.surface,
    borderRadius: 22,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: "center",
    ...Shadows.floating,
  },
  finishIllustWrap: {
    width: 190,
    height: 155,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginBottom: 14,
  },
  finishAura: {
    position: "absolute",
    width: 145,
    height: 120,
    borderRadius: 72,
    backgroundColor: "#F5F5EE",
  },
  finishCupImg: {
    width: 130,
    height: 140,
  },
  finishCheckBadge: {
    position: "absolute",
    top: 10,
    right: 22,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: STEP_TRACK_DONE,
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.card,
  },
  sparkleLeft: {
    position: "absolute",
    top: 16,
    left: 26,
  },
  sparkleRight: {
    position: "absolute",
    bottom: 24,
    right: 18,
  },
  finishPill: {
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: Radii.pill,
    paddingHorizontal: 24,
    paddingVertical: 9,
    marginBottom: 14,
  },
  finishPillText: {
    fontSize: 14,
    fontWeight: "800",
    color: Colors.primaryDark,
  },
  thanksRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  thanksText: {
    fontSize: 12,
    lineHeight: 17,
    color: Colors.primaryDark,
    fontWeight: "600",
  },

  sectionBand: {
    height: 8,
    backgroundColor: "#F3F1EC",
    marginBottom: 14,
  },
  card: {
    marginHorizontal: 18,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 16,
    marginBottom: 14,
    ...Shadows.card,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  detailHeading: { fontSize: 17, fontWeight: "800", color: Colors.textPrimary },
  cardTitle: { fontSize: 15, fontWeight: "700", color: Colors.textDark, marginBottom: 8 },
  totalCount: { fontSize: 12.5, fontWeight: "600", color: Colors.textSecondary },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  itemImg: { width: 64, height: 64, borderRadius: 12, backgroundColor: Colors.primaryIce },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 15, fontWeight: "700", color: Colors.textPrimary },
  itemNotes: { fontSize: 12, color: Colors.textMuted, marginTop: 3 },
  itemPriceRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 },
  itemPrice: { fontSize: 13.5, fontWeight: "700", color: Colors.primaryDeep },
  itemQty: { fontSize: 13, fontWeight: "700", color: Colors.textSecondary },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  rowLabel: { fontSize: 13, color: Colors.textSecondary },
  rowVal: { fontSize: 13, fontWeight: "600", color: Colors.textPrimary },
  divider: { height: 1, backgroundColor: Colors.divider, marginVertical: 8 },
  totalLabel: { fontSize: 15, fontWeight: "700", color: Colors.textDark },
  totalVal: { fontSize: 16, fontWeight: "800", color: Colors.primaryDeep },
});

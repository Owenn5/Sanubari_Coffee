import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getMenuImageSource } from "@/theme/assets";
import { Colors, formatRupiah, Radii } from "@/theme/tokens";
import { MenuItem } from "@/types";

interface MenuCardProps {
  item: MenuItem;
  quantity: number;
  onPress?: () => void;
  onAdd: () => void;
  onRemove: () => void;
}

export function MenuCard({ item, quantity, onPress, onAdd, onRemove }: MenuCardProps) {
  const soldOut = Boolean(item.isOutOfStock);

  return (
    <TouchableOpacity
      style={[styles.card, soldOut && styles.cardSoldOut]}
      onPress={soldOut ? undefined : onPress}
      activeOpacity={0.85}
      disabled={soldOut}
    >
      <View style={styles.imageWrap}>
        <Image source={getMenuImageSource(item)} style={styles.image} />
        {soldOut && (
          <View style={styles.soldOutOverlay}>
            <Text style={styles.soldOutText}>Habis</Text>
          </View>
        )}
      </View>

      <View style={styles.content}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {item.name}
          </Text>
          {item.category !== "SNACK" && !soldOut && (
            <Text style={styles.customHint}>Kustom</Text>
          )}
        </View>
        <Text style={styles.description} numberOfLines={2}>
          {item.description}
        </Text>

        <View style={styles.footer}>
          <Text style={styles.price}>{formatRupiah(item.price)}</Text>
          {soldOut ? (
            <Text style={styles.soldOutLabel}>Stok habis</Text>
          ) : quantity > 0 ? (
            <View style={styles.stepper}>
              <TouchableOpacity style={styles.stepBtn} onPress={onRemove}>
                <Ionicons name="remove" size={15} color={Colors.primaryDeep} />
              </TouchableOpacity>
              <Text style={styles.qty}>{quantity}</Text>
              <TouchableOpacity style={styles.stepBtnFilled} onPress={onAdd}>
                <Ionicons name="add" size={15} color={Colors.textWhite} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.addBtn} onPress={onPress ?? onAdd}>
              <Ionicons name="add" size={18} color={Colors.textWhite} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 12,
    marginBottom: 10,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardSoldOut: {
    opacity: 0.55,
  },
  imageWrap: {
    borderRadius: 10,
    overflow: "hidden",
  },
  image: {
    width: 82,
    height: 82,
    borderRadius: 10,
    backgroundColor: Colors.surfaceMuted,
  },
  soldOutOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  soldOutText: {
    color: Colors.textWhite,
    fontSize: 11.5,
    fontWeight: "700",
  },
  content: {
    flex: 1,
    justifyContent: "space-between",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  name: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: Colors.textDark,
  },
  customHint: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
  description: {
    fontSize: 12.5,
    color: Colors.textSecondary,
    lineHeight: 17,
    marginTop: 2,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  price: {
    fontSize: 14.5,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  soldOutLabel: {
    color: Colors.danger,
    fontSize: 12,
    fontWeight: "600",
  },
  addBtn: {
    width: 32,
    height: 32,
    borderRadius: Radii.pill,
    backgroundColor: Colors.primaryDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepBtn: {
    width: 26,
    height: 26,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.primaryDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBtnFilled: {
    width: 26,
    height: 26,
    borderRadius: Radii.pill,
    backgroundColor: Colors.primaryDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  qty: {
    fontSize: 13.5,
    fontWeight: "700",
    color: Colors.textDark,
    minWidth: 16,
    textAlign: "center",
  },
});

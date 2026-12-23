import React, { useEffect, useState } from "react";
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getMenuImageSource } from "@/theme/assets";
import { Colors, formatRupiah, Radii } from "@/theme/tokens";
import { MenuItem } from "@/types";

interface CustomizeModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onConfirm: (item: MenuItem, notes: string, quantity: number) => void;
}

const ICE_LEVELS = ["Regular Ice", "Less Ice", "No Ice"] as const;
const MILKS = ["Fresh Milk", "Oat Milk"] as const;

export function CustomizeModal({ item, onClose, onConfirm }: CustomizeModalProps) {
  const [temp, setTemp] = useState<"Iced" | "Hot">("Iced");
  const [ice, setIce] = useState<(typeof ICE_LEVELS)[number]>("Regular Ice");
  const [milk, setMilk] = useState<(typeof MILKS)[number]>("Fresh Milk");
  const [customNote, setCustomNote] = useState("");
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setTemp("Iced");
    setIce("Regular Ice");
    setMilk("Fresh Milk");
    setCustomNote("");
    setQty(1);
  }, [item]);

  if (!item) return null;

  const isDrink = item.category !== "SNACK";
  const categoryTag =
    item.category === "COFFE"
      ? "Coffee"
      : item.category === "NON_COFFE"
        ? "Non-Coffee"
        : "Snacks";

  const handleAdd = () => {
    const parts = isDrink
      ? [temp, temp === "Iced" ? ice : null, milk, customNote.trim() || null]
      : [customNote.trim() || "Freshly made"];
    const notes = parts.filter(Boolean).join(" • ");
    onConfirm(item, notes, qty);
    onClose();
  };

  return (
    <Modal visible={Boolean(item)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* Top Back Button */}
          <TouchableOpacity style={styles.backBtn} onPress={onClose}>
            <Ionicons name="chevron-back" size={24} color={Colors.textPrimary} />
          </TouchableOpacity>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {/* Hero Drink Image */}
            <View style={styles.heroWrap}>
              <Image
                source={getMenuImageSource(item)}
                style={styles.heroImg}
                resizeMode="cover"
              />
            </View>

            {/* Tag Pills + Price Row */}
            <View style={styles.tagPriceRow}>
              <View style={styles.tagRow}>
                {item.isRecommended && (
                  <View style={styles.newPill}>
                    <Text style={styles.newPillText}>New</Text>
                  </View>
                )}
                <View style={styles.catPill}>
                  <Text style={styles.catPillText}>{categoryTag}</Text>
                </View>
              </View>
              <Text style={styles.price}>{formatRupiah(item.price)}</Text>
            </View>

            {/* Name + Description + Inline Stepper */}
            <View style={styles.titleRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.desc} numberOfLines={2}>
                  {item.description}
                </Text>
              </View>

              <View style={styles.stepper}>
                <TouchableOpacity
                  style={styles.stepCircle}
                  onPress={() => setQty((q) => Math.max(1, q - 1))}
                >
                  <Ionicons name="remove" size={14} color={Colors.primaryDeep} />
                </TouchableOpacity>
                <Text style={styles.qtyText}>{qty}</Text>
                <TouchableOpacity
                  style={styles.stepCircle}
                  onPress={() => setQty((q) => q + 1)}
                >
                  <Ionicons name="add" size={14} color={Colors.primaryDeep} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Pick Your Style: 2 Side-by-Side Icon Cards (Ice / Hot) */}
            {isDrink && (
              <>
                <Text style={styles.groupLabel}>Pick your style</Text>
                <View style={styles.styleRow}>
                  <TouchableOpacity
                    style={[styles.styleCard, temp === "Iced" && styles.styleCardActive]}
                    onPress={() => setTemp("Iced")}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="snow-outline"
                      size={28}
                      color={temp === "Iced" ? Colors.primaryDeep : Colors.textMuted}
                    />
                    <Text
                      style={[styles.styleCardText, temp === "Iced" && styles.styleCardTextActive]}
                    >
                      Ice
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.styleCard, temp === "Hot" && styles.styleCardActive]}
                    onPress={() => setTemp("Hot")}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="cafe-outline"
                      size={28}
                      color={temp === "Hot" ? Colors.primaryDeep : Colors.textMuted}
                    />
                    <Text
                      style={[styles.styleCardText, temp === "Hot" && styles.styleCardTextActive]}
                    >
                      Hot
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Ice Level (3-column cards matching "Choose your size") */}
                {temp === "Iced" && (
                  <>
                    <Text style={styles.groupLabel}>Choose ice level</Text>
                    <View style={styles.choiceRow}>
                      {ICE_LEVELS.map((opt) => {
                        const active = ice === opt;
                        return (
                          <TouchableOpacity
                            key={opt}
                            style={[styles.choiceBox, active && styles.choiceBoxActive]}
                            onPress={() => setIce(opt)}
                          >
                            <Text
                              style={[styles.choiceText, active && styles.choiceTextActive]}
                            >
                              {opt.replace(" Ice", "")}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </>
                )}

                {/* Milk Choice (2-column cards) */}
                <Text style={styles.groupLabel}>Choose your milk</Text>
                <View style={styles.choiceRow}>
                  {MILKS.map((opt) => {
                    const active = milk === opt;
                    return (
                      <TouchableOpacity
                        key={opt}
                        style={[styles.choiceBox, active && styles.choiceBoxActive]}
                        onPress={() => setMilk(opt)}
                      >
                        <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {/* Dashed Cream Note Box */}
            <View style={styles.noteHeader}>
              <Text style={styles.groupLabel}>Note</Text>
              <Text style={styles.noteHint}>Add a note for your drink (optional)</Text>
            </View>
            <TextInput
              style={styles.noteInput}
              value={customNote}
              onChangeText={setCustomNote}
              placeholder="e.g. extra espresso shot, less foam..."
              placeholderTextColor={Colors.borderOlive}
            />
          </ScrollView>

          {/* Bottom Bar: Outlined Bag Box + Solid Cocoa "Add to My Bag" */}
          <View style={styles.bottomBar}>
            <View style={styles.bagOutlineBox}>
              <Ionicons name="bag-handle-outline" size={20} color={Colors.primaryDeep} />
            </View>
            <TouchableOpacity style={styles.addBtn} onPress={handleAdd} activeOpacity={0.9}>
              <Text style={styles.addBtnText}>
                Add to My Bag • {formatRupiah(item.price * qty)}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(30, 27, 24, 0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    maxHeight: "92%",
    maxWidth: 540,
    width: "100%",
    alignSelf: "center",
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  scrollBody: {
    paddingBottom: 14,
  },
  heroWrap: {
    width: "100%",
    height: 196,
    borderRadius: 18,
    backgroundColor: Colors.surfaceMuted,
    overflow: "hidden",
    marginBottom: 14,
  },
  heroImg: {
    width: "100%",
    height: "100%",
  },
  tagPriceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  tagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  newPill: {
    backgroundColor: Colors.primaryDeep,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  newPillText: {
    color: Colors.textWhite,
    fontSize: 10.5,
    fontWeight: "700",
  },
  catPill: {
    backgroundColor: Colors.cream,
    borderWidth: 1,
    borderColor: Colors.borderOlive,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  catPillText: {
    color: Colors.primaryDeep,
    fontSize: 10.5,
    fontWeight: "600",
  },
  price: {
    fontSize: 16,
    fontWeight: "800",
    color: Colors.textPrimary,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  name: {
    fontSize: 19,
    fontWeight: "800",
    color: Colors.textPrimary,
  },
  desc: {
    fontSize: 12.5,
    color: Colors.textSecondary,
    marginTop: 3,
    lineHeight: 17,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stepCircle: {
    width: 26,
    height: 26,
    borderRadius: Radii.pill,
    borderWidth: 1.2,
    borderColor: Colors.primaryDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: Colors.textPrimary,
    minWidth: 16,
    textAlign: "center",
  },

  groupLabel: {
    fontSize: 13.5,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginBottom: 10,
  },
  styleRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  styleCard: {
    flex: 1,
    height: 92,
    borderRadius: 14,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  styleCardActive: {
    backgroundColor: Colors.surface,
    borderColor: Colors.primaryDeep,
  },
  styleCardText: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.textMuted,
  },
  styleCardTextActive: {
    color: Colors.primaryDeep,
    fontWeight: "700",
  },

  choiceRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  choiceBox: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  choiceBoxActive: {
    backgroundColor: Colors.surface,
    borderColor: Colors.primaryDeep,
  },
  choiceText: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.textMuted,
  },
  choiceTextActive: {
    color: Colors.primaryDeep,
    fontWeight: "700",
  },

  noteHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  noteHint: {
    fontSize: 11.5,
    color: Colors.textMuted,
  },
  noteInput: {
    height: 46,
    backgroundColor: Colors.cream,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: Colors.borderOlive,
    paddingHorizontal: 14,
    fontSize: 13,
    color: Colors.textPrimary,
  },

  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  bagOutlineBox: {
    width: 52,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.4,
    borderColor: Colors.primaryDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtn: {
    flex: 1,
    height: 48,
    backgroundColor: Colors.primaryDeep,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnText: {
    color: Colors.textWhite,
    fontSize: 14,
    fontWeight: "700",
  },
});

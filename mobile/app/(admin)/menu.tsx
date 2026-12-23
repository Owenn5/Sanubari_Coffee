import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Platform,
  RefreshControl,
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
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/services/api";
import { getMenuImageSource } from "@/theme/assets";
import { Colors, formatRupiah, Radii, Shadows } from "@/theme/tokens";
import { MenuCategory, MenuItem } from "@/types";
import { confirmAction } from "@/utils/confirm";

function formatCategoryLabel(category: MenuItem["category"]): "Coffee" | "Non-Coffee" | "Snacks" {
  if (category === "NON_COFFE") return "Non-Coffee";
  if (category === "SNACK") return "Snacks";
  return "Coffee";
}

export default function AdminMenuScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const router = useRouter();
  const { user } = useAuth();
  const [categoryFilter, setCategoryFilter] = useState<MenuCategory | "ALL">("ALL");
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemType, setItemType] = useState<"Coffee" | "Non-Coffee" | "Snacks">("Coffee");
  const [coverBase64, setCoverBase64] = useState<string | undefined>(undefined);
  const [coverName, setCoverName] = useState<string>("");
  const [saveError, setSaveError] = useState<string>("");

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const menuRes = await api.getMenu();
      setMenu(menuRes.items);
    } catch {
      // ignore offline
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (user && user.role !== "ADMIN") {
      router.replace("/(admin)/pos");
      return;
    }
    load();
  }, [load, user, router]);

  const filteredMenu = useMemo(() => {
    if (categoryFilter === "ALL") return menu;
    return menu.filter((m) => m.category === categoryFilter);
  }, [menu, categoryFilter]);

  const openAdd = () => {
    setEditingItem(null);
    setItemName("");
    setItemPrice("");
    setItemType("Coffee");
    setCoverBase64(undefined);
    setCoverName("");
    setSaveError("");
    setModalVisible(true);
  };

  const openEdit = (item: MenuItem) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemPrice(String(item.price));
    setItemType(formatCategoryLabel(item.category));
    setCoverBase64(undefined);
    setCoverName("");
    setSaveError("");
    setModalVisible(true);
  };

  const handlePickJpgCover = () => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/jpeg,image/jpg,image/png";
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return;
        if (file.size > 8 * 1024 * 1024) {
          Alert.alert("File Terlalu Besar", "Pilih file JPG di bawah 8 MB.");
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            setCoverBase64(reader.result);
            setCoverName(file.name);
          }
        };
        reader.readAsDataURL(file);
      };
      input.click();
      return;
    }

    Alert.alert(
      "Upload JPG Cover",
      "Untuk upload foto JPG dari galeri, buka Admin Dashboard di browser Mac/iPad (http://localhost:8082) atau jalankan 'npx expo install expo-image-picker' di folder mobile."
    );
  };

  const handleSave = async () => {
    setSaveError("");
    const priceNum = Number(itemPrice.replace(/[^0-9]/g, ""));
    if (!itemName.trim() || !priceNum || priceNum <= 0) {
      const msg = "Masukkan nama menu dan harga yang valid (contoh: 30000).";
      setSaveError(msg);
      Alert.alert("Data Belum Lengkap", msg);
      return;
    }
    try {
      if (editingItem) {
        await api.updateMenuItem(editingItem.id, {
          name: itemName.trim(),
          price: priceNum,
          productType: itemType,
          imageBase64: coverBase64,
        });
      } else {
        await api.createMenuItem({
          name: itemName.trim(),
          price: priceNum,
          productType: itemType,
          imageBase64: coverBase64,
        });
      }
      setModalVisible(false);
      load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan.";
      setSaveError(msg);
      Alert.alert("Gagal Menyimpan", msg);
    }
  };

  const handleDelete = (item: MenuItem) => {
    confirmAction(
      "Hapus Menu",
      `Yakin ingin menghapus "${item.name}" dari tabel Product?`,
      async () => {
        try {
          await api.deleteMenuItem(item.id);
          load();
        } catch (err) {
          Alert.alert("Tidak Dapat Dihapus", err instanceof Error ? err.message : "Gagal.");
        }
      },
      "Hapus"
    );
  };

  return (
    <View style={styles.root}>
      {!isWide && <AppHeader title="Manage Menu" showBack={false} />}

      <ScrollView
        contentContainerStyle={[styles.scroll, isWide && styles.scrollWide]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Toolbar (inline on Landscape, stacked on Phone) */}
        <View style={isWide ? styles.toolbarWide : undefined}>
          {isWide && <Text style={styles.wideTitle}>Manage Menu ({menu.length})</Text>}
          <View style={styles.catFilterRow}>
            {(
              [
                { key: "ALL", label: "All" },
                { key: "COFFE", label: "Coffee" },
                { key: "NON_COFFE", label: "Non-Coffee" },
                { key: "SNACK", label: "Snacks" },
              ] as const
            ).map((c) => {
              const active = categoryFilter === c.key;
              return (
                <TouchableOpacity
                  key={c.key}
                  style={[styles.catPill, active && styles.catPillActive]}
                  onPress={() => setCategoryFilter(c.key)}
                >
                  <Text style={[styles.catPillText, active && styles.catPillTextActive]}>
                    {c.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {isWide && (
            <TouchableOpacity style={styles.addBtnWide} onPress={openAdd} activeOpacity={0.9}>
              <Ionicons name="add-circle-outline" size={18} color={Colors.textWhite} />
              <Text style={styles.addBtnText}>Add New Item</Text>
            </TouchableOpacity>
          )}
        </View>

        {!isWide && (
          <TouchableOpacity style={styles.addBtn} onPress={openAdd} activeOpacity={0.9}>
            <Ionicons name="add-circle-outline" size={20} color={Colors.textWhite} />
            <Text style={styles.addBtnText}>Add New Item</Text>
          </TouchableOpacity>
        )}

        <View style={isWide ? styles.grid : undefined}>
          {filteredMenu.map((item) => (
            <View key={item.id} style={[styles.card, isWide && styles.cardWide]}>
              <Image source={getMenuImageSource(item)} style={styles.img} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.meta}>
                  {item.id} • {formatCategoryLabel(item.category)}
                </Text>
                <Text style={styles.price}>{formatRupiah(item.price)}</Text>
              </View>
              <View style={styles.iconActions}>
                <TouchableOpacity style={styles.editBtn} onPress={() => openEdit(item)}>
                  <Ionicons name="create-outline" size={18} color={Colors.primaryDeep} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item)}>
                  <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Add / Edit Item Modal (centered dialog on Landscape, bottom sheet on Phone) */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={[styles.backdrop, isWide && styles.backdropCenter]}>
          <View style={[styles.sheet, isWide && styles.sheetDialog]}>
            <Text style={styles.modalTitle}>
              {editingItem ? `Edit Item (${editingItem.id})` : "Add New Item"}
            </Text>

            {/* Upload JPG Cover Box (matches Figma 292:2310 UPLOAD PHOTO) */}
            <Text style={styles.fieldLabel}>COVER PHOTO (.JPG)</Text>
            <TouchableOpacity
              style={styles.uploadBox}
              onPress={handlePickJpgCover}
              activeOpacity={0.85}
            >
              {coverBase64 ? (
                <Image source={{ uri: coverBase64 }} style={styles.uploadPreview} />
              ) : editingItem ? (
                <Image source={getMenuImageSource(editingItem)} style={styles.uploadPreview} />
              ) : (
                <View style={styles.uploadIconCircle}>
                  <Ionicons name="cloud-upload-outline" size={24} color={Colors.primaryDark} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.uploadTitle}>
                  {coverName || (coverBase64 ? "JPG terpilih" : "Upload Photo (.JPG)")}
                </Text>
                <Text style={styles.uploadSub}>
                  Ketuk untuk memilih gambar cover menu (JPG / PNG, maks 8 MB)
                </Text>
              </View>
            </TouchableOpacity>

            <Text style={styles.fieldLabel}>ITEM NAME</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: Caramel Macchiato"
              placeholderTextColor={Colors.textMuted}
              value={itemName}
              onChangeText={setItemName}
            />

            <Text style={styles.fieldLabel}>CATEGORY / PRODUCT TYPE</Text>
            <View style={styles.typeRow}>
              {(["Coffee", "Non-Coffee", "Snacks"] as const).map((type) => {
                const active = itemType === type;
                return (
                  <TouchableOpacity
                    key={type}
                    style={[styles.typeChip, active && styles.typeChipActive]}
                    onPress={() => setItemType(type)}
                  >
                    <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>
                      {type}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>PRICE (RP)</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: 28000"
              placeholderTextColor={Colors.textMuted}
              keyboardType="numeric"
              value={itemPrice}
              onChangeText={setItemPrice}
            />

            {saveError ? (
              <Text style={{ color: Colors.danger, fontSize: 12.5, fontWeight: "600", marginBottom: 10 }}>
                {saveError}
              </Text>
            ) : null}

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={handleSave}>
                <Text style={styles.confirmText}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.adminBackground },
  scroll: { padding: 18, paddingBottom: 32 },
  scrollWide: { padding: 28, maxWidth: 1320, width: "100%", alignSelf: "center" },
  toolbarWide: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 20,
  },
  wideTitle: { fontSize: 24, fontWeight: "800", color: Colors.textDark },
  catFilterRow: {
    flexDirection: "row",
    backgroundColor: "#EFECE6",
    borderRadius: 10,
    padding: 3,
    gap: 2,
    marginBottom: 12,
  },
  catPill: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 8 },
  catPillActive: { backgroundColor: Colors.cream },
  catPillText: { fontSize: 12.5, fontWeight: "600", color: Colors.textSecondary },
  catPillTextActive: { color: Colors.primary, fontWeight: "700" },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    height: 48,
    borderRadius: Radii.md,
    marginBottom: 14,
  },
  addBtnWide: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    height: 44,
    borderRadius: 14,
  },
  addBtnText: { color: Colors.textWhite, fontSize: 14, fontWeight: "700" },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 12,
    marginBottom: 10,
    ...Shadows.card,
  },
  cardWide: {
    width: "48.8%",
    marginBottom: 0,
  },
  img: { width: 58, height: 58, borderRadius: 10, backgroundColor: Colors.primaryIce },
  name: { fontSize: 14.5, fontWeight: "700", color: Colors.textDark },
  meta: { fontSize: 11.5, color: Colors.textMuted, marginTop: 2 },
  price: { fontSize: 14, fontWeight: "800", color: Colors.primaryDeep, marginTop: 4 },
  iconActions: { flexDirection: "row", gap: 8 },
  editBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
  },
  stockCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 15,
    marginBottom: 12,
    ...Shadows.card,
  },
  stockTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  lowBadge: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  lowText: { color: Colors.danger, fontSize: 11, fontWeight: "700" },
  stockFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  stockQty: { fontSize: 15, fontWeight: "800", color: Colors.primaryDeep },
  restockBtn: {
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  restockText: { color: Colors.textWhite, fontSize: 12, fontWeight: "700" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  backdropCenter: {
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    paddingBottom: 32,
  },
  sheetDialog: {
    width: "100%",
    maxWidth: 460,
    borderRadius: 22,
    paddingBottom: 24,
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: Colors.textDark, marginBottom: 16 },
  uploadBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FAF8EC",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: Colors.primary,
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  uploadPreview: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: Colors.primaryIce,
  },
  uploadIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: Colors.primaryIce,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadTitle: { fontSize: 13.5, fontWeight: "700", color: Colors.primaryDeep },
  uploadSub: { fontSize: 11.5, color: Colors.textMuted, marginTop: 2 },
  fieldLabel: { fontSize: 11.5, fontWeight: "700", color: Colors.textSecondary, marginBottom: 6 },
  typeRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  typeChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primaryTint,
    backgroundColor: Colors.adminBackground,
    alignItems: "center",
  },
  typeChipActive: { backgroundColor: Colors.primaryDark, borderColor: Colors.primaryDark },
  typeChipText: { fontSize: 12.5, fontWeight: "700", color: Colors.textDark },
  typeChipTextActive: { color: Colors.textWhite },
  input: {
    height: 50,
    backgroundColor: Colors.adminBackground,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 14,
  },
  modalBtns: { flexDirection: "row", gap: 12, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { fontSize: 14, fontWeight: "700", color: Colors.textSecondary },
  confirmBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmText: { fontSize: 14, fontWeight: "700", color: Colors.textWhite },
});

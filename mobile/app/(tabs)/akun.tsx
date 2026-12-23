import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { useRouter } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { PhoneInput } from "@/components/PhoneInput";
import { useAuth } from "@/context/AuthContext";
import { Images } from "@/theme/assets";
import { Colors, Radii, Shadows } from "@/theme/tokens";
import { confirmAction } from "@/utils/confirm";

export default function AkunScreen() {
  const router = useRouter();
  const { user, logout, refreshUser, updateProfile } = useAuth();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const openSettings = () => {
    setEditName(user?.name || "");
    setEditPhone(user?.phone || "");
    setEditEmail(user?.email || "");
    setNewPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setSettingsOpen(true);
  };

  const handleSaveSettings = async () => {
    const trimmedPass = newPassword.trim();
    if (trimmedPass.length > 0) {
      if (trimmedPass.length < 4) {
        Alert.alert("Password Terlalu Pendek", "Password baru minimal 4 karakter.");
        return;
      }
      if (trimmedPass !== confirmPassword.trim()) {
        Alert.alert("Password Tidak Cocok", "Konfirmasi password baru harus sama.");
        return;
      }
    }

    setSaving(true);
    try {
      await updateProfile({
        name: editName.trim() || undefined,
        phone: editPhone.trim() || undefined,
        email: editEmail.trim() || undefined,
        ...(trimmedPass ? { password: trimmedPass } : {}),
      });
      setSettingsOpen(false);
      Alert.alert(
        "Tersimpan",
        trimmedPass
          ? "Profil & password berhasil diperbarui."
          : "Profil berhasil diperbarui."
      );
    } catch (err) {
      Alert.alert("Gagal Menyimpan", err instanceof Error ? err.message : "Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    confirmAction(
      "Keluar",
      "Yakin ingin keluar dari akun Anda?",
      async () => {
        await logout();
        router.replace("/(auth)/login");
      },
      "Keluar"
    );
  };

  return (
    <View style={styles.root}>
      <AppHeader title="Profile" showBack={false} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Profile Header Card */}
        <View style={styles.profileCard}>
          <Image source={Images["avatar-default"]} style={styles.avatar} />
          <View style={styles.profileInfo}>
            <Text style={styles.name}>{user?.name || "Nurul Aisha"}</Text>
            <Text style={styles.phone}>{user?.phone || "081313445577"}</Text>
            <Text style={styles.email}>{user?.email || "nurul.aisha@gmail.com"}</Text>
          </View>
        </View>

        {/* Account Menu Items */}
        <View style={styles.menuCard}>
          <AccountRow
            icon="card-outline"
            label="Pembayaran"
            onPress={() => router.push("/payment-method")}
          />
          <AccountRow
            icon="help-circle-outline"
            label="Pusat Bantuan"
            onPress={() =>
              Alert.alert("Pusat Bantuan", "Hubungi Sanubari Customer Service di 0813-5555-7841.")
            }
          />
          <AccountRow
            icon="settings-outline"
            label="Pengaturan"
            onPress={openSettings}
          />
          <AccountRow
            icon="share-social-outline"
            label="Media Sosial"
            onPress={() => Alert.alert("Media Sosial", "Instagram: @sanubaricoffee")}
          />
          <AccountRow
            icon="log-out-outline"
            label="Keluar"
            danger
            isLast
            onPress={handleLogout}
          />
        </View>

        {/* Customer Service Card */}
        <View style={styles.csCard}>
          <Text style={styles.csTitle}>Butuh Bantuan?</Text>
          <Text style={styles.csSub}>Sanubari Customer Service</Text>
          <View style={styles.csPhoneRow}>
            <Ionicons name="call" size={16} color={Colors.textWhite} />
            <Text style={styles.csPhone}>0813-5555-7841</Text>
          </View>
        </View>

        <Text style={styles.version}>Version 1.0.0</Text>
      </ScrollView>

      {/* Settings / Address Modal */}
      <Modal
        visible={settingsOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSettingsOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Pengaturan Akun</Text>

            <Text style={styles.fieldLabel}>Nama</Text>
            <TextInput
              style={styles.input}
              value={editName}
              onChangeText={setEditName}
              placeholder="Nama lengkap"
              placeholderTextColor={Colors.textMuted}
            />

            <Text style={styles.fieldLabel}>Nomor HP</Text>
            <PhoneInput value={editPhone} onChangeText={setEditPhone} variant="settings" />

            <Text style={styles.fieldLabel}>Email</Text>
            <TextInput
              style={styles.input}
              value={editEmail}
              onChangeText={setEditEmail}
              placeholder="contoh@gmail.com"
              placeholderTextColor={Colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={styles.fieldLabel}>Password Baru (Opsional)</Text>
            <View style={styles.passwordRow}>
              <TextInput
                style={styles.passwordInput}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Kosongkan jika tidak ingin mengubah"
                placeholderTextColor={Colors.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={20}
                  color={Colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            {newPassword.length > 0 && (
              <>
                <Text style={styles.fieldLabel}>Konfirmasi Password Baru</Text>
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Ulangi password baru"
                  placeholderTextColor={Colors.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
              </>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setSettingsOpen(false)}
              >
                <Text style={styles.cancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveSettings}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={Colors.textWhite} />
                ) : (
                  <Text style={styles.saveText}>Simpan</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function AccountRow({
  icon,
  label,
  badge,
  danger,
  isLast,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  badge?: string;
  danger?: boolean;
  isLast?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.menuRow, !isLast && styles.menuRowBorder]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={styles.menuLeft}>
        <Ionicons
          name={icon}
          size={20}
          color={danger ? Colors.danger : Colors.primaryDark}
        />
        <Text style={[styles.menuLabel, danger && { color: Colors.danger }]}>{label}</Text>
      </View>
      <View style={styles.menuRight}>
        {badge && (
          <View style={styles.rowBadge}>
            <Text style={styles.rowBadgeText}>{badge}</Text>
          </View>
        )}
        <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 18, paddingBottom: 36 },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: Colors.primaryAlt,
    borderRadius: Radii.lg,
    padding: 18,
    marginBottom: 14,
    ...Shadows.card,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: Radii.pill,
    borderWidth: 2,
    borderColor: Colors.textWhite,
  },
  profileInfo: { flex: 1 },
  name: { fontSize: 18, fontWeight: "700", color: Colors.textWhite },
  phone: { fontSize: 13, color: Colors.primaryIce, marginTop: 2 },
  email: { fontSize: 12, color: Colors.textWhiteMuted, marginTop: 2 },
  addressLine: { fontSize: 11.5, color: Colors.primaryIce, marginTop: 4 },
  loyaltyCard: {
    borderRadius: Radii.lg,
    padding: 16,
    marginBottom: 16,
    ...Shadows.card,
  },
  loyaltyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  loyaltyTitle: { fontSize: 16, fontWeight: "800", color: Colors.textWhite },
  loyaltySub: { fontSize: 11.5, color: Colors.primaryIce, marginTop: 2 },
  voucherBadge: {
    backgroundColor: Colors.goldSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  voucherText: { fontSize: 11, fontWeight: "800", color: Colors.primaryDeep },
  stampGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
    marginBottom: 10,
  },
  stampDot: {
    width: "17.5%",
    aspectRatio: 1,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  stampDotFilled: {
    backgroundColor: Colors.goldSoft,
    borderColor: Colors.goldSoft,
  },
  stampFooter: { fontSize: 12, color: Colors.primaryTint, fontWeight: "600" },
  menuCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    paddingHorizontal: 16,
    marginBottom: 16,
    ...Shadows.card,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 15,
  },
  menuRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.divider },
  menuLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  menuRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  menuLabel: { fontSize: 14, fontWeight: "600", color: Colors.textPrimary },
  rowBadge: {
    backgroundColor: Colors.primaryIce,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  rowBadgeText: { fontSize: 11, fontWeight: "700", color: Colors.primaryDeep },
  csCard: {
    backgroundColor: Colors.primaryDark,
    borderRadius: Radii.md,
    padding: 18,
    alignItems: "center",
    marginBottom: 16,
  },
  csTitle: { fontSize: 15, fontWeight: "700", color: Colors.textWhite },
  csSub: { fontSize: 12, color: Colors.primaryTint, marginTop: 4 },
  csPhoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  csPhone: { fontSize: 13, fontWeight: "700", color: Colors.textWhite },
  version: { textAlign: "center", fontSize: 12, color: Colors.textMuted },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    paddingBottom: 32,
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: Colors.textDark, marginBottom: 14 },
  fieldLabel: { fontSize: 12, fontWeight: "700", color: Colors.textSecondary, marginBottom: 6 },
  input: {
    height: 48,
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    paddingLeft: 14,
    paddingRight: 8,
    marginBottom: 12,
  },
  passwordInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  eyeBtn: {
    padding: 8,
  },
  modalActions: { flexDirection: "row", gap: 12, marginTop: 6 },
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
  saveBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: { fontSize: 14, fontWeight: "700", color: Colors.textWhite },
});

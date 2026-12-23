import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Modal,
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
import { AppHeader } from "@/components/AppHeader";
import { PhoneInput } from "@/components/PhoneInput";
import { api } from "@/services/api";
import { Colors, formatRupiah, Radii, Shadows } from "@/theme/tokens";
import { AdminCustomerRow, StaffEmployee } from "@/types";
import { confirmAction } from "@/utils/confirm";

const ROLES = ["Manager", "Barista", "Chef", "Kasir"] as const;

export default function AdminManageScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const [tab, setTab] = useState<"EMPLOYEES" | "CUSTOMERS">("EMPLOYEES");
  const [employees, setEmployees] = useState<StaffEmployee[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  // Employee modal state
  const [empModal, setEmpModal] = useState(false);
  const [editingEmp, setEditingEmp] = useState<StaffEmployee | null>(null);
  const [empName, setEmpName] = useState("");
  const [empGender, setEmpGender] = useState<"Male" | "Female">("Male");
  const [empRole, setEmpRole] = useState("Barista");
  const [empEmail, setEmpEmail] = useState("");
  const [empPhone, setEmpPhone] = useState("+62");

  // Customer modal state
  const [custModal, setCustModal] = useState(false);
  const [editingCust, setEditingCust] = useState<AdminCustomerRow | null>(null);
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("+62");
  const [custEmail, setCustEmail] = useState("");

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [empRes, custRes] = await Promise.all([
        api.getStaffEmployees(),
        api.getStaffCustomers(),
      ]);
      setEmployees(empRes.employees);
      setCustomers(custRes.customers);
    } catch {
      // keep state if offline
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.id.toLowerCase().includes(q)
    );
  }, [customers, search]);

  // Employee actions
  const openAddEmployee = () => {
    setEditingEmp(null);
    setEmpName("");
    setEmpGender("Male");
    setEmpRole("Barista");
    setEmpEmail("");
    setEmpPhone("+62");
    setEmpModal(true);
  };

  const openEditEmployee = (emp: StaffEmployee) => {
    setEditingEmp(emp);
    setEmpName(emp.name);
    setEmpGender(emp.gender === "Female" ? "Female" : "Male");
    setEmpRole(emp.role);
    setEmpEmail(emp.email);
    setEmpPhone(emp.phone);
    setEmpModal(true);
  };

  const handleSaveEmployee = async () => {
    if (!empName.trim() || !empEmail.trim().endsWith("@gmail.com") || empPhone.length < 8) {
      Alert.alert(
        "Data Belum Valid",
        "Nama wajib diisi, email karyawan harus @gmail.com, dan nomor HP minimal 8 digit."
      );
      return;
    }
    try {
      const payload = {
        name: empName.trim(),
        gender: empGender,
        role: empRole,
        email: empEmail.trim(),
        phone: empPhone.trim(),
      };
      if (editingEmp) {
        await api.updateEmployee(editingEmp.id, payload);
      } else {
        await api.createEmployee(payload);
      }
      setEmpModal(false);
      load();
    } catch (err) {
      Alert.alert("Gagal", err instanceof Error ? err.message : "Gagal menyimpan karyawan.");
    }
  };

  const handleDeleteEmployee = (emp: StaffEmployee) => {
    confirmAction(
      "Hapus Karyawan",
      `Yakin ingin menghapus ${emp.name} (${emp.id})?`,
      async () => {
        try {
          await api.deleteEmployee(emp.id);
          load();
        } catch (err) {
          Alert.alert("Gagal", err instanceof Error ? err.message : "Tidak bisa menghapus.");
        }
      },
      "Hapus"
    );
  };

  // Customer actions
  const openEditCustomer = (c: AdminCustomerRow) => {
    setEditingCust(c);
    setCustName(c.name);
    setCustPhone(c.phone);
    setCustEmail(c.email);
    setCustModal(true);
  };

  const handleSaveCustomer = async () => {
    if (!editingCust || !custName.trim() || custPhone.length < 8) {
      Alert.alert("Data Belum Valid", "Nama dan nomor HP wajib diisi.");
      return;
    }
    try {
      await api.updateCustomer(editingCust.id, {
        name: custName.trim(),
        phone: custPhone.trim(),
        email: custEmail.trim(),
      });
      setCustModal(false);
      load();
    } catch (err) {
      Alert.alert("Gagal", err instanceof Error ? err.message : "Gagal menyimpan customer.");
    }
  };

  const handleDeleteCustomer = (c: AdminCustomerRow) => {
    confirmAction(
      "Hapus Customer",
      `Yakin ingin menghapus ${c.name} (${c.id}) beserta riwayat ordernya?`,
      async () => {
        try {
          await api.deleteCustomer(c.id);
          load();
        } catch (err) {
          Alert.alert("Gagal", err instanceof Error ? err.message : "Tidak bisa menghapus.");
        }
      },
      "Hapus"
    );
  };

  return (
    <View style={styles.root}>
      {!isWide && <AppHeader title="Employees & Customers" showBack={false} />}

      <ScrollView
        contentContainerStyle={[styles.scroll, isWide && styles.scrollWide]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={isWide ? styles.toolbarWide : undefined}>
          {isWide && <Text style={styles.wideTitle}>Employees & Customers</Text>}

          <View style={[styles.subTabRow, isWide && styles.subTabRowWide]}>
            <TouchableOpacity
              style={[styles.subTabBtn, tab === "EMPLOYEES" && styles.subTabActive]}
              onPress={() => setTab("EMPLOYEES")}
            >
              <Text style={[styles.subTabText, tab === "EMPLOYEES" && styles.subTabTextActive]}>
                Employees ({employees.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.subTabBtn, tab === "CUSTOMERS" && styles.subTabActive]}
              onPress={() => setTab("CUSTOMERS")}
            >
              <Text style={[styles.subTabText, tab === "CUSTOMERS" && styles.subTabTextActive]}>
                Customers ({customers.length})
              </Text>
            </TouchableOpacity>
          </View>

          {tab === "EMPLOYEES" && isWide && (
            <TouchableOpacity style={styles.addBtnWide} onPress={openAddEmployee}>
              <Ionicons name="person-add-outline" size={18} color={Colors.textWhite} />
              <Text style={styles.addBtnText}>Add Employee</Text>
            </TouchableOpacity>
          )}
        </View>

        {tab === "EMPLOYEES" ? (
          <>
            {!isWide && (
              <TouchableOpacity style={styles.addBtn} onPress={openAddEmployee}>
                <Ionicons name="person-add-outline" size={19} color={Colors.textWhite} />
                <Text style={styles.addBtnText}>Add Employee</Text>
              </TouchableOpacity>
            )}

            <View style={isWide ? styles.grid : undefined}>
              {employees.map((emp) => (
                <View key={emp.id} style={[styles.card, isWide && styles.cardWide]}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarLetter}>{emp.name[0]?.toUpperCase() || "E"}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.nameRow}>
                      <Text style={styles.name}>{emp.name}</Text>
                      <View style={styles.rolePill}>
                        <Text style={styles.roleText}>{emp.role}</Text>
                      </View>
                    </View>
                    <Text style={styles.meta}>
                      {emp.id} • {emp.email}
                    </Text>
                    <Text style={styles.meta}>{emp.phone}</Text>
                  </View>
                  <View style={styles.iconActions}>
                    <TouchableOpacity style={styles.editBtn} onPress={() => openEditEmployee(emp)}>
                      <Ionicons name="create-outline" size={18} color={Colors.primaryDeep} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteEmployee(emp)}
                    >
                      <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : (
          <>
            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Cari customer (nama, email, HP, atau CU0001)..."
                placeholderTextColor={Colors.textMuted}
                value={search}
                onChangeText={setSearch}
              />
            </View>

            <View style={isWide ? styles.grid : undefined}>
              {filteredCustomers.map((c) => (
                <View key={c.id} style={[styles.card, isWide && styles.cardWide]}>
                  <View style={[styles.avatarCircle, { backgroundColor: "#DCFCE7" }]}>
                    <Text style={[styles.avatarLetter, { color: "#065F46" }]}>
                      {c.name[0]?.toUpperCase() || "C"}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{c.name}</Text>
                    <Text style={styles.meta}>
                      {c.id} • {c.email}
                    </Text>
                    <Text style={styles.meta}>
                      {c.id !== "CU0000" && c.phone !== "+620000000000" ? `${c.phone} • ` : ""}
                      {c.orderCount} orders ({formatRupiah(c.totalSpent)})
                    </Text>
                    {c.address ? <Text style={styles.meta}>📍 {c.address}</Text> : null}
                  </View>
                  <View style={styles.iconActions}>
                    <TouchableOpacity style={styles.editBtn} onPress={() => openEditCustomer(c)}>
                      <Ionicons name="create-outline" size={18} color={Colors.primaryDeep} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteCustomer(c)}
                    >
                      <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* Add / Edit Employee Modal */}
      <Modal visible={empModal} transparent animationType="fade">
        <View style={[styles.backdrop, isWide && styles.backdropCenter]}>
          <View style={[styles.sheet, isWide && styles.sheetDialog]}>
            <Text style={styles.modalTitle}>
              {editingEmp ? `Edit Employee (${editingEmp.id})` : "Add New Employee"}
            </Text>

            <Text style={styles.fieldLabel}>NAME</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: Arya"
              placeholderTextColor={Colors.textMuted}
              value={empName}
              onChangeText={setEmpName}
            />

            <Text style={styles.fieldLabel}>GENDER</Text>
            <View style={styles.chipRow}>
              {(["Male", "Female"] as const).map((g) => (
                <TouchableOpacity
                  key={g}
                  style={[styles.chip, empGender === g && styles.chipActive]}
                  onPress={() => setEmpGender(g)}
                >
                  <Text style={[styles.chipText, empGender === g && styles.chipTextActive]}>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>ROLE</Text>
            <View style={styles.chipRow}>
              {ROLES.map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.chip, empRole === r && styles.chipActive]}
                  onPress={() => setEmpRole(r)}
                >
                  <Text style={[styles.chipText, empRole === r && styles.chipTextActive]}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>EMAIL (@gmail.com)</Text>
            <TextInput
              style={styles.input}
              placeholder="arya@gmail.com"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={empEmail}
              onChangeText={setEmpEmail}
            />

            <Text style={styles.fieldLabel}>PHONE</Text>
            <PhoneInput value={empPhone} onChangeText={setEmpPhone} variant="settings" />

            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setEmpModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={handleSaveEmployee}>
                <Text style={styles.confirmText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Customer Modal */}
      <Modal visible={custModal} transparent animationType="fade">
        <View style={[styles.backdrop, isWide && styles.backdropCenter]}>
          <View style={[styles.sheet, isWide && styles.sheetDialog]}>
            <Text style={styles.modalTitle}>Edit Customer ({editingCust?.id})</Text>

            <Text style={styles.fieldLabel}>NAME</Text>
            <TextInput
              style={styles.input}
              value={custName}
              onChangeText={setCustName}
              placeholderTextColor={Colors.textMuted}
            />

            <Text style={styles.fieldLabel}>PHONE</Text>
            <PhoneInput value={custPhone} onChangeText={setCustPhone} variant="settings" />

            <Text style={styles.fieldLabel}>EMAIL</Text>
            <TextInput
              style={styles.input}
              value={custEmail}
              onChangeText={setCustEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholderTextColor={Colors.textMuted}
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setCustModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={handleSaveCustomer}>
                <Text style={styles.confirmText}>Save</Text>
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
  subTabRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  subTabRowWide: { width: 340, marginBottom: 0 },
  subTabBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primaryTint,
    alignItems: "center",
  },
  subTabActive: { backgroundColor: Colors.primaryDark, borderColor: Colors.primaryDark },
  subTabText: { fontSize: 13, fontWeight: "700", color: Colors.primaryDeep },
  subTabTextActive: { color: Colors.textWhite },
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
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.primaryTint,
  },
  searchInput: { flex: 1, fontSize: 14, color: Colors.textPrimary },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 14,
    marginBottom: 10,
    ...Shadows.card,
  },
  cardWide: { width: "48.8%", marginBottom: 0 },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    backgroundColor: Colors.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: { fontSize: 17, fontWeight: "800", color: Colors.primaryDeep },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { fontSize: 15, fontWeight: "700", color: Colors.textDark },
  rolePill: {
    backgroundColor: "#F5EBBD",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  roleText: { fontSize: 10.5, fontWeight: "700", color: "#92400E" },
  meta: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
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
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  backdropCenter: { justifyContent: "center", alignItems: "center", padding: 24 },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    paddingBottom: 32,
  },
  sheetDialog: { width: "100%", maxWidth: 460, borderRadius: 22, paddingBottom: 24 },
  modalTitle: { fontSize: 18, fontWeight: "800", color: Colors.textDark, marginBottom: 14 },
  fieldLabel: { fontSize: 11.5, fontWeight: "700", color: Colors.textSecondary, marginBottom: 6 },
  input: {
    height: 48,
    backgroundColor: Colors.adminBackground,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: Colors.adminBackground,
    borderWidth: 1,
    borderColor: Colors.primaryTint,
  },
  chipActive: { backgroundColor: Colors.primaryDark, borderColor: Colors.primaryDark },
  chipText: { fontSize: 12.5, fontWeight: "700", color: Colors.textDark },
  chipTextActive: { color: Colors.textWhite },
  modalBtns: { flexDirection: "row", gap: 12, marginTop: 8 },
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

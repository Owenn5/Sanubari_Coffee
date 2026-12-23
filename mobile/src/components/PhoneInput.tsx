import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radii } from "@/theme/tokens";

export interface CountryCode {
  name: string;
  flag: string;
  dial: string;
}

export const COUNTRY_CODES: CountryCode[] = [
  { name: "Indonesia", flag: "🇮🇩", dial: "+62" },
  { name: "Singapore", flag: "🇸🇬", dial: "+65" },
  { name: "Malaysia", flag: "🇲🇾", dial: "+60" },
  { name: "Australia", flag: "🇦🇺", dial: "+61" },
  { name: "United States", flag: "🇺🇸", dial: "+1" },
  { name: "United Kingdom", flag: "🇬🇧", dial: "+44" },
  { name: "Japan", flag: "🇯🇵", dial: "+81" },
  { name: "South Korea", flag: "🇰🇷", dial: "+82" },
  { name: "Thailand", flag: "🇹🇭", dial: "+66" },
  { name: "Philippines", flag: "🇵🇭", dial: "+63" },
  { name: "Vietnam", flag: "🇻🇳", dial: "+84" },
  { name: "India", flag: "🇮🇳", dial: "+91" },
  { name: "China", flag: "🇨🇳", dial: "+86" },
  { name: "Netherlands", flag: "🇳🇱", dial: "+31" },
  { name: "Germany", flag: "🇩🇪", dial: "+49" },
];

export function splitPhone(fullPhone: string): { country: CountryCode; local: string } {
  const cleaned = (fullPhone || "").trim();
  // Match longest dial code first (e.g. +62 before +6)
  const sorted = [...COUNTRY_CODES].sort((a, b) => b.dial.length - a.dial.length);
  for (const c of sorted) {
    if (cleaned.startsWith(c.dial)) {
      return { country: c, local: cleaned.slice(c.dial.length).replace(/^0+/, "") };
    }
  }
  return { country: COUNTRY_CODES[0], local: cleaned.replace(/^\+?0*/, "") };
}

export function formatFullPhone(dial: string, localNumber: string): string {
  const digits = localNumber.replace(/[^0-9]/g, "").replace(/^0+/, "");
  return digits ? `${dial}${digits}` : "";
}

interface PhoneInputProps {
  value: string;
  onChangeText: (fullPhone: string) => void;
  variant?: "auth" | "settings" | "underline";
}

export function PhoneInput({ value, onChangeText, variant = "auth" }: PhoneInputProps) {
  const initial = useMemo(() => splitPhone(value), [value]);
  const [selected, setSelected] = useState<CountryCode>(initial.country);
  const [local, setLocal] = useState<string>(initial.local);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return COUNTRY_CODES;
    return COUNTRY_CODES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.dial.includes(q)
    );
  }, [search]);

  const handleLocalChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, "");
    setLocal(digits);
    onChangeText(formatFullPhone(selected.dial, digits));
  };

  const handlePickCountry = (country: CountryCode) => {
    setSelected(country);
    setPickerOpen(false);
    setSearch("");
    onChangeText(formatFullPhone(country.dial, local));
  };

  const isAuth = variant === "auth";
  const isUnderline = variant === "underline";

  return (
    <>
      <View
        style={[
          styles.wrap,
          isAuth
            ? styles.wrapAuth
            : isUnderline
              ? styles.wrapUnderline
              : styles.wrapSettings,
        ]}
      >
        <TouchableOpacity
          style={styles.codeBtn}
          onPress={() => setPickerOpen(true)}
          activeOpacity={0.75}
        >
          <Text style={styles.flag}>{selected.flag}</Text>
          <Text style={styles.dial}>{selected.dial}</Text>
          <Ionicons name="chevron-down" size={14} color={Colors.textDark} />
        </TouchableOpacity>
        <View style={styles.vDivider} />
        <TextInput
          style={styles.input}
          value={local}
          onChangeText={handleLocalChange}
          placeholder="812 3456 7890"
          placeholderTextColor={isAuth ? Colors.textSecondary : Colors.textMuted}
          keyboardType="phone-pad"
        />
      </View>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Pilih Kode Negara</Text>
              <TouchableOpacity onPress={() => setPickerOpen(false)}>
                <Ionicons name="close" size={22} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchRow}>
              <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Cari negara atau kode (+62)..."
                placeholderTextColor={Colors.textMuted}
                value={search}
                onChangeText={setSearch}
              />
            </View>

            <FlatList
              data={filteredCountries}
              keyExtractor={(item) => `${item.name}-${item.dial}`}
              renderItem={({ item }) => {
                const active = item.dial === selected.dial && item.name === selected.name;
                return (
                  <TouchableOpacity
                    style={[styles.countryRow, active && styles.countryRowActive]}
                    onPress={() => handlePickCountry(item)}
                  >
                    <Text style={styles.countryFlag}>{item.flag}</Text>
                    <Text style={styles.countryName}>{item.name}</Text>
                    <Text style={styles.countryDial}>{item.dial}</Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  wrapAuth: {
    height: 58,
    backgroundColor: Colors.primaryTint,
    borderRadius: Radii.lg,
  },
  wrapSettings: {
    height: 48,
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    marginBottom: 12,
  },
  wrapUnderline: {
    height: 40,
    backgroundColor: "transparent",
    borderRadius: 0,
    paddingHorizontal: 0,
    borderBottomWidth: 1,
    borderBottomColor: "#E6E0D9",
  },
  codeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 6,
    paddingRight: 8,
  },
  flag: { fontSize: 18 },
  dial: { fontSize: 14, fontWeight: "700", color: Colors.textDark },
  vDivider: {
    width: 1,
    height: 24,
    backgroundColor: "rgba(45, 72, 79, 0.2)",
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "75%",
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sheetTitle: { fontSize: 17, fontWeight: "800", color: Colors.textDark },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 14, color: Colors.textPrimary },
  countryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  countryRowActive: { backgroundColor: Colors.primaryIce },
  countryFlag: { fontSize: 20 },
  countryName: { flex: 1, fontSize: 14, fontWeight: "600", color: Colors.textPrimary },
  countryDial: { fontSize: 14, fontWeight: "700", color: Colors.primaryDeep },
});

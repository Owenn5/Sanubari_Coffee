import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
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
import { AuthCoffeeHeader } from "@/components/AuthCoffeeHeader";
import { PhoneInput } from "@/components/PhoneInput";
import { useAuth } from "@/context/AuthContext";

const COCOA = "#4B4039";
const INK = "#2F2722";
const MUTED = "#9B9189";
const LINE = "#E6E0D9";
const PAGE_BG = "#EFEBE7";

export default function RegisterScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 540;
  const { register } = useAuth();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [focusedField, setFocusedField] = useState<"name" | "email" | "pass" | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert(
        "Lengkapi Data",
        "Nama dan nomor HP wajib diisi (contoh: +628123456789)."
      );
      return;
    }
    if (password.trim().length > 0 && password.trim().length < 4) {
      Alert.alert("Password Terlalu Pendek", "Password minimal 4 karakter.");
      return;
    }
    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        username: name.trim().toLowerCase().replace(/\s+/g, ""),
        password: password.trim() || `${name.trim().toLowerCase().replace(/\s+/g, "")}123`,
      });
      router.replace("/(tabs)");
    } catch (err) {
      Alert.alert("Registrasi Gagal", err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.page, !isWide && { backgroundColor: "#FFFFFF" }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, isWide && styles.scrollWide]}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, isWide && styles.cardWide]}>
          <AuthCoffeeHeader />

          <View style={styles.body}>
            <Text style={styles.heading}>Sign Up</Text>

            {/* Full Name */}
            <View style={styles.fieldWrap}>
              {(focusedField === "name" || name.length > 0) && (
                <Text style={styles.floatingLabel}>Full Name</Text>
              )}
              <TextInput
                style={[
                  styles.underlineInput,
                  focusedField === "name" && styles.underlineInputFocused,
                ]}
                placeholder="Full Name"
                placeholderTextColor={MUTED}
                value={name}
                onChangeText={setName}
                onFocus={() => setFocusedField("name")}
                onBlur={() => setFocusedField(null)}
              />
            </View>

            {/* Phone with Country Code Picker */}
            <View style={styles.fieldWrap}>
              <Text style={styles.floatingLabel}>Phone Number</Text>
              <PhoneInput value={phone} onChangeText={setPhone} variant="underline" />
            </View>

            {/* Email */}
            <View style={styles.fieldWrap}>
              {(focusedField === "email" || email.length > 0) && (
                <Text style={styles.floatingLabel}>Email</Text>
              )}
              <TextInput
                style={[
                  styles.underlineInput,
                  focusedField === "email" && styles.underlineInputFocused,
                ]}
                placeholder="Email"
                placeholderTextColor={MUTED}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField(null)}
              />
            </View>

            {/* Password */}
            <View style={styles.fieldWrap}>
              {(focusedField === "pass" || password.length > 0) && (
                <Text style={styles.floatingLabel}>Password</Text>
              )}
              <View
                style={[
                  styles.passRow,
                  focusedField === "pass" && styles.underlineInputFocused,
                ]}
              >
                <TextInput
                  style={styles.passInput}
                  placeholder="Password"
                  placeholderTextColor={MUTED}
                  secureTextEntry={!showPass}
                  autoCapitalize="none"
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField("pass")}
                  onBlur={() => setFocusedField(null)}
                />
                <TouchableOpacity onPress={() => setShowPass((p) => !p)} style={styles.eyeBtn}>
                  <Ionicons
                    name={showPass ? "eye-off-outline" : "eye-outline"}
                    size={18}
                    color={MUTED}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Primary Cocoa CTA */}
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleRegister}
              disabled={submitting}
              activeOpacity={0.88}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Get Started</Text>
              )}
            </TouchableOpacity>

            <Text style={styles.terms}>
              By signing up you are agreeing to our{"\n"}
              <Text style={styles.termsLink}>Terms and Conditions</Text>
            </Text>

            <TouchableOpacity
              style={styles.switchRow}
              onPress={() => router.replace("/(auth)/login")}
            >
              <Text style={styles.switchText}>
                Already have an account? <Text style={styles.switchBold}>Sign In</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: PAGE_BG,
  },
  scroll: {
    flexGrow: 1,
  },
  scrollWide: {
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 36,
    paddingHorizontal: 20,
  },
  card: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  cardWide: {
    flex: 0,
    width: "100%",
    maxWidth: 400,
    borderRadius: 28,
    shadowColor: "#3E342E",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.1,
    shadowRadius: 28,
    elevation: 8,
  },
  body: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 30,
    paddingTop: 28,
    paddingBottom: 44,
  },
  heading: {
    fontSize: 30,
    fontWeight: "700",
    color: INK,
    marginBottom: 24,
    fontFamily: Platform.select({ ios: "Georgia", android: "serif", web: "Georgia, serif" }),
  },
  fieldWrap: {
    marginBottom: 20,
  },
  floatingLabel: {
    fontSize: 11,
    color: MUTED,
    marginBottom: 4,
  },
  underlineInput: {
    height: 40,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
    fontSize: 14.5,
    color: INK,
    paddingVertical: 6,
  },
  underlineInputFocused: {
    borderBottomColor: COCOA,
    borderBottomWidth: 1.5,
  },
  passRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 40,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
  },
  passInput: {
    flex: 1,
    fontSize: 14.5,
    color: INK,
    paddingVertical: 6,
  },
  eyeBtn: {
    padding: 6,
  },
  primaryBtn: {
    marginTop: 12,
    height: 48,
    backgroundColor: COCOA,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  terms: {
    marginTop: 16,
    fontSize: 11.5,
    lineHeight: 17,
    color: MUTED,
  },
  termsLink: {
    color: INK,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  switchRow: {
    marginTop: 20,
    alignItems: "center",
  },
  switchText: {
    fontSize: 13,
    color: MUTED,
  },
  switchBold: {
    color: COCOA,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});

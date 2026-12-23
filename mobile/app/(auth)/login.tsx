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
import { useAuth } from "@/context/AuthContext";

const COCOA = "#4B4039";
const INK = "#2F2722";
const MUTED = "#9B9189";
const LINE = "#E6E0D9";
const PAGE_BG = "#EFEBE7";

export default function LoginScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 540;
  const { login } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [focusedField, setFocusedField] = useState<"user" | "pass" | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    setErrorMsg("");
    if (!username.trim() || !password.trim()) {
      const msg = "Silakan masukkan username dan password Anda.";
      setErrorMsg(msg);
      Alert.alert("Lengkapi Data", msg);
      return;
    }
    setSubmitting(true);
    try {
      const loggedIn = await login(username.trim(), password);
      if (loggedIn.role === "ADMIN") {
        router.replace("/(admin)/dashboard");
      } else if (loggedIn.role === "EMPLOYEE") {
        router.replace("/(admin)/pos");
      } else {
        router.replace("/(tabs)");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Periksa kembali akun Anda.";
      setErrorMsg(msg);
      Alert.alert("Login Gagal", msg);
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
            <Text style={styles.heading}>Sign In</Text>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            {/* Minimalist Underline Username / Email */}
            <View style={styles.fieldWrap}>
              {(focusedField === "user" || username.length > 0) && (
                <Text style={styles.floatingLabel}>Username / Email</Text>
              )}
              <TextInput
                style={[
                  styles.underlineInput,
                  focusedField === "user" && styles.underlineInputFocused,
                ]}
                placeholder="Username or Email"
                placeholderTextColor={MUTED}
                autoCapitalize="none"
                value={username}
                onChangeText={setUsername}
                onFocus={() => setFocusedField("user")}
                onBlur={() => setFocusedField(null)}
              />
            </View>

            {/* Minimalist Underline Password */}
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
                  onSubmitEditing={handleLogin}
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
              onPress={handleLogin}
              disabled={submitting}
              activeOpacity={0.88}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Sign In</Text>
              )}
            </TouchableOpacity>

            <Text style={styles.terms}>
              By signing in you are agreeing to our{"\n"}
              <Text style={styles.termsLink}>Terms and Conditions</Text>
            </Text>

            <TouchableOpacity
              style={styles.switchRow}
              onPress={() => router.replace("/(auth)/register")}
            >
              <Text style={styles.switchText}>
                Don't have an account? <Text style={styles.switchBold}>Sign Up</Text>
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.staffPortalBtn}
              onPress={() => router.replace("/(auth)/staff-login")}
            >
              <Text style={styles.staffPortalText}>Staff Portal (Cashier / Admin) →</Text>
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
    paddingTop: 36,
    paddingBottom: 48,
  },
  heading: {
    fontSize: 30,
    fontWeight: "700",
    color: INK,
    marginBottom: 28,
    fontFamily: Platform.select({ ios: "Georgia", android: "serif", web: "Georgia, serif" }),
  },
  errorBox: {
    backgroundColor: "#FEF2F2",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 12.5,
    color: "#B91C1C",
    fontWeight: "600",
  },
  fieldWrap: {
    marginBottom: 22,
  },
  floatingLabel: {
    fontSize: 11,
    color: MUTED,
    marginBottom: 2,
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
    marginTop: 14,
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
    marginTop: 22,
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
  staffPortalBtn: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: LINE,
    alignItems: "center",
  },
  staffPortalText: {
    fontSize: 12,
    fontWeight: "600",
    color: MUTED,
  },
});

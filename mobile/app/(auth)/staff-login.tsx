import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { useAuth } from "@/context/AuthContext";
import { Images } from "@/theme/assets";

const PAGE_BG = "#DDD8D0";
const SAGE_PANEL = "#B6BA8E";
const CREAM = "#F3F1D6";
const COCOA = "#4B4039";
const INK = "#2F2722";
const MUTED = "#9B9189";
const LINE = "#E6E0D9";

export default function StaffLoginScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 760;
  const { login, logout } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [focused, setFocused] = useState<"user" | "pass" | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleStaffLogin = async () => {
    setErrorMsg("");
    if (!username.trim() || !password.trim()) {
      setErrorMsg("Please enter your staff username/email and password.");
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
        await logout();
        const msg = "This is a Customer account. Please use Customer Sign In.";
        setErrorMsg(msg);
        Alert.alert("Staff Portal Only", msg);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid staff credentials.";
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, isWide && styles.scrollWide]}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.splitCard, isWide && styles.splitCardWide]}>
          {/* Left Panel — Sage-Olive Brand Showcase (Lovebirds split style in Sanubari palette) */}
          <View style={[styles.leftPanel, isWide && styles.leftPanelWide]}>
            <View style={styles.emblemHalo}>
              <View style={styles.emblemInner}>
                <Image
                  source={Images["logo-splash"]}
                  style={styles.emblemLogo}
                  resizeMode="contain"
                />
              </View>
            </View>

            <Text style={styles.leftHeading}>Sanubari Coffee POS</Text>
            <Text style={styles.leftCopy}>
              Manage walk-in orders, kitchen queues, deliveries, and daily cafe operations in one
              calm workspace.
            </Text>

            {/* Minimalist Carousel Dots (signature touch) */}
            <View style={styles.dotsRow}>
              <View style={styles.dotActive} />
              <View style={styles.dot} />
              <View style={styles.dot} />
              <View style={styles.dot} />
            </View>
          </View>

          {/* Right Panel — Crisp White Minimalist Form */}
          <View style={[styles.rightPanel, isWide && styles.rightPanelWide]}>
            <Text style={styles.wordmark}>Sanubari</Text>
            <Text style={styles.welcomeText}>Welcome to Sanubari Staff Portal</Text>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={15} color="#B42318" />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <View style={styles.formWrap}>
              {/* Username / Email */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Username or Email</Text>
                <TextInput
                  style={[
                    styles.underlineInput,
                    focused === "user" && styles.underlineInputFocused,
                  ]}
                  placeholder="Employee or Admin"
                  placeholderTextColor="#B8B0A8"
                  autoCapitalize="none"
                  value={username}
                  onChangeText={setUsername}
                  onFocus={() => setFocused("user")}
                  onBlur={() => setFocused(null)}
                />
              </View>

              {/* Password */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Password</Text>
                <View
                  style={[
                    styles.passRow,
                    focused === "pass" && styles.underlineInputFocused,
                  ]}
                >
                  <TextInput
                    style={styles.passInput}
                    placeholder="••••••••"
                    placeholderTextColor="#B8B0A8"
                    secureTextEntry={!showPass}
                    autoCapitalize="none"
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => setFocused("pass")}
                    onBlur={() => setFocused(null)}
                    onSubmitEditing={handleStaffLogin}
                  />
                  <TouchableOpacity onPress={() => setShowPass((p) => !p)} style={styles.eyeBtn}>
                    <Ionicons
                      name={showPass ? "eye-off-outline" : "eye-outline"}
                      size={17}
                      color={MUTED}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.roleHint}>Cashier & Admin access only</Text>

              {/* Centered Pill Sign In Button */}
              <TouchableOpacity
                style={styles.signInPill}
                onPress={handleStaffLogin}
                disabled={submitting}
                activeOpacity={0.88}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.signInPillText}>Sign in</Text>
                )}
              </TouchableOpacity>

              {/* Subtle 'or' divider */}
              <View style={styles.orRow}>
                <View style={styles.orLine} />
                <Text style={styles.orText}>or</Text>
                <View style={styles.orLine} />
              </View>

              {/* Back to Customer Login */}
              <TouchableOpacity
                style={styles.customerLinkBtn}
                onPress={() => router.replace("/(auth)/login")}
              >
                <Ionicons name="cafe-outline" size={15} color={COCOA} />
                <Text style={styles.customerLinkText}>
                  Customer? <Text style={styles.customerLinkBold}>Go to Customer Sign In</Text>
                </Text>
              </TouchableOpacity>
            </View>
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
    padding: 32,
  },
  splitCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  splitCardWide: {
    flex: 0,
    flexDirection: "row",
    width: "100%",
    maxWidth: 880,
    minHeight: 540,
    borderRadius: 12,
    shadowColor: "#2F2722",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.14,
    shadowRadius: 32,
    elevation: 10,
  },

  // Left Sage-Olive Panel
  leftPanel: {
    backgroundColor: SAGE_PANEL,
    paddingHorizontal: 32,
    paddingVertical: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  leftPanelWide: {
    flex: 1,
    paddingHorizontal: 40,
  },
  emblemHalo: {
    width: 146,
    height: 146,
    borderRadius: 999,
    backgroundColor: "rgba(243, 241, 214, 0.35)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 28,
  },
  emblemInner: {
    width: 112,
    height: 112,
    borderRadius: 999,
    backgroundColor: CREAM,
    alignItems: "center",
    justifyContent: "center",
  },
  emblemLogo: {
    width: 72,
    height: 72,
  },
  leftHeading: {
    fontSize: 20,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 10,
  },
  leftCopy: {
    fontSize: 12.5,
    color: "rgba(255, 255, 255, 0.88)",
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 280,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 28,
  },
  dotActive: {
    width: 18,
    height: 5,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.48)",
  },

  // Right Crisp White Form Panel
  rightPanel: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 32,
    paddingVertical: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  rightPanelWide: {
    flex: 1,
    paddingHorizontal: 52,
  },
  wordmark: {
    fontSize: 30,
    fontWeight: "700",
    fontStyle: "italic",
    color: INK,
    fontFamily: Platform.select({ ios: "Georgia", android: "serif", web: "Georgia, serif" }),
    marginBottom: 8,
  },
  welcomeText: {
    fontSize: 14,
    color: MUTED,
    marginBottom: 30,
  },
  errorBox: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF3F2",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 18,
  },
  errorText: { flex: 1, fontSize: 12, color: "#B42318", fontWeight: "600" },
  formWrap: {
    width: "100%",
    maxWidth: 310,
  },
  field: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 11.5,
    color: MUTED,
    marginBottom: 4,
  },
  underlineInput: {
    height: 36,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
    fontSize: 14,
    color: INK,
    paddingVertical: 4,
  },
  underlineInputFocused: {
    borderBottomColor: COCOA,
    borderBottomWidth: 1.5,
  },
  passRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 36,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
  },
  passInput: {
    flex: 1,
    fontSize: 14,
    color: INK,
    paddingVertical: 4,
  },
  eyeBtn: { padding: 4 },
  roleHint: {
    fontSize: 11,
    color: MUTED,
    textAlign: "right",
    marginTop: -10,
    marginBottom: 24,
  },
  signInPill: {
    alignSelf: "center",
    width: 168,
    height: 42,
    borderRadius: 999,
    backgroundColor: COCOA,
    alignItems: "center",
    justifyContent: "center",
  },
  signInPillText: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontWeight: "600",
  },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginVertical: 22,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: LINE,
  },
  orText: {
    fontSize: 11.5,
    color: MUTED,
  },
  customerLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  customerLinkText: {
    fontSize: 12.5,
    color: MUTED,
  },
  customerLinkBold: {
    color: COCOA,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
});

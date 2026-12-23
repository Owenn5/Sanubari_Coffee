import React, { useCallback, useEffect, useRef, useState } from "react";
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
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/services/api";
import { Images } from "@/theme/assets";
import { Colors } from "@/theme/tokens";
import { ChatMessage } from "@/types";

const QUICK_PROMPTS = [
  "Halo, apakah pesanan saya sedang diproses?",
  "Bisa minta tambahan sedotan / tisu?",
  "Sanubari hari ini buka sampai jam berapa?",
];

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function CustomerChatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<any>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.getMyChat(true);
      setMessages(res.messages);
    } catch {
      // keep previous messages if offline
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(false);
    const id = setInterval(() => load(true), 3000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }, [messages.length]);

  const handleSend = async (overrideText?: string) => {
    const content = (overrideText ?? text).trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const res = await api.sendMyChat(content);
      setMessages((prev) => [...prev, res.message]);
      if (!overrideText) setText("");
    } catch (err) {
      Alert.alert(
        "Gagal Mengirim",
        err instanceof Error ? err.message : "Pastikan backend sudah berjalan."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.primaryDeep} />
        </TouchableOpacity>

        <View style={styles.storeAvatar}>
          <Image source={Images["logo-splash"]} style={styles.storeLogo} resizeMode="contain" />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Sanubari Coffee</Text>
          <View style={styles.onlineRow}>
            <View style={styles.onlineDot} />
            <Text style={styles.headerSub}>Cafe Chat • Tlogomas, Malang</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.refreshBtn} onPress={() => load(false)}>
          <Ionicons name="refresh-outline" size={18} color={Colors.primaryDeep} />
        </TouchableOpacity>
      </View>

      {/* Messages Area */}
      <ScrollView
        ref={scrollRef}
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={Colors.primary} />
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <View style={styles.emptyIcon}>
              <Ionicons name="chatbubbles-outline" size={32} color={Colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>Chat dengan Sanubari Coffee</Text>
            <Text style={styles.emptySub}>
              Tanyakan status pesanan, request khusus, atau info menu langsung ke barista kami.
            </Text>

            <View style={styles.quickList}>
              {QUICK_PROMPTS.map((q) => (
                <TouchableOpacity
                  key={q}
                  style={styles.quickChip}
                  onPress={() => handleSend(q)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.quickChipText}>{q}</Text>
                  <Ionicons name="arrow-up-circle" size={16} color={Colors.primary} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : (
          messages.map((m) => {
            const isMine = m.senderType === "CUSTOMER";
            return (
              <View
                key={m.id}
                style={[styles.msgRow, isMine ? styles.msgRowMine : styles.msgRowStaff]}
              >
                {!isMine && <Text style={styles.senderLabel}>{m.senderName}</Text>}
                <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleStaff]}>
                  <Text style={[styles.bubbleText, isMine && styles.bubbleTextMine]}>
                    {m.text}
                  </Text>
                  <Text style={[styles.timeText, isMine && styles.timeTextMine]}>
                    {formatTime(m.createdAt)}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Input Composer */}
      <View
        style={[
          styles.composerBar,
          { paddingBottom: Math.max(insets.bottom + 8, 14) },
        ]}
      >
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            placeholder="Tulis pesan ke Sanubari..."
            placeholderTextColor={Colors.textMuted}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={1000}
            onSubmitEditing={() => handleSend()}
          />
        </View>
        <TouchableOpacity
          style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
          onPress={() => handleSend()}
          disabled={!text.trim() || sending}
          activeOpacity={0.85}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="send" size={17} color="#FFFFFF" />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.adminBackground },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: Colors.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  storeAvatar: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: Colors.cream,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  storeLogo: { width: 26, height: 26 },
  headerTitle: { fontSize: 15.5, fontWeight: "800", color: Colors.textPrimary },
  onlineRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  onlineDot: { width: 7, height: 7, borderRadius: 999, backgroundColor: Colors.emerald },
  headerSub: { fontSize: 11.5, color: Colors.textSecondary },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: Colors.adminBackground,
    alignItems: "center",
    justifyContent: "center",
  },

  body: { flex: 1 },
  bodyContent: {
    padding: 16,
    paddingBottom: 24,
    maxWidth: 760,
    width: "100%",
    alignSelf: "center",
    flexGrow: 1,
  },
  centerBox: { flex: 1, justifyContent: "center", alignItems: "center", paddingTop: 60 },

  emptyWrap: {
    alignItems: "center",
    paddingTop: 34,
    paddingHorizontal: 16,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 999,
    backgroundColor: Colors.cream,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 17, fontWeight: "800", color: Colors.textPrimary },
  emptySub: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 19,
    maxWidth: 320,
  },
  quickList: { width: "100%", gap: 8, marginTop: 22 },
  quickChip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  quickChipText: { flex: 1, fontSize: 13, fontWeight: "600", color: Colors.primaryDeep },

  msgRow: { marginBottom: 12, maxWidth: "82%" },
  msgRowMine: { alignSelf: "flex-end", alignItems: "flex-end" },
  msgRowStaff: { alignSelf: "flex-start", alignItems: "flex-start" },
  senderLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.textSecondary,
    marginBottom: 4,
    marginLeft: 4,
  },
  bubble: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleMine: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  bubbleStaff: {
    backgroundColor: Colors.cream,
    borderWidth: 1,
    borderColor: "#E5E2C4",
    borderBottomLeftRadius: 4,
  },
  bubbleText: { fontSize: 14, color: Colors.textPrimary, lineHeight: 20 },
  bubbleTextMine: { color: "#FFFFFF" },
  timeText: {
    fontSize: 10,
    color: Colors.textSecondary,
    marginTop: 4,
    alignSelf: "flex-end",
  },
  timeTextMine: { color: "rgba(255,255,255,0.72)" },

  composerBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  inputWrap: {
    flex: 1,
    backgroundColor: Colors.adminBackground,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxHeight: 110,
  },
  input: {
    fontSize: 14,
    color: Colors.textPrimary,
    paddingVertical: 2,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.45 },
});

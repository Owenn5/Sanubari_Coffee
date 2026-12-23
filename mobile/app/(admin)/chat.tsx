import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/services/api";
import { ChatMessage, ChatThreadSummary } from "@/types";

const COCOA = "#4A352C";
const COCOA_DEEP = "#3E2C24";
const CREAM = "#F3F1D6";
const CREAM_SOFT = "#FAF8EC";
const INK = "#1E1B18";
const MUTED = "#7A7670";
const SUBTLE = "#A5A19A";
const BORDER = "#E6E4DF";
const CANVAS = "#F7F7F5";

const STAFF_QUICK_REPLIES = [
  "Pesanan sedang kami proses ya!",
  "Pesanan sudah siap diambil di kasir.",
  "Driver sedang menuju lokasi Anda.",
  "Terima kasih sudah order di Sanubari Coffee!",
];

function formatTime(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function AdminChatScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 820;
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const scrollRef = useRef<any>(null);

  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [search, setSearch] = useState("");
  const [replyText, setReplyText] = useState("");
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);

  const loadThreads = useCallback(async (silent = false) => {
    if (!silent) setLoadingThreads(true);
    try {
      const res = await api.getChatThreads();
      setThreads(res.threads);
    } catch {
      // ignore offline
    } finally {
      if (!silent) setLoadingThreads(false);
    }
  }, []);

  const loadMessages = useCallback(async (customerId: string, silent = false) => {
    if (!silent) setLoadingMsgs(true);
    try {
      const res = await api.getChatThreadMessages(customerId);
      setMessages(res.messages);
      setThreads((prev) =>
        prev.map((t) => (t.customerId === customerId ? { ...t, unreadCount: 0 } : t))
      );
    } catch {
      // ignore offline
    } finally {
      if (!silent) setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    loadThreads(false);
    const id = setInterval(() => loadThreads(true), 3500);
    return () => clearInterval(id);
  }, [loadThreads]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    loadMessages(selectedId, false);
    const id = setInterval(() => loadMessages(selectedId, true), 3000);
    return () => clearInterval(id);
  }, [selectedId, loadMessages]);

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }, [messages.length, selectedId]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (t.customerId === "CU0000") return false;
      if (listFilter === "UNREAD" && t.unreadCount === 0) return false;
      if (!q) return true;
      return (
        t.customerName.toLowerCase().includes(q) ||
        t.customerPhone.toLowerCase().includes(q) ||
        (t.lastMessage || "").toLowerCase().includes(q)
      );
    });
  }, [threads, search, listFilter]);

  const totalUnread = useMemo(
    () => threads.reduce((s, t) => s + t.unreadCount, 0),
    [threads]
  );

  const selectedThread = useMemo(
    () => threads.find((t) => t.customerId === selectedId) || null,
    [threads, selectedId]
  );

  const handleSend = async (overrideText?: string) => {
    if (!selectedId) return;
    const content = (overrideText ?? replyText).trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const res = await api.sendStaffChatReply(selectedId, content);
      setMessages((prev) => [...prev, res.message]);
      if (!overrideText) setReplyText("");
      loadThreads(true);
    } catch (err) {
      Alert.alert(
        "Gagal Mengirim",
        err instanceof Error ? err.message : "Could not send reply."
      );
    } finally {
      setSending(false);
    }
  };

  // Always show Message List first; clicking a thread expands into full conversation
  const showListPane = !selectedId;
  const showChatPane = Boolean(selectedId);

  return (
    <View style={[styles.root, { paddingTop: isWide ? 0 : Math.max(insets.top, 8) }]}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Text style={styles.welcomeLine} numberOfLines={1}>
          Customer Messages • Reply directly to Sanubari Coffee guests.
        </Text>
        <View style={styles.topRight}>
          <TouchableOpacity
            style={styles.topIconBtn}
            onPress={() => {
              loadThreads(false);
              if (selectedId) loadMessages(selectedId, false);
            }}
          >
            <Ionicons name="refresh-outline" size={17} color={INK} />
          </TouchableOpacity>
          <View style={styles.profilePill}>
            <View style={styles.avatarDot}>
              <Text style={styles.avatarText}>
                {(user?.name || "S").slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <Text style={styles.profileName}>{user?.name || "Staff"}</Text>
          </View>
        </View>
      </View>

      {/* Message List OR Expanded Conversation */}
      <View style={styles.inboxWrap}>
        {/* STEP 1: Message List View */}
        {showListPane && (
          <View style={styles.listPane}>
            <View style={styles.listHeader}>
              <View style={styles.listTitleRow}>
                <Text style={styles.listTitle}>Messages</Text>
                <Text style={styles.listCount}>{threads.length} customers</Text>
                {totalUnread > 0 && (
                  <View style={styles.unreadHeaderPill}>
                    <Text style={styles.unreadHeaderText}>{totalUnread} unread</Text>
                  </View>
                )}
              </View>

              <View style={styles.listControls}>
                <View style={styles.filterPills}>
                  {(["ALL", "UNREAD"] as const).map((f) => (
                    <TouchableOpacity
                      key={f}
                      style={[
                        styles.filterPill,
                        listFilter === f && styles.filterPillActive,
                      ]}
                      onPress={() => setListFilter(f)}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          listFilter === f && styles.filterPillTextActive,
                        ]}
                      >
                        {f === "ALL" ? "All" : "Unread"}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.searchWrap}>
                  <Ionicons name="search-outline" size={15} color={SUBTLE} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search customer or message..."
                    placeholderTextColor={SUBTLE}
                    value={search}
                    onChangeText={setSearch}
                  />
                </View>
              </View>
            </View>

            <ScrollView style={styles.threadScroll} showsVerticalScrollIndicator={false}>
              {loadingThreads ? (
                <ActivityIndicator color={COCOA} style={{ marginTop: 30 }} />
              ) : filteredThreads.length === 0 ? (
                <Text style={styles.emptyListText}>
                  {listFilter === "UNREAD"
                    ? "All messages are read."
                    : "No customer conversations found."}
                </Text>
              ) : (
                filteredThreads.map((t) => {
                  const hasUnread = t.unreadCount > 0;
                  return (
                    <TouchableOpacity
                      key={t.customerId}
                      style={[styles.threadRow, hasUnread && styles.threadRowUnread]}
                      onPress={() => setSelectedId(t.customerId)}
                      activeOpacity={0.78}
                    >
                      <View
                        style={[
                          styles.threadAvatar,
                          hasUnread && styles.threadAvatarActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.threadAvatarText,
                            hasUnread && styles.threadAvatarTextActive,
                          ]}
                        >
                          {t.customerName.slice(0, 1).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.threadTop}>
                          <View style={styles.threadNameWrap}>
                            <Text style={styles.threadName} numberOfLines={1}>
                              {t.customerName}
                            </Text>
                            <Text style={styles.threadPhone}>{t.customerPhone}</Text>
                          </View>
                          <Text style={styles.threadTime}>
                            {t.lastAt ? formatTime(t.lastAt) : "No messages"}
                          </Text>
                        </View>
                        <View style={styles.threadBottom}>
                          <Text
                            style={[
                              styles.threadPreview,
                              hasUnread && styles.threadPreviewUnread,
                            ]}
                            numberOfLines={1}
                          >
                            {t.lastMessage
                              ? `${t.lastSender === "STAFF" ? "You: " : ""}${t.lastMessage}`
                              : "Tap to start a conversation..."}
                          </Text>
                          <View style={styles.threadRightMeta}>
                            {hasUnread && (
                              <View style={styles.unreadBadge}>
                                <Text style={styles.unreadText}>{t.unreadCount}</Text>
                              </View>
                            )}
                            <Ionicons name="chevron-forward" size={16} color={SUBTLE} />
                          </View>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        )}

        {/* STEP 2: Expanded Conversation Thread */}
        {showChatPane && selectedThread && (
          <KeyboardAvoidingView
            style={styles.chatPane}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            {/* Thread Header with Back to Messages button */}
            <View style={styles.chatHeader}>
              <TouchableOpacity
                style={styles.backToListBtn}
                onPress={() => setSelectedId(null)}
                activeOpacity={0.8}
              >
                <Ionicons name="chevron-back" size={18} color={COCOA} />
                <Text style={styles.backToListText}>Messages</Text>
              </TouchableOpacity>
              <View style={styles.headerSep} />
              <View style={styles.threadAvatar}>
                <Text style={styles.threadAvatarText}>
                  {selectedThread.customerName.slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.chatHeaderName}>
                  {selectedThread.customerName}
                </Text>
                <Text style={styles.chatHeaderSub}>
                  {selectedThread.customerPhone} • {selectedThread.customerId}
                </Text>
              </View>
            </View>

                {/* Messages */}
                <ScrollView
                  ref={scrollRef}
                  style={styles.msgScroll}
                  contentContainerStyle={styles.msgScrollContent}
                  showsVerticalScrollIndicator={false}
                >
                  {loadingMsgs ? (
                    <ActivityIndicator color={COCOA} style={{ marginTop: 32 }} />
                  ) : messages.length === 0 ? (
                    <View style={styles.emptyThreadBox}>
                      <Text style={styles.emptyThreadTitle}>
                        No messages with {selectedThread.customerName} yet
                      </Text>
                      <Text style={styles.emptyThreadSub}>
                        Send a quick update below to start the conversation.
                      </Text>
                    </View>
                  ) : (
                    messages.map((m) => {
                      const isStaff = m.senderType === "STAFF";
                      return (
                        <View
                          key={m.id}
                          style={[
                            styles.msgRow,
                            isStaff ? styles.msgRowRight : styles.msgRowLeft,
                          ]}
                        >
                          <Text style={styles.msgSender}>
                            {isStaff ? m.senderName : selectedThread.customerName}
                          </Text>
                          <View
                            style={[
                              styles.bubble,
                              isStaff ? styles.bubbleStaff : styles.bubbleCustomer,
                            ]}
                          >
                            <Text
                              style={[
                                styles.bubbleText,
                                isStaff && styles.bubbleTextStaff,
                              ]}
                            >
                              {m.text}
                            </Text>
                            <Text
                              style={[styles.msgTime, isStaff && styles.msgTimeStaff]}
                            >
                              {formatTime(m.createdAt)}
                            </Text>
                          </View>
                        </View>
                      );
                    })
                  )}
                </ScrollView>

                {/* Quick Reply Chips */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.quickBar}
                  contentContainerStyle={styles.quickBarContent}
                >
                  {STAFF_QUICK_REPLIES.map((qr) => (
                    <TouchableOpacity
                      key={qr}
                      style={styles.quickChip}
                      onPress={() => handleSend(qr)}
                    >
                      <Text style={styles.quickChipText}>{qr}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Composer */}
                <View style={styles.composerRow}>
                  <View style={styles.composerInputWrap}>
                    <TextInput
                      style={styles.composerInput}
                      placeholder={`Reply to ${selectedThread.customerName}...`}
                      placeholderTextColor={SUBTLE}
                      value={replyText}
                      onChangeText={setReplyText}
                      onSubmitEditing={() => handleSend()}
                    />
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.sendBtn,
                      (!replyText.trim() || sending) && styles.sendBtnDisabled,
                    ]}
                    onPress={() => handleSend()}
                    disabled={!replyText.trim() || sending}
                  >
                    {sending ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="send" size={16} color="#FFFFFF" />
                    )}
                  </TouchableOpacity>
                </View>
          </KeyboardAvoidingView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CANVAS },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    gap: 12,
  },
  welcomeLine: { flex: 1, fontSize: 13.5, fontWeight: "500", color: INK },
  topRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  topIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: CANVAS,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: "center",
    justifyContent: "center",
  },
  profilePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: CANVAS,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 999,
    paddingVertical: 4,
    paddingLeft: 5,
    paddingRight: 12,
  },
  avatarDot: {
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: COCOA_DEEP,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 11.5, fontWeight: "700", color: "#FFFFFF" },
  profileName: { fontSize: 12.5, fontWeight: "600", color: INK },

  inboxWrap: {
    flex: 1,
    flexDirection: "row",
    padding: 16,
    gap: 14,
  },

  // Message List Pane
  listPane: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
  },
  listHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  listTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  listTitle: { fontSize: 17, fontWeight: "800", color: INK },
  listCount: {
    fontSize: 11.5,
    fontWeight: "700",
    color: COCOA,
    backgroundColor: CREAM,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  unreadHeaderPill: {
    backgroundColor: COCOA,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  unreadHeaderText: { fontSize: 11, fontWeight: "700", color: "#FFFFFF" },
  listControls: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  filterPills: {
    flexDirection: "row",
    backgroundColor: "#EFECE6",
    borderRadius: 9,
    padding: 3,
    gap: 2,
  },
  filterPill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 7 },
  filterPillActive: { backgroundColor: CREAM },
  filterPillText: { fontSize: 12, fontWeight: "600", color: MUTED },
  filterPillTextActive: { color: COCOA, fontWeight: "700" },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: CANVAS,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 11,
    height: 36,
    minWidth: 210,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: INK, paddingVertical: 0 },
  threadScroll: { flex: 1 },
  emptyListText: { fontSize: 13, color: MUTED, textAlign: "center", marginTop: 36 },

  threadRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F0EA",
  },
  threadRowUnread: {
    backgroundColor: CREAM_SOFT,
  },
  threadAvatar: {
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: CREAM,
    alignItems: "center",
    justifyContent: "center",
  },
  threadAvatarActive: { backgroundColor: COCOA },
  threadAvatarText: { fontSize: 14.5, fontWeight: "800", color: COCOA },
  threadAvatarTextActive: { color: "#FFFFFF" },
  threadTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  threadNameWrap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  threadName: { fontSize: 14, fontWeight: "700", color: INK },
  threadPhone: { fontSize: 11.5, color: SUBTLE },
  threadTime: { fontSize: 11, color: SUBTLE },
  threadBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 4,
  },
  threadPreview: { flex: 1, fontSize: 12.5, color: MUTED },
  threadPreviewUnread: { color: INK, fontWeight: "600" },
  threadRightMeta: { flexDirection: "row", alignItems: "center", gap: 8 },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 999,
    backgroundColor: COCOA,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  unreadText: { fontSize: 10.5, fontWeight: "700", color: "#FFFFFF" },

  // Expanded Chat Pane
  chatPane: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  backToListBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: CREAM,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  backToListText: { fontSize: 12.5, fontWeight: "700", color: COCOA },
  headerSep: { width: 1, height: 24, backgroundColor: BORDER, marginHorizontal: 2 },
  chatHeaderName: { fontSize: 15, fontWeight: "800", color: INK },
  chatHeaderSub: { fontSize: 11.5, color: MUTED, marginTop: 1 },

  msgScroll: { flex: 1, backgroundColor: CANVAS },
  msgScrollContent: { padding: 16, flexGrow: 1 },
  emptyThreadBox: { alignItems: "center", marginTop: 44 },
  emptyThreadTitle: { fontSize: 14, fontWeight: "700", color: INK },
  emptyThreadSub: { fontSize: 12, color: MUTED, marginTop: 4 },

  msgRow: { marginBottom: 12, maxWidth: "78%" },
  msgRowRight: { alignSelf: "flex-end", alignItems: "flex-end" },
  msgRowLeft: { alignSelf: "flex-start", alignItems: "flex-start" },
  msgSender: { fontSize: 10.5, fontWeight: "600", color: MUTED, marginBottom: 3 },
  bubble: { borderRadius: 15, paddingHorizontal: 13, paddingVertical: 9 },
  bubbleStaff: { backgroundColor: COCOA, borderBottomRightRadius: 4 },
  bubbleCustomer: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: BORDER,
    borderBottomLeftRadius: 4,
  },
  bubbleText: { fontSize: 13.5, color: INK, lineHeight: 19 },
  bubbleTextStaff: { color: "#FFFFFF" },
  msgTime: { fontSize: 10, color: SUBTLE, marginTop: 4, alignSelf: "flex-end" },
  msgTimeStaff: { color: "rgba(255,255,255,0.72)" },

  quickBar: {
    maxHeight: 46,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    backgroundColor: "#FFFFFF",
  },
  quickBarContent: {
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  quickChip: {
    backgroundColor: CREAM,
    borderWidth: 1,
    borderColor: "#E5E2C4",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  quickChipText: { fontSize: 11.5, fontWeight: "600", color: COCOA },

  composerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    backgroundColor: "#FFFFFF",
  },
  composerInputWrap: {
    flex: 1,
    backgroundColor: CANVAS,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 40,
    justifyContent: "center",
  },
  composerInput: { fontSize: 13, color: INK, paddingVertical: 0 },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: COCOA,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.45 },
});

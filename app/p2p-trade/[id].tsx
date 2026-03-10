import React, { useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useApp } from "@/context/AppContext";
import Colors from "@/constants/colors";

const C = Colors.dark;

function formatTime(date: Date): string {
  const d = new Date(date);
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

function statusColor(status: string) {
  if (status === "completed") return C.emerald;
  if (status === "cancelled") return C.red;
  if (status === "escrow_locked") return C.saffron;
  if (status === "payment_sent") return "#9945FF";
  return C.textSecondary;
}

function statusLabel(status: string) {
  const map: Record<string, string> = {
    open: "Open – Waiting for buyer",
    pending: "Pending",
    escrow_locked: "🔒 Escrow Locked – Send Payment",
    payment_sent: "Payment Sent – Awaiting Confirmation",
    payment_verified: "Payment Verified",
    completed: "Trade Completed",
    cancelled: "Cancelled",
  };
  return map[status] ?? status;
}

export default function P2PTradeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { p2pTrades, acceptP2PTrade, sendPayment, confirmPayment, sendMessage } = useApp();
  const [message, setMessage] = useState("");
  const flatListRef = useRef<FlatList>(null);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const trade = p2pTrades.find((t) => t.id === id);

  if (!trade) {
    return (
      <View style={[styles.container, { paddingTop: topInset }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={styles.errorText}>Trade not found</Text>
      </View>
    );
  }

  const isBuyer = trade.type === "sell" && !trade.isMyTrade;
  const sColor = statusColor(trade.status);

  const handleAccept = () => {
    Alert.alert(
      "Accept Trade",
      `This will lock ${trade.amount} ${trade.coinSymbol} in escrow. You'll need to pay ₹${trade.totalValue.toLocaleString("en-IN")} via ${trade.paymentMethod}.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Accept & Lock Escrow",
          onPress: () => {
            acceptP2PTrade(trade.id);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
        },
      ]
    );
  };

  const handleSendPayment = () => {
    Alert.alert(
      "Confirm Payment Sent",
      `Have you sent ₹${trade.totalValue.toLocaleString("en-IN")} via ${trade.paymentMethod}?`,
      [
        { text: "Not Yet", style: "cancel" },
        {
          text: "Yes, I've Paid",
          onPress: () => {
            sendPayment(trade.id);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
        },
      ]
    );
  };

  const handleConfirmPayment = () => {
    Alert.alert(
      "Confirm & Release",
      `Confirm you received payment of ₹${trade.totalValue.toLocaleString("en-IN")} and release ${trade.amount} ${trade.coinSymbol} from escrow.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm & Release",
          onPress: () => {
            confirmPayment(trade.id);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
        },
      ]
    );
  };

  const handleSendMessage = () => {
    if (!message.trim()) return;
    sendMessage(trade.id, message.trim());
    setMessage("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const renderMessage = ({ item }: { item: (typeof trade.messages)[0] }) => {
    const isMe = item.senderId === "me";
    const isSystem = item.senderId === "system";

    if (isSystem) {
      return (
        <View style={styles.systemMsg}>
          <Ionicons name="information-circle" size={14} color={C.saffron} />
          <Text style={styles.systemMsgText}>{item.content}</Text>
        </View>
      );
    }

    return (
      <View style={[styles.msgRow, isMe && styles.msgRowMe]}>
        {!isMe && (
          <View style={styles.msgAvatar}>
            <Text style={styles.msgAvatarText}>{item.senderName[0]}</Text>
          </View>
        )}
        <View style={[styles.msgBubble, isMe ? styles.msgBubbleMe : styles.msgBubbleThem]}>
          {item.type === "payment_proof" && (
            <View style={styles.paymentProofTag}>
              <Ionicons name="card" size={12} color={C.saffron} />
              <Text style={styles.paymentProofTagText}>Payment Proof</Text>
            </View>
          )}
          <Text style={[styles.msgText, isMe && styles.msgTextMe]}>{item.content}</Text>
          <Text style={[styles.msgTime, isMe && styles.msgTimeMe]}>{formatTime(item.timestamp)}</Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: topInset }]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={C.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.traderAvatarLg}>
            <Text style={styles.traderAvatarText}>{trade.traderName[0]}</Text>
          </View>
          <View>
            <Text style={styles.headerName}>{trade.traderName}</Text>
            <View style={styles.headerSub}>
              <Ionicons name="star" size={11} color={C.saffron} />
              <Text style={styles.headerSubText}>{trade.traderRating} · {trade.traderCompletedTrades} trades</Text>
            </View>
          </View>
        </View>
        <View style={styles.statusDotWrapper}>
          <View style={[styles.statusDotLg, { backgroundColor: sColor }]} />
        </View>
      </View>

      {/* Trade Info Card */}
      <View style={styles.tradeInfo}>
        <View style={styles.tradeInfoRow}>
          <View style={[styles.tradeBadge, { backgroundColor: trade.type === "buy" ? C.emerald + "22" : C.red + "22" }]}>
            <Text style={[styles.tradeBadgeText, { color: trade.type === "buy" ? C.emerald : C.red }]}>
              {trade.type === "buy" ? "BUY" : "SELL"} {trade.coinSymbol}
            </Text>
          </View>
          <Text style={[styles.statusLabel, { color: sColor }]}>{statusLabel(trade.status)}</Text>
        </View>
        <View style={styles.tradeAmountsRow}>
          <View>
            <Text style={styles.tradeAmtLabel}>Amount</Text>
            <Text style={styles.tradeAmt}>{trade.amount.toFixed(6)} {trade.coinSymbol}</Text>
          </View>
          <View style={{ alignItems: "center" }}>
            <Text style={styles.tradeAmtLabel}>Price/Unit</Text>
            <Text style={styles.tradeAmt}>₹{trade.pricePerUnit.toLocaleString("en-IN")}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.tradeAmtLabel}>Total</Text>
            <Text style={[styles.tradeAmt, { color: C.saffron }]}>
              ₹{trade.totalValue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </Text>
          </View>
        </View>
        <View style={styles.paymentRow}>
          <Ionicons name="card" size={14} color={C.textMuted} />
          <Text style={styles.paymentMethod}>Payment: {trade.paymentMethod}</Text>
          {trade.escrowLocked && (
            <View style={styles.escrowBadge}>
              <Ionicons name="lock-closed" size={12} color={C.saffron} />
              <Text style={styles.escrowBadgeText}>Escrow Active</Text>
            </View>
          )}
        </View>
      </View>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={trade.messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      />

      {/* Action Buttons */}
      {trade.status === "open" && !trade.isMyTrade && (
        <View style={styles.actionArea}>
          <TouchableOpacity style={styles.actionBtn} onPress={handleAccept}>
            <Ionicons name="shield-checkmark" size={18} color="#000" />
            <Text style={styles.actionBtnText}>Accept Trade & Lock Escrow</Text>
          </TouchableOpacity>
        </View>
      )}

      {trade.status === "escrow_locked" && !trade.isMyTrade && (
        <View style={styles.actionArea}>
          <View style={styles.paymentInstructions}>
            <Text style={styles.paymentInstTitle}>Send Payment</Text>
            <Text style={styles.paymentInstText}>
              Send ₹{trade.totalValue.toLocaleString("en-IN")} to seller via {trade.paymentMethod}
            </Text>
          </View>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: "#9945FF" }]} onPress={handleSendPayment}>
            <Ionicons name="send" size={18} color="#fff" />
            <Text style={[styles.actionBtnText, { color: "#fff" }]}>Mark Payment as Sent</Text>
          </TouchableOpacity>
        </View>
      )}

      {trade.status === "payment_sent" && trade.isMyTrade && (
        <View style={styles.actionArea}>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: C.emerald }]} onPress={handleConfirmPayment}>
            <Ionicons name="checkmark-circle" size={18} color="#fff" />
            <Text style={[styles.actionBtnText, { color: "#fff" }]}>Confirm Payment & Release Crypto</Text>
          </TouchableOpacity>
        </View>
      )}

      {trade.status === "completed" && (
        <View style={[styles.actionArea, { backgroundColor: C.emerald + "15" }]}>
          <View style={styles.completedRow}>
            <Ionicons name="checkmark-circle" size={22} color={C.emerald} />
            <Text style={styles.completedText}>Trade Completed Successfully!</Text>
          </View>
        </View>
      )}

      {/* Input */}
      {trade.status !== "completed" && trade.status !== "cancelled" && (
        <View style={[styles.inputRow, { paddingBottom: bottomInset + 8 }]}>
          <TextInput
            style={styles.msgInput}
            value={message}
            onChangeText={setMessage}
            placeholder="Send a message..."
            placeholderTextColor={C.textMuted}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[styles.sendBtn, !message.trim() && styles.sendBtnDisabled]}
            onPress={handleSendMessage}
            disabled={!message.trim()}
          >
            <Ionicons name="send" size={18} color={message.trim() ? "#000" : C.textMuted} />
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: { flexDirection: "row", alignItems: "center", gap: 10 },
  traderAvatarLg: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.saffron + "33",
    alignItems: "center",
    justifyContent: "center",
  },
  traderAvatarText: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.saffron },
  headerName: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.text },
  headerSub: { flexDirection: "row", alignItems: "center", gap: 3 },
  headerSubText: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary },
  statusDotWrapper: { width: 36, alignItems: "center" },
  statusDotLg: { width: 10, height: 10, borderRadius: 5 },
  tradeInfo: {
    backgroundColor: C.card,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  tradeInfoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  tradeBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  tradeBadgeText: { fontSize: 11, fontFamily: "Inter_700Bold" },
  statusLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  tradeAmountsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: C.background,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  tradeAmtLabel: { fontSize: 10, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 3 },
  tradeAmt: { fontSize: 13, fontFamily: "Inter_700Bold", color: C.text },
  paymentRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  paymentMethod: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, flex: 1 },
  escrowBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.saffron + "22",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  escrowBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: C.saffron },
  systemMsg: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: C.saffron + "11",
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    marginHorizontal: 20,
    borderWidth: 1,
    borderColor: C.saffron + "22",
  },
  systemMsgText: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 17 },
  msgRow: { flexDirection: "row", marginBottom: 10, alignItems: "flex-end", gap: 8 },
  msgRowMe: { flexDirection: "row-reverse" },
  msgAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.card2,
    alignItems: "center",
    justifyContent: "center",
  },
  msgAvatarText: { fontSize: 12, fontFamily: "Inter_700Bold", color: C.text },
  msgBubble: {
    maxWidth: "75%",
    borderRadius: 14,
    padding: 10,
    paddingHorizontal: 12,
  },
  msgBubbleMe: {
    backgroundColor: C.saffron,
    borderBottomRightRadius: 4,
  },
  msgBubbleThem: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: C.border,
  },
  paymentProofTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
  },
  paymentProofTagText: { fontSize: 10, fontFamily: "Inter_700Bold", color: C.saffron },
  msgText: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.text, lineHeight: 20 },
  msgTextMe: { color: "#000" },
  msgTime: { fontSize: 10, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 3, alignSelf: "flex-end" },
  msgTimeMe: { color: "#00000066" },
  actionArea: {
    backgroundColor: C.card,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
    gap: 10,
  },
  paymentInstructions: {
    backgroundColor: "#9945FF22",
    borderRadius: 10,
    padding: 10,
  },
  paymentInstTitle: { fontSize: 12, fontFamily: "Inter_700Bold", color: "#9945FF", marginBottom: 3 },
  paymentInstText: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.saffron,
    borderRadius: 12,
    padding: 14,
  },
  actionBtnText: { fontSize: 14, fontFamily: "Inter_700Bold", color: "#000" },
  completedRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 4 },
  completedText: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.emerald },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    padding: 12,
    backgroundColor: C.card,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  msgInput: {
    flex: 1,
    backgroundColor: C.background,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: C.border,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.saffron,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { backgroundColor: C.card2 },
  errorText: { textAlign: "center", fontSize: 14, color: C.textSecondary, marginTop: 40 },
});

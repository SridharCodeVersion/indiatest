import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Platform,
  Alert,
  Modal,
  TextInput,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useApp } from "@/context/AppContext";
import Colors from "@/constants/colors";

const C = Colors.dark;

const PAYMENT_METHODS = ["UPI", "IMPS", "NEFT", "Bank Transfer", "PhonePe", "Google Pay"];
const COINS_FOR_P2P = ["bitcoin", "ethereum", "bnb", "solana", "xrp", "dogecoin"];

function formatTime(date: Date): string {
  const now = new Date();
  const diff = (now.getTime() - date.getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function TrustBadge({ score }: { score: number }) {
  const color = score >= 4.8 ? C.emerald : score >= 4.5 ? C.saffron : C.textSecondary;
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 2 }]}>
      <Ionicons name="star" size={11} color={color} />
      <Text style={[{ fontSize: 11, fontFamily: "Inter_600SemiBold", color }]}>{score.toFixed(1)}</Text>
    </View>
  );
}

type P2PView = "all" | "mine";

export default function P2PScreen() {
  const insets = useSafeAreaInsets();
  const { prices, p2pTrades, createP2PTrade, wallets } = useApp();
  const [view, setView] = useState<P2PView>("all");
  const [tradeFilter, setTradeFilter] = useState<"all" | "buy" | "sell">("all");
  const [showCreate, setShowCreate] = useState(false);
  const [createType, setCreateType] = useState<"buy" | "sell">("sell");
  const [selectedCoin, setSelectedCoin] = useState("bitcoin");
  const [amount, setAmount] = useState("0.01");
  const [price, setPrice] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("UPI");

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const coin = prices[selectedCoin];
  const marketPrice = coin?.price ?? 0;
  const totalValue = parseFloat(amount || "0") * parseFloat(price || String(marketPrice));

  const visibleTrades = p2pTrades.filter((t) => {
    if (view === "mine" && !t.isMyTrade) return false;
    if (view === "all" && t.isMyTrade) return false;
    if (tradeFilter !== "all" && t.type !== tradeFilter) return false;
    return true;
  });

  const handleCreate = async () => {
    const amt = parseFloat(amount);
    const prc = parseFloat(price || String(marketPrice));
    if (isNaN(amt) || amt <= 0) {
      Alert.alert("Invalid Amount", "Enter a valid amount.");
      return;
    }
    const result = await createP2PTrade(createType, selectedCoin, amt, prc, paymentMethod);
    if (!result.success) {
      Alert.alert("Error", result.message);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowCreate(false);
    Alert.alert("Trade Created!", "Your P2P trade is now live in the marketplace.");
  };

  const statusColor = (status: string) => {
    if (status === "completed") return C.emerald;
    if (status === "cancelled") return C.red;
    if (status === "escrow_locked") return C.saffron;
    if (status === "payment_sent") return "#9945FF";
    return C.textSecondary;
  };

  const statusLabel = (status: string) => {
    const map: Record<string, string> = {
      open: "Open",
      pending: "Pending",
      escrow_locked: "Escrow Locked",
      payment_sent: "Payment Sent",
      payment_verified: "Payment Verified",
      completed: "Completed",
      cancelled: "Cancelled",
    };
    return map[status] ?? status;
  };

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>P2P Trading</Text>
          <Text style={styles.subtitle}>Escrow-protected trades</Text>
        </View>
        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setShowCreate(true);
          }}
        >
          <Ionicons name="add" size={20} color="#000" />
          <Text style={styles.createBtnText}>Create</Text>
        </TouchableOpacity>
      </View>

      {/* Escrow Banner */}
      <View style={styles.escrowBanner}>
        <Ionicons name="shield-checkmark" size={16} color={C.emerald} />
        <Text style={styles.escrowText}>All trades secured with BharatKrypto Escrow System</Text>
      </View>

      {/* View Toggle */}
      <View style={styles.viewToggle}>
        {(["all", "mine"] as P2PView[]).map((v) => (
          <TouchableOpacity
            key={v}
            style={[styles.viewBtn, view === v && styles.viewBtnActive]}
            onPress={() => setView(v)}
          >
            <Text style={[styles.viewBtnText, view === v && styles.viewBtnTextActive]}>
              {v === "all" ? "Marketplace" : "My Trades"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Trade Type Filter */}
      <View style={styles.filterRow}>
        {(["all", "buy", "sell"] as const).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterChip, tradeFilter === f && styles.filterChipActive]}
            onPress={() => setTradeFilter(f)}
          >
            <Text style={[styles.filterChipText, tradeFilter === f && styles.filterChipTextActive]}>
              {f === "all" ? "All" : f === "buy" ? "Buy Orders" : "Sell Orders"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={visibleTrades}
        keyExtractor={(item) => item.id}
        renderItem={({ item: trade }) => {
          const tradeCoin = prices[trade.coinId];
          const isBuy = trade.type === "buy";
          return (
            <TouchableOpacity
              style={styles.tradeCard}
              onPress={() => router.push({ pathname: "/p2p-trade/[id]", params: { id: trade.id } })}
            >
              <View style={styles.tradeCardHeader}>
                <View style={styles.tradeTypeRow}>
                  <View style={[styles.tradeTypeBadge, { backgroundColor: isBuy ? C.emerald + "22" : C.red + "22" }]}>
                    <Text style={[styles.tradeTypeBadgeText, { color: isBuy ? C.emerald : C.red }]}>
                      {isBuy ? "BUY" : "SELL"}
                    </Text>
                  </View>
                  <View style={[styles.coinBadge, { backgroundColor: (tradeCoin?.color ?? C.saffron) + "22" }]}>
                    <Text style={[styles.coinBadgeText, { color: tradeCoin?.color ?? C.saffron }]}>
                      {trade.coinSymbol}
                    </Text>
                  </View>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: statusColor(trade.status) + "22" }]}>
                  <View style={[styles.statusDot, { backgroundColor: statusColor(trade.status) }]} />
                  <Text style={[styles.statusText, { color: statusColor(trade.status) }]}>
                    {statusLabel(trade.status)}
                  </Text>
                </View>
              </View>

              <View style={styles.tradeAmounts}>
                <View>
                  <Text style={styles.tradeAmountLabel}>Amount</Text>
                  <Text style={styles.tradeAmountValue}>{trade.amount.toFixed(6)} {trade.coinSymbol}</Text>
                </View>
                <View style={styles.tradeDivider} />
                <View>
                  <Text style={styles.tradeAmountLabel}>Price/Unit</Text>
                  <Text style={styles.tradeAmountValue}>₹{trade.pricePerUnit.toLocaleString("en-IN")}</Text>
                </View>
                <View style={styles.tradeDivider} />
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.tradeAmountLabel}>Total</Text>
                  <Text style={[styles.tradeAmountValue, { color: C.saffron }]}>
                    ₹{trade.totalValue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                  </Text>
                </View>
              </View>

              <View style={styles.tradeFooter}>
                <View style={styles.traderInfo}>
                  <View style={styles.traderAvatar}>
                    <Text style={styles.traderAvatarText}>{trade.traderName[0]}</Text>
                  </View>
                  <View>
                    <Text style={styles.traderName}>{trade.traderName}</Text>
                    <Text style={styles.traderStats}>{trade.traderCompletedTrades} trades · {trade.traderSuccessRate}%</Text>
                  </View>
                  <TrustBadge score={trade.traderRating} />
                </View>
                <View style={styles.tradeMetaRight}>
                  <View style={styles.paymentChip}>
                    <Ionicons name="card" size={11} color={C.textMuted} />
                    <Text style={styles.paymentText}>{trade.paymentMethod}</Text>
                  </View>
                  <Text style={styles.tradeTime}>{formatTime(trade.createdAt)}</Text>
                </View>
              </View>

              {trade.escrowLocked && (
                <View style={styles.escrowIndicator}>
                  <Ionicons name="lock-closed" size={12} color={C.saffron} />
                  <Text style={styles.escrowIndicatorText}>Escrow Active</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="people" size={48} color={C.textMuted} />
            <Text style={styles.emptyTitle}>No trades found</Text>
            <Text style={styles.emptySubtitle}>Create a trade to get started</Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={() => setShowCreate(true)}>
              <Text style={styles.emptyBtnText}>Create Trade</Text>
            </TouchableOpacity>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      />

      {/* Create Trade Modal */}
      <Modal visible={showCreate} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create P2P Trade</Text>
              <TouchableOpacity onPress={() => setShowCreate(false)}>
                <Ionicons name="close" size={24} color={C.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Buy/Sell */}
              <View style={styles.createToggle}>
                {(["sell", "buy"] as const).map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.createTypeBtn, createType === t && (t === "sell" ? styles.sellActive : styles.buyActive)]}
                    onPress={() => setCreateType(t)}
                  >
                    <Text style={[styles.createTypeBtnText, createType === t && { color: "#fff" }]}>
                      {t === "sell" ? "I want to Sell" : "I want to Buy"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Coin */}
              <Text style={styles.modalLabel}>Cryptocurrency</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                {COINS_FOR_P2P.map((coinId) => {
                  const c = prices[coinId];
                  return (
                    <TouchableOpacity
                      key={coinId}
                      style={[styles.coinSelectChip, selectedCoin === coinId && styles.coinSelectActive]}
                      onPress={() => {
                        setSelectedCoin(coinId);
                        setPrice(String(Math.round(prices[coinId]?.price ?? 0)));
                      }}
                    >
                      <Text style={[styles.coinSelectText, selectedCoin === coinId && { color: C.saffron }]}>
                        {c?.symbol}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Amount */}
              <Text style={styles.modalLabel}>Amount ({coin?.symbol})</Text>
              <TextInput
                style={styles.modalInput}
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={C.textMuted}
              />

              {/* Price */}
              <Text style={styles.modalLabel}>Price per {coin?.symbol} (INR)</Text>
              <TextInput
                style={styles.modalInput}
                value={price || String(Math.round(marketPrice))}
                onChangeText={setPrice}
                keyboardType="numeric"
                placeholder={String(Math.round(marketPrice))}
                placeholderTextColor={C.textMuted}
              />
              <Text style={styles.marketPriceHint}>Market price: ₹{marketPrice.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>

              {totalValue > 0 && (
                <View style={styles.totalPreview}>
                  <Text style={styles.totalPreviewLabel}>Total Trade Value</Text>
                  <Text style={styles.totalPreviewVal}>₹{totalValue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
                </View>
              )}

              {/* Payment Method */}
              <Text style={styles.modalLabel}>Payment Method</Text>
              <View style={styles.paymentGrid}>
                {PAYMENT_METHODS.map((pm) => (
                  <TouchableOpacity
                    key={pm}
                    style={[styles.paymentOption, paymentMethod === pm && styles.paymentOptionActive]}
                    onPress={() => setPaymentMethod(pm)}
                  >
                    <Text style={[styles.paymentOptionText, paymentMethod === pm && { color: C.saffron }]}>{pm}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity style={styles.createConfirmBtn} onPress={handleCreate}>
                <Ionicons name="shield-checkmark" size={18} color="#000" />
                <Text style={styles.createConfirmText}>Create with Escrow Protection</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  title: { fontSize: 24, fontFamily: "Inter_700Bold", color: C.text },
  subtitle: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 2 },
  createBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.saffron,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  createBtnText: { fontSize: 14, fontFamily: "Inter_700Bold", color: "#000" },
  escrowBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.emerald + "15",
    borderRadius: 10,
    marginHorizontal: 16,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.emerald + "33",
  },
  escrowText: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.emerald, flex: 1 },
  viewToggle: {
    flexDirection: "row",
    backgroundColor: C.card,
    borderRadius: 12,
    padding: 3,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  viewBtn: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: 10 },
  viewBtnActive: { backgroundColor: C.saffron },
  viewBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  viewBtnTextActive: { color: "#000" },
  filterRow: { flexDirection: "row", gap: 8, paddingHorizontal: 16, marginBottom: 12 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  filterChipActive: { borderColor: C.saffron, backgroundColor: C.saffron + "22" },
  filterChipText: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary },
  filterChipTextActive: { color: C.saffron },
  tradeCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  tradeCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  tradeTypeRow: { flexDirection: "row", gap: 6 },
  tradeTypeBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  tradeTypeBadgeText: { fontSize: 11, fontFamily: "Inter_700Bold" },
  coinBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  coinBadgeText: { fontSize: 11, fontFamily: "Inter_700Bold" },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  tradeAmounts: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.background,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  tradeAmountLabel: { fontSize: 10, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 4 },
  tradeAmountValue: { fontSize: 13, fontFamily: "Inter_700Bold", color: C.text },
  tradeDivider: { flex: 1 },
  tradeFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  traderInfo: { flexDirection: "row", alignItems: "center", gap: 8 },
  traderAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.saffron + "33",
    alignItems: "center",
    justifyContent: "center",
  },
  traderAvatarText: { fontSize: 13, fontFamily: "Inter_700Bold", color: C.saffron },
  traderName: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.text },
  traderStats: { fontSize: 10, fontFamily: "Inter_400Regular", color: C.textSecondary },
  tradeMetaRight: { alignItems: "flex-end", gap: 4 },
  paymentChip: { flexDirection: "row", alignItems: "center", gap: 3 },
  paymentText: { fontSize: 11, fontFamily: "Inter_500Medium", color: C.textMuted },
  tradeTime: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted },
  escrowIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  escrowIndicatorText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: C.saffron },
  empty: { alignItems: "center", paddingTop: 60, gap: 8 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.text },
  emptySubtitle: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 8 },
  emptyBtn: { backgroundColor: C.saffron, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 10 },
  emptyBtnText: { fontSize: 14, fontFamily: "Inter_700Bold", color: "#000" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalContent: {
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "90%",
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text },
  createToggle: { flexDirection: "row", backgroundColor: C.background, borderRadius: 12, padding: 3, marginBottom: 20 },
  createTypeBtn: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 10 },
  sellActive: { backgroundColor: C.red },
  buyActive: { backgroundColor: C.emerald },
  createTypeBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  modalLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary, marginBottom: 8 },
  modalInput: {
    backgroundColor: C.background,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: C.border,
  },
  marketPriceHint: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginBottom: 16 },
  totalPreview: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: C.background,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  totalPreviewLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  totalPreviewVal: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.saffron },
  paymentGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 },
  paymentOption: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: C.background,
    borderWidth: 1,
    borderColor: C.border,
  },
  paymentOptionActive: { borderColor: C.saffron, backgroundColor: C.saffron + "22" },
  paymentOptionText: { fontSize: 13, fontFamily: "Inter_500Medium", color: C.textSecondary },
  coinSelectChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: C.background,
    borderWidth: 1,
    borderColor: C.border,
    marginRight: 8,
  },
  coinSelectActive: { borderColor: C.saffron },
  coinSelectText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  createConfirmBtn: {
    backgroundColor: C.saffron,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  createConfirmText: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#000" },
});

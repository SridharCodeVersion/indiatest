import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
  TextInput,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { MiniChart } from "@/components/MiniChart";
import { useApp } from "@/context/AppContext";
import Colors from "@/constants/colors";

const C = Colors.dark;

function formatPrice(price: number): string {
  if (price >= 100000) return `₹${(price / 100000).toFixed(2)}L`;
  if (price >= 1000) return `₹${price.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  if (price >= 1) return `₹${price.toFixed(2)}`;
  return `₹${price.toFixed(4)}`;
}

type TradeModalType = "buy" | "sell" | null;

export default function CoinDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { prices, wallets, executeTrade } = useApp();
  const [tradeModal, setTradeModal] = useState<TradeModalType>(null);
  const [amountInr, setAmountInr] = useState("5000");
  const [executing, setExecuting] = useState(false);

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const coin = prices[id as string];
  if (!coin) {
    return (
      <View style={[styles.container, { paddingTop: topInset }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={styles.errorText}>Coin not found</Text>
      </View>
    );
  }

  const isPositive = coin.change24h >= 0;
  const spotBalance = wallets.spot[id as string] ?? 0;
  const spotValue = spotBalance * coin.price;
  const amount = parseFloat(amountInr || "0");
  const coinAmount = amount / coin.price;
  const fee = amount * 0.002;
  const tds = amount * 0.01;

  const handleTrade = (type: "buy" | "sell") => {
    if (isNaN(amount) || amount < 100) {
      Alert.alert("Minimum ₹100", "Minimum order amount is ₹100");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setExecuting(true);
    setTimeout(() => {
      const result = executeTrade(id as string, type, amount);
      setExecuting(false);
      setTradeModal(null);
      if (result.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert("Success!", result.message);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert("Failed", result.message);
      }
    }, 600);
  };

  const TIMEFRAMES = ["1H", "24H", "7D", "30D", "1Y"];
  const [selectedTf, setSelectedTf] = useState("24H");

  const statsData = [
    { label: "24h High", value: formatPrice(coin.high24h) },
    { label: "24h Low", value: formatPrice(coin.low24h) },
    { label: "Volume 24H", value: `₹${(coin.volume24h / 1e9).toFixed(2)}B` },
    { label: "Market Cap", value: `₹${(coin.marketCap / 1e12).toFixed(2)}T` },
    { label: "Price Change", value: `${isPositive ? "+" : ""}${coin.change24h.toFixed(2)}%`, color: isPositive ? C.emerald : C.red },
    { label: "Your Holdings", value: `${spotBalance.toFixed(6)} ${coin.symbol}` },
  ];

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={C.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={[styles.coinIcon, { backgroundColor: coin.color + "22" }]}>
            <Text style={[styles.coinIconText, { color: coin.color }]}>{coin.symbol[0]}</Text>
          </View>
          <View>
            <Text style={styles.coinName}>{coin.name}</Text>
            <Text style={styles.coinSymbol}>{coin.symbol} / INR</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.backBtn}>
          <Ionicons name="star-outline" size={22} color={C.text} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
        {/* Price Section */}
        <View style={styles.priceSection}>
          <Text style={styles.priceText}>{formatPrice(coin.price)}</Text>
          <View style={[styles.changeBadge, { backgroundColor: isPositive ? C.emerald + "22" : C.red + "22" }]}>
            <Ionicons
              name={isPositive ? "trending-up" : "trending-down"}
              size={14}
              color={isPositive ? C.emerald : C.red}
            />
            <Text style={[styles.changeText, { color: isPositive ? C.emerald : C.red }]}>
              {isPositive ? "+" : ""}{coin.change24h.toFixed(2)}% (24h)
            </Text>
          </View>
        </View>

        {/* Chart */}
        <LinearGradient
          colors={[isPositive ? C.emerald + "22" : C.red + "22", "transparent"]}
          style={styles.chartContainer}
        >
          <View style={styles.timeframes}>
            {TIMEFRAMES.map((tf) => (
              <TouchableOpacity
                key={tf}
                style={[styles.tfBtn, selectedTf === tf && styles.tfBtnActive]}
                onPress={() => setSelectedTf(tf)}
              >
                <Text style={[styles.tfText, selectedTf === tf && styles.tfTextActive]}>{tf}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.chartWrapper}>
            <MiniChart data={coin.priceHistory} positive={isPositive} width={340} height={80} />
          </View>
          <View style={styles.rangeLabels}>
            <Text style={styles.rangeLabel}>{formatPrice(coin.low24h)}</Text>
            <Text style={styles.rangeLabel}>{formatPrice(coin.high24h)}</Text>
          </View>
        </LinearGradient>

        {/* Holdings Card */}
        {spotBalance > 0 && (
          <View style={styles.holdingsCard}>
            <View style={styles.holdingsLeft}>
              <Text style={styles.holdingsLabel}>Your {coin.symbol} Holdings</Text>
              <Text style={styles.holdingsAmount}>{spotBalance.toFixed(6)} {coin.symbol}</Text>
            </View>
            <View style={styles.holdingsRight}>
              <Text style={styles.holdingsValue}>{formatPrice(spotValue)}</Text>
              <Text style={[styles.holdingsPnl, { color: isPositive ? C.emerald : C.red }]}>
                {isPositive ? "+" : ""}{coin.change24h.toFixed(2)}%
              </Text>
            </View>
          </View>
        )}

        {/* Trade Buttons */}
        <View style={styles.tradeButtons}>
          <TouchableOpacity
            style={[styles.tradeBtn, { backgroundColor: C.emerald }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setTradeModal("buy");
            }}
          >
            <Ionicons name="arrow-down" size={18} color="#fff" />
            <Text style={styles.tradeBtnText}>Buy {coin.symbol}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tradeBtn, { backgroundColor: C.red }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setTradeModal("sell");
            }}
          >
            <Ionicons name="arrow-up" size={18} color="#fff" />
            <Text style={styles.tradeBtnText}>Sell {coin.symbol}</Text>
          </TouchableOpacity>
        </View>

        {/* Stats Grid */}
        <Text style={styles.statsTitle}>Market Statistics</Text>
        <View style={styles.statsGrid}>
          {statsData.map((stat) => (
            <View key={stat.label} style={styles.statCard}>
              <Text style={styles.statLabel}>{stat.label}</Text>
              <Text style={[styles.statValue, stat.color ? { color: stat.color } : {}]}>{stat.value}</Text>
            </View>
          ))}
        </View>

        {/* About Section */}
        <View style={styles.aboutCard}>
          <Text style={styles.aboutTitle}>About {coin.name}</Text>
          <Text style={styles.aboutText}>
            {coin.name} ({coin.symbol}) is a leading cryptocurrency trading on the BharatKrypto exchange.
            This is a simulated prototype — prices are virtual and update in real-time to demonstrate exchange functionality.
          </Text>
          <View style={styles.pairsList}>
            <Text style={styles.pairsLabel}>Available Pairs</Text>
            <View style={styles.pairsRow}>
              {[`${coin.symbol}/INR`, `${coin.symbol}/e₹`, `${coin.symbol}/USDT`].map((pair) => (
                <View key={pair} style={styles.pairChip}>
                  <Text style={styles.pairChipText}>{pair}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Trade Modal */}
      <Modal visible={tradeModal !== null} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {tradeModal === "buy" ? "Buy" : "Sell"} {coin.name}
              </Text>
              <TouchableOpacity onPress={() => setTradeModal(null)}>
                <Ionicons name="close" size={24} color={C.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalPrice}>@ {formatPrice(coin.price)}</Text>

            <Text style={styles.inputLabel}>Amount (INR)</Text>
            <View style={styles.inputWrapper}>
              <Text style={styles.inputPrefix}>₹</Text>
              <TextInput
                style={styles.input}
                value={amountInr}
                onChangeText={setAmountInr}
                keyboardType="numeric"
                placeholder="0.00"
                placeholderTextColor={C.textMuted}
              />
            </View>

            <View style={styles.quickAmounts}>
              {["1000", "5000", "10000", "25000"].map((a) => (
                <TouchableOpacity
                  key={a}
                  style={[styles.quickChip, amountInr === a && styles.quickChipActive]}
                  onPress={() => setAmountInr(a)}
                >
                  <Text style={[styles.quickText, amountInr === a && styles.quickTextActive]}>
                    ₹{parseInt(a).toLocaleString("en-IN")}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {amount > 0 && (
              <View style={styles.receiveRow}>
                <Text style={styles.receiveLabel}>
                  {tradeModal === "buy" ? "You receive" : "You pay"}
                </Text>
                <Text style={styles.receiveValue}>
                  {tradeModal === "buy" ? `${coinAmount.toFixed(6)} ${coin.symbol}` : `${(amount / coin.price).toFixed(6)} ${coin.symbol}`}
                </Text>
              </View>
            )}

            <View style={styles.feesRow}>
              <Text style={styles.feesText}>Fee: ₹{fee.toFixed(2)} | TDS: ₹{tds.toFixed(2)}</Text>
              {tradeModal === "buy" ? (
                <Text style={styles.balanceText}>INR: ₹{wallets.funding.inr.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
              ) : (
                <Text style={styles.balanceText}>{coin.symbol}: {spotBalance.toFixed(6)}</Text>
              )}
            </View>

            <TouchableOpacity
              style={[
                styles.confirmBtn,
                { backgroundColor: tradeModal === "buy" ? C.emerald : C.red },
                executing && { opacity: 0.6 },
              ]}
              onPress={() => handleTrade(tradeModal!)}
              disabled={executing}
            >
              <Text style={styles.confirmBtnText}>
                {executing ? "Processing..." : `Confirm ${tradeModal === "buy" ? "Purchase" : "Sale"}`}
              </Text>
            </TouchableOpacity>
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
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: { flexDirection: "row", alignItems: "center", gap: 10 },
  coinIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  coinIconText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  coinName: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.text },
  coinSymbol: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary },
  priceSection: { paddingHorizontal: 20, paddingBottom: 16, gap: 8 },
  priceText: { fontSize: 40, fontFamily: "Inter_700Bold", color: C.text },
  changeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: "flex-start",
  },
  changeText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  chartContainer: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  timeframes: { flexDirection: "row", gap: 4, marginBottom: 14 },
  tfBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "#ffffff11",
  },
  tfBtnActive: { backgroundColor: C.saffron },
  tfText: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary },
  tfTextActive: { color: "#000", fontFamily: "Inter_700Bold" },
  chartWrapper: { alignItems: "center", marginBottom: 8 },
  rangeLabels: { flexDirection: "row", justifyContent: "space-between" },
  rangeLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted },
  holdingsCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  holdingsLeft: {},
  holdingsLabel: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 4 },
  holdingsAmount: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.text },
  holdingsRight: { alignItems: "flex-end" },
  holdingsValue: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.saffron },
  holdingsPnl: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 4 },
  tradeButtons: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  tradeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    padding: 16,
  },
  tradeBtnText: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" },
  statsTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.text, paddingHorizontal: 16, marginBottom: 12 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16, gap: 10, marginBottom: 20 },
  statCard: {
    flex: 1,
    minWidth: "45%",
    backgroundColor: C.card,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: C.border,
  },
  statLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 6 },
  statValue: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.text },
  aboutCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  aboutTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 10 },
  aboutText: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 20, marginBottom: 14 },
  pairsList: {},
  pairsLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textMuted, marginBottom: 8 },
  pairsRow: { flexDirection: "row", gap: 8 },
  pairChip: {
    backgroundColor: C.background,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: C.border,
  },
  pairChipText: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary },
  errorText: { fontSize: 16, fontFamily: "Inter_400Regular", color: C.textSecondary, textAlign: "center", marginTop: 40 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalContent: {
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text },
  modalPrice: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 20 },
  inputLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary, marginBottom: 8 },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 12,
  },
  inputPrefix: { fontSize: 22, fontFamily: "Inter_700Bold", color: C.saffron, marginRight: 8 },
  input: { flex: 1, fontSize: 26, fontFamily: "Inter_700Bold", color: C.text, paddingVertical: 12 },
  quickAmounts: { flexDirection: "row", gap: 8, marginBottom: 16 },
  quickChip: {
    flex: 1,
    backgroundColor: C.background,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.border,
  },
  quickChipActive: { borderColor: C.saffron, backgroundColor: C.saffron + "22" },
  quickText: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary },
  quickTextActive: { color: C.saffron },
  receiveRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: C.background,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  receiveLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  receiveValue: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.saffron },
  feesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  feesText: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted },
  balanceText: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted },
  confirmBtn: {
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  confirmBtnText: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" },
});

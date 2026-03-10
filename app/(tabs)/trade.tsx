import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/context/AppContext";
import { MiniChart } from "@/components/MiniChart";
import Colors from "@/constants/colors";

const C = Colors.dark;

const COINS = ["bitcoin", "ethereum", "bnb", "solana", "xrp", "dogecoin", "tether", "erupee"];

function formatPrice(price: number): string {
  if (price >= 100000) return `₹${(price / 100000).toFixed(2)}L`;
  if (price >= 1000) return `₹${price.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  if (price >= 1) return `₹${price.toFixed(2)}`;
  return `₹${price.toFixed(4)}`;
}

export default function TradeScreen() {
  const insets = useSafeAreaInsets();
  const { prices, wallets, executeTrade } = useApp();
  const [selectedCoin, setSelectedCoin] = useState("bitcoin");
  const [tradeType, setTradeType] = useState<"buy" | "sell">("buy");
  const [amountInr, setAmountInr] = useState("5000");
  const [executing, setExecuting] = useState(false);

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const coin = prices[selectedCoin];
  const isPositive = (coin?.change24h ?? 0) >= 0;
  const coinAmount = coin ? parseFloat(amountInr || "0") / coin.price : 0;
  const fee = parseFloat(amountInr || "0") * 0.002;
  const tds = parseFloat(amountInr || "0") * 0.01;
  const tax = tradeType === "sell" ? parseFloat(amountInr || "0") * 0.3 * 0.05 : 0;
  const total = parseFloat(amountInr || "0") + (tradeType === "buy" ? fee + tds : 0);
  const netReceived = tradeType === "sell" ? parseFloat(amountInr || "0") - fee - tds - tax : coinAmount;

  const spotBalance = wallets.spot[selectedCoin] ?? 0;
  const spotValueInr = coin ? spotBalance * coin.price : 0;

  const quickAmounts = ["1000", "5000", "10000", "25000", "50000"];

  const handleTrade = async () => {
    const amt = parseFloat(amountInr);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert("Invalid Amount", "Enter a valid amount.");
      return;
    }
    if (amt < 100) {
      Alert.alert("Minimum Order", "Minimum order amount is ₹100.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setExecuting(true);

    setTimeout(() => {
      const result = executeTrade(selectedCoin, tradeType, amt);
      setExecuting(false);
      if (result.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(
          tradeType === "buy" ? "Order Filled!" : "Sold!",
          `${result.message}\n\nPlatform Fee: ₹${fee.toFixed(2)}\nTDS (1%): ₹${tds.toFixed(2)}${tradeType === "sell" ? `\nProfit Tax (30%): ₹${tax.toFixed(2)}` : ""}`,
          [{ text: "View Portfolio", onPress: () => router.push("/(tabs)/portfolio") }, { text: "Done" }]
        );
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert("Trade Failed", result.message);
      }
    }, 800);
  };

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Trade</Text>
        <TouchableOpacity
          style={styles.convertBtn}
          onPress={() => router.push("/convert")}
        >
          <Ionicons name="swap-horizontal" size={14} color={C.saffron} />
          <Text style={styles.convertBtnText}>Convert</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Coin Selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.coinScroll}>
          {COINS.map((coinId) => {
            const c = prices[coinId];
            if (!c) return null;
            return (
              <TouchableOpacity
                key={coinId}
                style={[styles.coinChip, selectedCoin === coinId && styles.coinChipActive]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedCoin(coinId);
                }}
              >
                <View style={[styles.coinChipDot, { backgroundColor: c.color }]} />
                <Text style={[styles.coinChipText, selectedCoin === coinId && styles.coinChipTextActive]}>
                  {c.symbol}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Selected Coin Card */}
        {coin && (
          <TouchableOpacity
            style={styles.coinCard}
            onPress={() => router.push({ pathname: "/coin/[id]", params: { id: selectedCoin } })}
          >
            <View style={styles.coinCardLeft}>
              <View style={[styles.coinIconLarge, { backgroundColor: coin.color + "22" }]}>
                <Text style={[styles.coinIconText, { color: coin.color }]}>{coin.symbol[0]}</Text>
              </View>
              <View>
                <Text style={styles.coinCardName}>{coin.name}</Text>
                <Text style={styles.coinCardSymbol}>{coin.symbol} / INR</Text>
              </View>
            </View>
            <View style={styles.coinCardRight}>
              <Text style={styles.coinCardPrice}>{formatPrice(coin.price)}</Text>
              <View style={[styles.changeBadge, { backgroundColor: isPositive ? C.emerald + "22" : C.red + "22" }]}>
                <Text style={[styles.changeText, { color: isPositive ? C.emerald : C.red }]}>
                  {isPositive ? "+" : ""}{coin.change24h.toFixed(2)}%
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        )}

        {/* Chart preview */}
        {coin && (
          <View style={styles.chartCard}>
            <View style={styles.chartRow}>
              <View>
                <Text style={styles.chartLabel}>24H Range</Text>
                <Text style={styles.chartRange}>
                  {formatPrice(coin.low24h)} – {formatPrice(coin.high24h)}
                </Text>
              </View>
              <MiniChart data={coin.priceHistory} positive={isPositive} width={100} height={40} />
            </View>
          </View>
        )}

        {/* Buy / Sell Toggle */}
        <View style={styles.tradeTypeToggle}>
          <TouchableOpacity
            style={[styles.tradeTypeBtn, tradeType === "buy" && styles.buyBtnActive]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setTradeType("buy");
            }}
          >
            <Text style={[styles.tradeTypeBtnText, tradeType === "buy" && styles.buyBtnTextActive]}>
              Buy
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tradeTypeBtn, tradeType === "sell" && styles.sellBtnActive]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setTradeType("sell");
            }}
          >
            <Text style={[styles.tradeTypeBtnText, tradeType === "sell" && styles.sellBtnTextActive]}>
              Sell
            </Text>
          </TouchableOpacity>
        </View>

        {/* Balance Display */}
        <View style={styles.balanceRow}>
          {tradeType === "buy" ? (
            <Text style={styles.balanceText}>
              Available: <Text style={styles.balanceVal}>₹{wallets.funding.inr.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
            </Text>
          ) : (
            <Text style={styles.balanceText}>
              Available:{" "}
              <Text style={styles.balanceVal}>
                {spotBalance.toFixed(6)} {coin?.symbol}
              </Text>{" "}
              ≈ {formatPrice(spotValueInr)}
            </Text>
          )}
        </View>

        {/* Amount Input */}
        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>Amount (INR)</Text>
          <View style={styles.inputWrapper}>
            <Text style={styles.inputCurrency}>₹</Text>
            <TextInput
              style={styles.input}
              value={amountInr}
              onChangeText={setAmountInr}
              keyboardType="numeric"
              placeholder="0.00"
              placeholderTextColor={C.textMuted}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickAmounts}>
            {quickAmounts.map((amt) => (
              <TouchableOpacity
                key={amt}
                style={[styles.quickChip, amountInr === amt && styles.quickChipActive]}
                onPress={() => setAmountInr(amt)}
              >
                <Text style={[styles.quickChipText, amountInr === amt && styles.quickChipTextActive]}>
                  ₹{parseInt(amt).toLocaleString("en-IN")}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* You will receive */}
        {coin && parseFloat(amountInr || "0") > 0 && (
          <View style={styles.receiveCard}>
            <Text style={styles.receiveLabel}>You will {tradeType === "buy" ? "receive" : "get"}</Text>
            <Text style={styles.receiveValue}>
              {tradeType === "buy"
                ? `${coinAmount.toFixed(6)} ${coin.symbol}`
                : `₹${netReceived.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}
            </Text>
          </View>
        )}

        {/* Tax Breakdown */}
        {parseFloat(amountInr || "0") > 0 && (
          <View style={styles.taxCard}>
            <Text style={styles.taxTitle}>Transaction Breakdown</Text>
            <View style={styles.taxRow}>
              <Text style={styles.taxLabel}>Trade Amount</Text>
              <Text style={styles.taxVal}>₹{parseFloat(amountInr).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</Text>
            </View>
            <View style={styles.taxRow}>
              <Text style={styles.taxLabel}>Platform Fee (0.2%)</Text>
              <Text style={styles.taxVal}>₹{fee.toFixed(2)}</Text>
            </View>
            <View style={styles.taxRow}>
              <Text style={styles.taxLabel}>TDS (1%)</Text>
              <Text style={styles.taxVal}>₹{tds.toFixed(2)}</Text>
            </View>
            {tradeType === "sell" && (
              <View style={styles.taxRow}>
                <Text style={styles.taxLabel}>Profit Tax (30% est.)</Text>
                <Text style={[styles.taxVal, { color: C.red }]}>₹{tax.toFixed(2)}</Text>
              </View>
            )}
            <View style={[styles.taxRow, styles.taxTotalRow]}>
              <Text style={styles.taxTotalLabel}>
                {tradeType === "buy" ? "Total Cost" : "Net Received"}
              </Text>
              <Text style={styles.taxTotalVal}>
                {tradeType === "buy"
                  ? `₹${total.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
                  : `₹${netReceived.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}
              </Text>
            </View>
          </View>
        )}

        {/* Execute Button */}
        <TouchableOpacity
          style={[styles.executeBtn, { backgroundColor: tradeType === "buy" ? C.emerald : C.red }, executing && { opacity: 0.7 }]}
          onPress={handleTrade}
          disabled={executing}
        >
          <Text style={styles.executeBtnText}>
            {executing ? "Processing..." : `${tradeType === "buy" ? "Buy" : "Sell"} ${coin?.symbol ?? ""}`}
          </Text>
        </TouchableOpacity>

        {/* Risk Warning */}
        <View style={styles.riskWarn}>
          <Ionicons name="information-circle" size={14} color={C.textMuted} />
          <Text style={styles.riskText}>
            This is a simulated exchange. No real money involved. Tax rates per Indian IT Act.
          </Text>
        </View>
      </ScrollView>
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
  convertBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.card,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: C.saffron + "44",
  },
  convertBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.saffron },
  coinScroll: { paddingLeft: 16, marginBottom: 12 },
  coinChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.card,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: C.border,
  },
  coinChipActive: { borderColor: C.saffron, backgroundColor: C.saffron + "22" },
  coinChipDot: { width: 8, height: 8, borderRadius: 4 },
  coinChipText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  coinChipTextActive: { color: C.saffron },
  coinCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  coinCardLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  coinIconLarge: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  coinIconText: { fontSize: 18, fontFamily: "Inter_700Bold" },
  coinCardName: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.text },
  coinCardSymbol: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary },
  coinCardRight: { alignItems: "flex-end" },
  coinCardPrice: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 4 },
  changeBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  changeText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  chartCard: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  chartRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  chartLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 4 },
  chartRange: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text },
  tradeTypeToggle: {
    flexDirection: "row",
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 4,
    marginHorizontal: 16,
    marginBottom: 14,
  },
  tradeTypeBtn: { flex: 1, paddingVertical: 12, alignItems: "center", borderRadius: 11 },
  buyBtnActive: { backgroundColor: C.emerald },
  sellBtnActive: { backgroundColor: C.red },
  tradeTypeBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  buyBtnTextActive: { color: "#fff" },
  sellBtnTextActive: { color: "#fff" },
  balanceRow: { paddingHorizontal: 16, marginBottom: 12 },
  balanceText: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary },
  balanceVal: { fontFamily: "Inter_600SemiBold", color: C.text },
  inputSection: { paddingHorizontal: 16, marginBottom: 14 },
  inputLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary, marginBottom: 8 },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.card,
    borderRadius: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 10,
  },
  inputCurrency: { fontSize: 20, fontFamily: "Inter_700Bold", color: C.saffron, marginRight: 8 },
  input: { flex: 1, fontSize: 28, fontFamily: "Inter_700Bold", color: C.text, paddingVertical: 14 },
  quickAmounts: {},
  quickChip: {
    backgroundColor: C.card,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginRight: 8,
    borderWidth: 1,
    borderColor: C.border,
  },
  quickChipActive: { borderColor: C.saffron, backgroundColor: C.saffron + "22" },
  quickChipText: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary },
  quickChipTextActive: { color: C.saffron },
  receiveCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: C.card2,
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  receiveLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  receiveValue: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.saffron },
  taxCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  taxTitle: { fontSize: 13, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 12 },
  taxRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  taxLabel: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary },
  taxVal: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.text },
  taxTotalRow: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    marginTop: 4,
    paddingTop: 10,
    marginBottom: 0,
  },
  taxTotalLabel: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.text },
  taxTotalVal: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.saffron },
  executeBtn: {
    borderRadius: 16,
    padding: 18,
    marginHorizontal: 16,
    alignItems: "center",
    marginBottom: 12,
  },
  executeBtnText: { fontSize: 17, fontFamily: "Inter_700Bold", color: "#fff" },
  riskWarn: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  riskText: { flex: 1, fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, lineHeight: 16 },
});

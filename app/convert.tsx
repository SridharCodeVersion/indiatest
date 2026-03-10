import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
  Alert,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useApp } from "@/context/AppContext";
import Colors from "@/constants/colors";

const C = Colors.dark;

const COINS = ["bitcoin", "ethereum", "bnb", "solana", "xrp", "dogecoin", "tether", "erupee"];

function formatPrice(price: number): string {
  if (price >= 100000) return `₹${(price / 100000).toFixed(2)}L`;
  if (price >= 1000) return `₹${price.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  if (price >= 1) return `₹${price.toFixed(2)}`;
  return `₹${price.toFixed(4)}`;
}

export default function ConvertScreen() {
  const insets = useSafeAreaInsets();
  const { prices, wallets, convertCrypto } = useApp();
  const [fromCoin, setFromCoin] = useState("bitcoin");
  const [toCoin, setToCoin] = useState("ethereum");
  const [amount, setAmount] = useState("0.001");
  const [converting, setConverting] = useState(false);
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const from = prices[fromCoin];
  const to = prices[toCoin];
  const fromBalance = wallets.spot[fromCoin] ?? 0;
  const fromValueInr = parseFloat(amount || "0") * (from?.price ?? 0);
  const fee = fromValueInr * 0.001;
  const toAmount = to ? (fromValueInr - fee) / to.price : 0;

  const handleSwap = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const temp = fromCoin;
    setFromCoin(toCoin);
    setToCoin(temp);
  };

  const handleConvert = () => {
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert("Invalid Amount", "Enter a valid amount.");
      return;
    }
    if (fromCoin === toCoin) {
      Alert.alert("Same Coin", "From and To coins must be different.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setConverting(true);
    setTimeout(() => {
      const result = convertCrypto(fromCoin, toCoin, amt);
      setConverting(false);
      if (result.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(
          "Conversion Complete!",
          `${result.message}\n\nConversion Fee: ₹${fee.toFixed(2)} (0.1%)`,
          [{ text: "Done", onPress: () => router.back() }]
        );
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert("Failed", result.message);
      }
    }, 800);
  };

  const CoinPicker = ({
    visible,
    onClose,
    onSelect,
    exclude,
  }: {
    visible: boolean;
    onClose: () => void;
    onSelect: (id: string) => void;
    exclude: string;
  }) => (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.pickerOverlay}>
        <View style={styles.pickerContent}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>Select Coin</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={C.textSecondary} />
            </TouchableOpacity>
          </View>
          <ScrollView>
            {COINS.filter((c) => c !== exclude).map((coinId) => {
              const c = prices[coinId];
              const bal = wallets.spot[coinId] ?? 0;
              return (
                <TouchableOpacity
                  key={coinId}
                  style={styles.pickerItem}
                  onPress={() => {
                    onSelect(coinId);
                    onClose();
                  }}
                >
                  <View style={[styles.pickerIcon, { backgroundColor: (c?.color ?? C.saffron) + "22" }]}>
                    <Text style={[styles.pickerIconText, { color: c?.color ?? C.saffron }]}>{c?.symbol[0]}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickerName}>{c?.name}</Text>
                    <Text style={styles.pickerBal}>{bal.toFixed(6)} {c?.symbol}</Text>
                  </View>
                  <Text style={styles.pickerPrice}>{c ? formatPrice(c.price) : ""}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  const POPULAR_PAIRS = [
    { from: "bitcoin", to: "erupee", label: "BTC → e₹" },
    { from: "ethereum", to: "bitcoin", label: "ETH → BTC" },
    { from: "solana", to: "tether", label: "SOL → USDT" },
    { from: "dogecoin", to: "tether", label: "DOGE → USDT" },
    { from: "bnb", to: "ethereum", label: "BNB → ETH" },
    { from: "xrp", to: "erupee", label: "XRP → e₹" },
  ];

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Convert</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Popular Pairs */}
        <Text style={styles.sectionLabel}>Popular Pairs</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pairsScroll}>
          {POPULAR_PAIRS.map((p) => (
            <TouchableOpacity
              key={p.label}
              style={[
                styles.pairChip,
                fromCoin === p.from && toCoin === p.to && styles.pairChipActive,
              ]}
              onPress={() => {
                setFromCoin(p.from);
                setToCoin(p.to);
              }}
            >
              <Text style={[styles.pairChipText, fromCoin === p.from && toCoin === p.to && styles.pairChipTextActive]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Conversion Card */}
        <View style={styles.convCard}>
          {/* From */}
          <View style={styles.convSection}>
            <Text style={styles.convLabel}>From</Text>
            <TouchableOpacity
              style={styles.coinSelector}
              onPress={() => setShowFromPicker(true)}
            >
              <View style={[styles.selectorIcon, { backgroundColor: (from?.color ?? C.saffron) + "22" }]}>
                <Text style={[styles.selectorIconText, { color: from?.color ?? C.saffron }]}>{from?.symbol[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.selectorName}>{from?.name}</Text>
                <Text style={styles.selectorBal}>
                  Balance: {fromBalance.toFixed(6)} {from?.symbol}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={20} color={C.textSecondary} />
            </TouchableOpacity>

            <TextInput
              style={styles.amountInput}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="0.000000"
              placeholderTextColor={C.textMuted}
            />

            <View style={styles.maxRow}>
              <Text style={styles.inrEquiv}>≈ {from ? formatPrice(fromValueInr) : "₹0"}</Text>
              <TouchableOpacity
                onPress={() => setAmount(fromBalance.toFixed(6))}
                style={styles.maxBtn}
              >
                <Text style={styles.maxBtnText}>MAX</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Swap Button */}
          <TouchableOpacity style={styles.swapBtn} onPress={handleSwap}>
            <Ionicons name="swap-vertical" size={22} color={C.saffron} />
          </TouchableOpacity>

          {/* To */}
          <View style={styles.convSection}>
            <Text style={styles.convLabel}>To</Text>
            <TouchableOpacity
              style={styles.coinSelector}
              onPress={() => setShowToPicker(true)}
            >
              <View style={[styles.selectorIcon, { backgroundColor: (to?.color ?? C.emerald) + "22" }]}>
                <Text style={[styles.selectorIconText, { color: to?.color ?? C.emerald }]}>{to?.symbol[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.selectorName}>{to?.name}</Text>
                <Text style={styles.selectorBal}>{to?.symbol} / INR</Text>
              </View>
              <Ionicons name="chevron-down" size={20} color={C.textSecondary} />
            </TouchableOpacity>

            <View style={styles.receiveBox}>
              <Text style={styles.receiveAmount}>
                {toAmount > 0 ? toAmount.toFixed(6) : "0.000000"}
              </Text>
              <Text style={styles.receiveSymbol}>{to?.symbol}</Text>
            </View>
            <Text style={styles.receiveInr}>≈ {to ? formatPrice(toAmount * to.price) : "₹0"}</Text>
          </View>
        </View>

        {/* Rate & Fees */}
        {from && to && parseFloat(amount) > 0 && (
          <View style={styles.rateCard}>
            <View style={styles.rateRow}>
              <Text style={styles.rateLabel}>Exchange Rate</Text>
              <Text style={styles.rateVal}>1 {from.symbol} = {(from.price / to.price).toFixed(6)} {to.symbol}</Text>
            </View>
            <View style={styles.rateRow}>
              <Text style={styles.rateLabel}>Conversion Fee (0.1%)</Text>
              <Text style={styles.rateVal}>₹{fee.toFixed(2)}</Text>
            </View>
            <View style={styles.rateRow}>
              <Text style={styles.rateLabel}>You Send</Text>
              <Text style={styles.rateVal}>{amount} {from.symbol}</Text>
            </View>
            <View style={[styles.rateRow, styles.rateTotalRow]}>
              <Text style={styles.rateTotalLabel}>You Receive</Text>
              <Text style={styles.rateTotalVal}>{toAmount.toFixed(6)} {to?.symbol}</Text>
            </View>
          </View>
        )}

        {/* Convert Button */}
        <TouchableOpacity
          style={[styles.convertBtn, converting && { opacity: 0.7 }]}
          onPress={handleConvert}
          disabled={converting}
        >
          <Ionicons name="swap-horizontal" size={20} color="#000" />
          <Text style={styles.convertBtnText}>
            {converting ? "Converting..." : `Convert ${from?.symbol} to ${to?.symbol}`}
          </Text>
        </TouchableOpacity>

        {/* Info */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={16} color={C.saffron} />
          <Text style={styles.infoText}>
            Conversions use best available market price. 0.1% fee applies. No TDS on crypto-to-crypto conversions.
          </Text>
        </View>
      </ScrollView>

      <CoinPicker
        visible={showFromPicker}
        onClose={() => setShowFromPicker(false)}
        onSelect={setFromCoin}
        exclude={toCoin}
      />
      <CoinPicker
        visible={showToPicker}
        onClose={() => setShowToPicker(false)}
        onSelect={setToCoin}
        exclude={fromCoin}
      />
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
  title: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text },
  sectionLabel: { fontSize: 13, fontFamily: "Inter_500Medium", color: C.textSecondary, paddingHorizontal: 16, marginBottom: 10 },
  pairsScroll: { paddingLeft: 16, marginBottom: 16 },
  pairChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: C.card,
    marginRight: 8,
    borderWidth: 1,
    borderColor: C.border,
  },
  pairChipActive: { borderColor: C.saffron, backgroundColor: C.saffron + "22" },
  pairChipText: { fontSize: 13, fontFamily: "Inter_500Medium", color: C.textSecondary },
  pairChipTextActive: { color: C.saffron },
  convCard: {
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
    position: "relative",
  },
  convSection: { marginBottom: 8 },
  convLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary, marginBottom: 10 },
  coinSelector: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.background,
    borderRadius: 12,
    padding: 12,
    gap: 10,
    marginBottom: 12,
  },
  selectorIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  selectorIconText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  selectorName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text },
  selectorBal: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 2 },
  amountInput: {
    backgroundColor: C.background,
    borderRadius: 12,
    padding: 14,
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: C.text,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 8,
  },
  maxRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  inrEquiv: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  maxBtn: {
    backgroundColor: C.saffron + "22",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: C.saffron + "44",
  },
  maxBtnText: { fontSize: 12, fontFamily: "Inter_700Bold", color: C.saffron },
  swapBtn: {
    alignSelf: "center",
    backgroundColor: C.saffron + "22",
    borderRadius: 20,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 12,
    borderWidth: 2,
    borderColor: C.saffron + "44",
  },
  receiveBox: {
    flexDirection: "row",
    alignItems: "baseline",
    backgroundColor: C.background,
    borderRadius: 12,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: C.emerald + "44",
    marginBottom: 6,
  },
  receiveAmount: { fontSize: 22, fontFamily: "Inter_700Bold", color: C.emerald },
  receiveSymbol: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  receiveInr: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, paddingLeft: 4 },
  rateCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  rateRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  rateLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  rateVal: { fontSize: 13, fontFamily: "Inter_500Medium", color: C.text },
  rateTotalRow: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 12,
    marginTop: 4,
    marginBottom: 0,
  },
  rateTotalLabel: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.text },
  rateTotalVal: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.emerald },
  convertBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.saffron,
    borderRadius: 16,
    padding: 18,
    marginHorizontal: 16,
    marginBottom: 14,
  },
  convertBtnText: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#000" },
  infoCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 16,
  },
  infoText: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, lineHeight: 18 },
  pickerOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  pickerContent: {
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "70%",
    paddingBottom: 40,
  },
  pickerHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  pickerTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text },
  pickerItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
    borderRadius: 12,
    marginBottom: 4,
    backgroundColor: C.background,
  },
  pickerIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  pickerIconText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  pickerName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text },
  pickerBal: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 2 },
  pickerPrice: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text },
});

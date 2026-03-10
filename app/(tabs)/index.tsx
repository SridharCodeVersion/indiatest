import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  RefreshControl,
  Alert,
  TextInput,
  Modal,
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

const WATCHLIST = ["bitcoin", "ethereum", "bnb", "solana", "xrp", "dogecoin"];

function formatINR(value: number): string {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(2)}K`;
  return `₹${value.toFixed(2)}`;
}

function formatCoinPrice(price: number): string {
  if (price >= 100000) return `₹${(price / 100000).toFixed(2)}L`;
  if (price >= 1000) return `₹${price.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  if (price >= 1) return `₹${price.toFixed(2)}`;
  return `₹${price.toFixed(4)}`;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { prices, wallets, totalPortfolioValue, portfolioChange24h, addFunds } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const [showAddFunds, setShowAddFunds] = useState(false);
  const [fundAmount, setFundAmount] = useState("10000");

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : 0;

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 1000);
  };

  const handleAddFunds = () => {
    const amount = parseFloat(fundAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid amount.");
      return;
    }
    addFunds(amount);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowAddFunds(false);
    Alert.alert("Funds Added!", `₹${amount.toLocaleString("en-IN")} added to your wallet.`);
  };

  const portfolioIsPositive = portfolioChange24h >= 0;

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomInset + 100 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.saffron} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>BharatKrypto</Text>
            <Text style={styles.subGreeting}>India's Digital Exchange</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => router.push("/wallet")}
            >
              <Ionicons name="qr-code-outline" size={22} color={C.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn}>
              <Ionicons name="notifications-outline" size={22} color={C.text} />
              <View style={styles.notifDot} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Portfolio Card */}
        <LinearGradient
          colors={["#1A2332", "#0D1B2A"]}
          style={styles.portfolioCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.portfolioHeader}>
            <Text style={styles.portfolioLabel}>Estimated Portfolio</Text>
            <View style={styles.portfolioChangeBadge}>
              <Ionicons
                name={portfolioIsPositive ? "arrow-up" : "arrow-down"}
                size={10}
                color={portfolioIsPositive ? C.emerald : C.red}
              />
              <Text style={[styles.portfolioChangePct, { color: portfolioIsPositive ? C.emerald : C.red }]}>
                {Math.abs(portfolioChange24h).toFixed(2)}%
              </Text>
            </View>
          </View>
          <Text style={styles.portfolioValue}>
            {totalPortfolioValue >= 100000
              ? `₹${(totalPortfolioValue / 100000).toFixed(2)}L`
              : `₹${totalPortfolioValue.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}
          </Text>
          <Text style={[styles.portfolioChange24h, { color: portfolioIsPositive ? C.emerald : C.red }]}>
            {portfolioIsPositive ? "+" : ""}
            {formatINR(Math.abs((portfolioChange24h / 100) * totalPortfolioValue))} today
          </Text>

          {/* Quick stats row */}
          <View style={styles.walletRow}>
            <View style={styles.walletStat}>
              <Text style={styles.walletStatLabel}>INR Balance</Text>
              <Text style={styles.walletStatValue}>₹{wallets.funding.inr.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
            </View>
            <View style={styles.walletDivider} />
            <View style={styles.walletStat}>
              <Text style={styles.walletStatLabel}>e₹ Balance</Text>
              <Text style={styles.walletStatValue}>e₹{wallets.funding.erupee.toLocaleString("en-IN")}</Text>
            </View>
            <View style={styles.walletDivider} />
            <View style={styles.walletStat}>
              <Text style={styles.walletStatLabel}>Futures</Text>
              <Text style={styles.walletStatValue}>₹{wallets.futures.balance.toLocaleString("en-IN")}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Quick Actions */}
        <View style={styles.actionsRow}>
          {[
            { label: "Add Funds", icon: "add-circle", color: C.saffron, action: () => setShowAddFunds(true) },
            { label: "Convert", icon: "swap-horizontal", color: "#627EEA", action: () => router.push("/convert") },
            { label: "Wallet", icon: "wallet", color: C.emerald, action: () => router.push("/wallet") },
            { label: "P2P", icon: "people", color: "#9945FF", action: () => router.push("/(tabs)/p2p") },
          ].map((a) => (
            <TouchableOpacity
              key={a.label}
              style={styles.actionBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                a.action();
              }}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: a.color + "22" }]}>
                <Ionicons name={a.icon as any} size={22} color={a.color} />
              </View>
              <Text style={styles.actionLabel}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Watchlist */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Watchlist</Text>
          <TouchableOpacity onPress={() => router.push("/(tabs)/markets")}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>

        {WATCHLIST.map((coinId) => {
          const coin = prices[coinId];
          if (!coin) return null;
          const isPos = coin.change24h >= 0;
          return (
            <TouchableOpacity
              key={coinId}
              style={styles.coinRow}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push({ pathname: "/coin/[id]", params: { id: coinId } });
              }}
            >
              <View style={[styles.coinIcon, { backgroundColor: coin.color + "22" }]}>
                <Text style={[styles.coinIconText, { color: coin.color }]}>{coin.symbol[0]}</Text>
              </View>
              <View style={styles.coinInfo}>
                <Text style={styles.coinName}>{coin.name}</Text>
                <Text style={styles.coinSymbol}>{coin.symbol}</Text>
              </View>
              <MiniChart data={coin.priceHistory} positive={isPos} width={70} height={28} />
              <View style={styles.coinPriceCol}>
                <Text style={styles.coinPrice}>{formatCoinPrice(coin.price)}</Text>
                <View style={[styles.changeBadge, { backgroundColor: isPos ? C.emerald + "22" : C.red + "22" }]}>
                  <Text style={[styles.changeText, { color: isPos ? C.emerald : C.red }]}>
                    {isPos ? "+" : ""}
                    {coin.change24h.toFixed(2)}%
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        {/* Market Summary */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Market Pulse</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pulseScroll}>
          {["bitcoin", "ethereum", "solana", "bnb"].map((coinId) => {
            const coin = prices[coinId];
            if (!coin) return null;
            const isPos = coin.change24h >= 0;
            return (
              <TouchableOpacity
                key={coinId}
                style={styles.pulseCard}
                onPress={() => router.push({ pathname: "/coin/[id]", params: { id: coinId } })}
              >
                <View style={[styles.pulseIcon, { backgroundColor: coin.color + "33" }]}>
                  <Text style={[styles.pulseIconText, { color: coin.color }]}>{coin.symbol}</Text>
                </View>
                <Text style={styles.pulseName}>{coin.name}</Text>
                <Text style={styles.pulsePrice}>{formatCoinPrice(coin.price)}</Text>
                <Text style={[styles.pulseChange, { color: isPos ? C.emerald : C.red }]}>
                  {isPos ? "+" : ""}{coin.change24h.toFixed(2)}%
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </ScrollView>

      {/* Add Funds Modal */}
      <Modal visible={showAddFunds} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Funds</Text>
            <Text style={styles.modalSubtitle}>Add simulated INR to your funding wallet</Text>
            <View style={styles.amountRow}>
              {["5000", "10000", "25000", "50000"].map((amt) => (
                <TouchableOpacity
                  key={amt}
                  style={[styles.amountChip, fundAmount === amt && styles.amountChipActive]}
                  onPress={() => setFundAmount(amt)}
                >
                  <Text style={[styles.amountChipText, fundAmount === amt && styles.amountChipTextActive]}>
                    ₹{parseInt(amt).toLocaleString("en-IN")}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.amountInput}
              value={fundAmount}
              onChangeText={setFundAmount}
              keyboardType="numeric"
              placeholder="Enter amount"
              placeholderTextColor={C.textMuted}
            />
            <TouchableOpacity style={styles.confirmBtn} onPress={handleAddFunds}>
              <Text style={styles.confirmBtnText}>Add Funds</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowAddFunds(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
  },
  greeting: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: C.saffron,
    letterSpacing: 0.5,
  },
  subGreeting: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginTop: 2,
  },
  headerActions: { flexDirection: "row", gap: 8 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
  },
  notifDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.saffron,
  },
  portfolioCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#1F2937",
  },
  portfolioHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  portfolioLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  portfolioChangeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: C.card,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  portfolioChangePct: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  portfolioValue: {
    fontSize: 36,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 4,
  },
  portfolioChange24h: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 20 },
  walletRow: { flexDirection: "row", alignItems: "center", backgroundColor: "#ffffff0a", borderRadius: 12, padding: 12 },
  walletStat: { flex: 1, alignItems: "center" },
  walletStatLabel: { fontSize: 10, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 4 },
  walletStatValue: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text },
  walletDivider: { width: 1, height: 30, backgroundColor: "#ffffff15" },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  actionBtn: { alignItems: "center", flex: 1 },
  actionIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  actionLabel: { fontSize: 11, fontFamily: "Inter_500Medium", color: C.textSecondary },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.text },
  seeAll: { fontSize: 13, fontFamily: "Inter_500Medium", color: C.saffron },
  coinRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    gap: 12,
  },
  coinIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  coinIconText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  coinInfo: { flex: 1 },
  coinName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text },
  coinSymbol: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 2 },
  coinPriceCol: { alignItems: "flex-end" },
  coinPrice: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text, marginBottom: 4 },
  changeBadge: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  changeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  pulseScroll: { marginBottom: 24 },
  pulseCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    marginRight: 10,
    width: 130,
    borderWidth: 1,
    borderColor: "#1F2937",
  },
  pulseIcon: {
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: "flex-start",
    marginBottom: 10,
  },
  pulseIconText: { fontSize: 11, fontFamily: "Inter_700Bold" },
  pulseName: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 6 },
  pulsePrice: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 4 },
  pulseChange: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 6 },
  modalSubtitle: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 20 },
  amountRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  amountChip: {
    flex: 1,
    backgroundColor: C.background,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.border,
  },
  amountChipActive: { backgroundColor: C.saffron + "22", borderColor: C.saffron },
  amountChipText: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary },
  amountChipTextActive: { color: C.saffron },
  amountInput: {
    backgroundColor: C.background,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  confirmBtn: {
    backgroundColor: C.saffron,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    marginBottom: 10,
  },
  confirmBtnText: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#000" },
  cancelBtn: { alignItems: "center", padding: 10 },
  cancelBtnText: { fontSize: 14, fontFamily: "Inter_500Medium", color: C.textSecondary },
});

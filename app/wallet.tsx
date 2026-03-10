import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/context/AppContext";
import Colors from "@/constants/colors";

const C = Colors.dark;

function formatINR(v: number) {
  if (v >= 100000) return `₹${(v / 100000).toFixed(2)}L`;
  if (v >= 1000) return `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  return `₹${v.toFixed(2)}`;
}

function formatCoinPrice(price: number): string {
  if (price >= 100000) return `₹${(price / 100000).toFixed(2)}L`;
  if (price >= 1000) return `₹${price.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  if (price >= 1) return `₹${price.toFixed(2)}`;
  return `₹${price.toFixed(4)}`;
}

export default function WalletScreen() {
  const insets = useSafeAreaInsets();
  const { wallets, prices, totalPortfolioValue, addFunds } = useApp();
  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const spotValue = Object.entries(wallets.spot).reduce((acc, [id, amt]) => {
    return acc + (prices[id]?.price ?? 0) * amt;
  }, 0);

  const handleDeposit = () => {
    Alert.alert(
      "Deposit Funds",
      "This is a simulated exchange. Adding ₹50,000 to your Funding Wallet.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Add ₹50,000",
          onPress: () => {
            addFunds(50000);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert("Done!", "₹50,000 added to your wallet.");
          },
        },
      ]
    );
  };

  const holdingsList = Object.entries(wallets.spot)
    .map(([coinId, amount]) => {
      const coin = prices[coinId];
      if (!coin || amount <= 0.0000001) return null;
      return { coinId, coin, amount, value: amount * coin.price };
    })
    .filter(Boolean)
    .sort((a, b) => b!.value - a!.value) as NonNullable<{
    coinId: string;
    coin: (typeof prices)[string];
    amount: number;
    value: number;
  }>[];

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={styles.title}>My Wallets</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Total Value */}
        <LinearGradient
          colors={["#1A2332", "#0D1B2A"]}
          style={styles.totalCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Text style={styles.totalLabel}>Total Wallet Value</Text>
          <Text style={styles.totalValue}>{formatINR(totalPortfolioValue)}</Text>
          <View style={styles.actionsBtnRow}>
            <TouchableOpacity style={styles.walletAction} onPress={handleDeposit}>
              <Ionicons name="arrow-down-circle" size={18} color="#000" />
              <Text style={styles.walletActionText}>Deposit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.walletAction, { backgroundColor: "#ffffff22" }]}
              onPress={() => Alert.alert("Withdraw", "Withdrawal available in production. This is a simulation.")}
            >
              <Ionicons name="arrow-up-circle" size={18} color={C.text} />
              <Text style={[styles.walletActionText, { color: C.text }]}>Withdraw</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.walletAction, { backgroundColor: "#627EEA33" }]}
              onPress={() => router.push("/convert")}
            >
              <Ionicons name="swap-horizontal" size={18} color="#627EEA" />
              <Text style={[styles.walletActionText, { color: "#627EEA" }]}>Convert</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Funding Wallet */}
        <Text style={styles.sectionTitle}>Funding Wallet</Text>
        <View style={styles.walletCard}>
          <View style={styles.walletRow}>
            <View style={[styles.walletIcon, { backgroundColor: "#FF993322" }]}>
              <Text style={{ fontSize: 16, color: C.saffron, fontFamily: "Inter_700Bold" }}>₹</Text>
            </View>
            <View style={styles.walletInfo}>
              <Text style={styles.walletName}>Indian Rupee</Text>
              <Text style={styles.walletSub}>INR · Fiat</Text>
            </View>
            <View style={styles.walletRight}>
              <Text style={styles.walletBalance}>₹{wallets.funding.inr.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
              <Text style={styles.walletSubBalance}>Available</Text>
            </View>
          </View>

          <View style={styles.walletDivider} />

          <View style={styles.walletRow}>
            <View style={[styles.walletIcon, { backgroundColor: "#10B98122" }]}>
              <Text style={{ fontSize: 13, color: C.emerald, fontFamily: "Inter_700Bold" }}>e₹</Text>
            </View>
            <View style={styles.walletInfo}>
              <Text style={styles.walletName}>Digital e-Rupee</Text>
              <Text style={styles.walletSub}>CBDC · RBI Issued</Text>
            </View>
            <View style={styles.walletRight}>
              <Text style={styles.walletBalance}>e₹{wallets.funding.erupee.toLocaleString("en-IN")}</Text>
              <Text style={styles.walletSubBalance}>Available</Text>
            </View>
          </View>
        </View>

        {/* Spot Wallet */}
        <Text style={styles.sectionTitle}>Spot Wallet</Text>
        <View style={styles.spotHeader}>
          <Text style={styles.spotValue}>{formatINR(spotValue)}</Text>
          <Text style={styles.spotLabel}>Total Spot Value</Text>
        </View>

        <View style={styles.walletCard}>
          {holdingsList.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="wallet" size={36} color={C.textMuted} />
              <Text style={styles.emptyText}>No holdings in Spot Wallet</Text>
              <TouchableOpacity
                style={styles.tradeNowBtn}
                onPress={() => router.push("/(tabs)/trade")}
              >
                <Text style={styles.tradeNowText}>Start Trading</Text>
              </TouchableOpacity>
            </View>
          ) : (
            holdingsList.map((h, idx) => (
              <View key={h.coinId}>
                <TouchableOpacity
                  style={styles.walletRow}
                  onPress={() => router.push({ pathname: "/coin/[id]", params: { id: h.coinId } })}
                >
                  <View style={[styles.walletIcon, { backgroundColor: h.coin.color + "22" }]}>
                    <Text style={[{ fontSize: 14, fontFamily: "Inter_700Bold" }, { color: h.coin.color }]}>
                      {h.coin.symbol[0]}
                    </Text>
                  </View>
                  <View style={styles.walletInfo}>
                    <Text style={styles.walletName}>{h.coin.name}</Text>
                    <Text style={styles.walletSub}>{h.coin.symbol} · {h.amount.toFixed(6)}</Text>
                  </View>
                  <View style={styles.walletRight}>
                    <Text style={styles.walletBalance}>{formatINR(h.value)}</Text>
                    <Text style={[styles.walletSubBalance, { color: h.coin.change24h >= 0 ? C.emerald : C.red }]}>
                      {h.coin.change24h >= 0 ? "+" : ""}{h.coin.change24h.toFixed(2)}%
                    </Text>
                  </View>
                </TouchableOpacity>
                {idx < holdingsList.length - 1 && <View style={styles.walletDivider} />}
              </View>
            ))
          )}
        </View>

        {/* Futures Wallet */}
        <Text style={styles.sectionTitle}>Futures Wallet</Text>
        <View style={styles.walletCard}>
          <View style={styles.walletRow}>
            <View style={[styles.walletIcon, { backgroundColor: "#9945FF22" }]}>
              <Ionicons name="trending-up" size={18} color="#9945FF" />
            </View>
            <View style={styles.walletInfo}>
              <Text style={styles.walletName}>Futures Balance</Text>
              <Text style={styles.walletSub}>Available Margin</Text>
            </View>
            <View style={styles.walletRight}>
              <Text style={styles.walletBalance}>{formatINR(wallets.futures.balance)}</Text>
              <Text style={styles.walletSubBalance}>USDT Equivalent</Text>
            </View>
          </View>
          <View style={[styles.futuresBanner]}>
            <Ionicons name="construct" size={14} color={C.saffron} />
            <Text style={styles.futuresBannerText}>Futures trading coming soon. Balance reserved.</Text>
          </View>
        </View>

        {/* Security Section */}
        <View style={styles.securityCard}>
          <View style={styles.securityRow}>
            <Ionicons name="shield-checkmark" size={20} color={C.emerald} />
            <Text style={styles.securityTitle}>Wallet Security</Text>
          </View>
          <View style={styles.securityItem}>
            <Ionicons name="checkmark-circle" size={16} color={C.emerald} />
            <Text style={styles.securityText}>Cold Wallet Storage (95% funds)</Text>
          </View>
          <View style={styles.securityItem}>
            <Ionicons name="checkmark-circle" size={16} color={C.emerald} />
            <Text style={styles.securityText}>Hot Wallet (5% for liquidity)</Text>
          </View>
          <View style={styles.securityItem}>
            <Ionicons name="checkmark-circle" size={16} color={C.emerald} />
            <Text style={styles.securityText}>Multi-signature Security</Text>
          </View>
          <View style={styles.securityItem}>
            <Ionicons name="checkmark-circle" size={16} color={C.emerald} />
            <Text style={styles.securityText}>AML/KYC Compliant (Simulated)</Text>
          </View>
        </View>
      </ScrollView>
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
  totalCard: {
    borderRadius: 20,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#1F2937",
  },
  totalLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 8 },
  totalValue: { fontSize: 36, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 20 },
  actionsBtnRow: { flexDirection: "row", gap: 8 },
  walletAction: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: C.saffron,
    borderRadius: 12,
    paddingVertical: 10,
  },
  walletActionText: { fontSize: 13, fontFamily: "Inter_700Bold", color: "#000" },
  sectionTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: C.text,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  spotHeader: { paddingHorizontal: 16, marginBottom: 10 },
  spotValue: { fontSize: 24, fontFamily: "Inter_700Bold", color: C.saffron },
  spotLabel: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary },
  walletCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: C.border,
  },
  walletRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  walletIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  walletInfo: { flex: 1 },
  walletName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text },
  walletSub: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 2 },
  walletRight: { alignItems: "flex-end" },
  walletBalance: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.text },
  walletSubBalance: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 2 },
  walletDivider: { height: 1, backgroundColor: C.border, marginHorizontal: 16 },
  futuresBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.saffron + "11",
    margin: 12,
    borderRadius: 10,
    padding: 10,
  },
  futuresBannerText: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.saffron, flex: 1 },
  empty: { alignItems: "center", padding: 30, gap: 10 },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted },
  tradeNowBtn: {
    backgroundColor: C.saffron,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 4,
  },
  tradeNowText: { fontSize: 13, fontFamily: "Inter_700Bold", color: "#000" },
  securityCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: C.emerald + "33",
  },
  securityRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  securityTitle: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.text },
  securityItem: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  securityText: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
});

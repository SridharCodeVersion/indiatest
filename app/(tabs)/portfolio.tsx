import React, { useState } from "react";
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
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.dark;

function formatINR(value: number): string {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
  if (value >= 1000) return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  return `₹${value.toFixed(2)}`;
}

function formatCoinPrice(price: number): string {
  if (price >= 100000) return `₹${(price / 100000).toFixed(2)}L`;
  if (price >= 1000) return `₹${price.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  if (price >= 1) return `₹${price.toFixed(2)}`;
  return `₹${price.toFixed(4)}`;
}

type TabType = "holdings" | "history" | "tax";

export default function PortfolioScreen() {
  const insets = useSafeAreaInsets();
  const { wallets, prices, transactions, totalPortfolioValue, portfolioChange24h, userProfile } = useApp();
  const { logout } = useAuth();
  const [tab, setTab] = useState<TabType>("holdings");

  const handleLogout = () => {
    Alert.alert(
      "Log Out",
      "Are you sure you want to log out of Bharat Krypto?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Log Out", 
          style: "destructive",
          onPress: async () => {
            await logout();
            router.replace("/auth/login");
          }
        },
      ]
    );
  };

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const isPositive = portfolioChange24h >= 0;

  const holdings = Object.entries(wallets.spot)
    .map(([coinId, amount]) => {
      const coin = prices[coinId];
      if (!coin || amount <= 0.0000001) return null;
      const value = amount * coin.price;
      const pct = (value / totalPortfolioValue) * 100;
      return { coinId, coin, amount, value, pct };
    })
    .filter(Boolean)
    .sort((a, b) => (b!.value - a!.value)) as NonNullable<{
    coinId: string;
    coin: (typeof prices)[string];
    amount: number;
    value: number;
    pct: number;
  }>[];

  const totalTax = transactions.reduce((acc, tx) => acc + tx.tax + tx.tds, 0);
  const totalFees = transactions.reduce((acc, tx) => acc + tx.fee, 0);
  const totalVolume = transactions.reduce((acc, tx) => acc + tx.totalValue, 0);

  const txTypeIcon = (type: string) => {
    const map: Record<string, string> = {
      buy: "arrow-down-circle",
      sell: "arrow-up-circle",
      convert: "swap-horizontal",
      p2p_buy: "people-circle",
      p2p_sell: "people-circle",
      deposit: "wallet",
      withdraw: "exit",
    };
    return (map[type] ?? "ellipse") as any;
  };

  const txTypeColor = (type: string) => {
    if (type === "buy" || type === "p2p_buy" || type === "deposit") return C.emerald;
    if (type === "sell" || type === "p2p_sell" || type === "withdraw") return C.red;
    return C.saffron;
  };

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Portfolio</Text>
        <View style={styles.headerBtns}>
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => router.push("/wallet")}
          >
            <Ionicons name="wallet-outline" size={20} color={C.saffron} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={20} color={C.red} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Portfolio Summary */}
        <LinearGradient
          colors={["#1A2332", "#0D1B2A"]}
          style={styles.summaryCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Text style={styles.summaryLabel}>Total Portfolio Value</Text>
          <Text style={styles.summaryValue}>{formatINR(totalPortfolioValue)}</Text>
          <View style={styles.summaryChangeRow}>
            <Ionicons
              name={isPositive ? "arrow-up" : "arrow-down"}
              size={14}
              color={isPositive ? C.emerald : C.red}
            />
            <Text style={[styles.summaryChangePct, { color: isPositive ? C.emerald : C.red }]}>
              {Math.abs(portfolioChange24h).toFixed(2)}% today
            </Text>
            <Text style={[styles.summaryChangeAmt, { color: isPositive ? C.emerald : C.red }]}>
              ({isPositive ? "+" : ""}{formatINR(Math.abs((portfolioChange24h / 100) * totalPortfolioValue))})
            </Text>
          </View>

          {/* Stats Row */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="swap-horizontal" size={14} color={C.saffron} />
              <Text style={styles.statLabel}>Trades</Text>
              <Text style={styles.statValue}>{userProfile.completedTrades}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="star" size={14} color={C.saffron} />
              <Text style={styles.statLabel}>Rating</Text>
              <Text style={styles.statValue}>{userProfile.rating.toFixed(1)}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="shield-checkmark" size={14} color={C.emerald} />
              <Text style={styles.statLabel}>Trust</Text>
              <Text style={[styles.statValue, { color: C.emerald }]}>{userProfile.trustScore}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Tabs */}
        <View style={styles.tabsRow}>
          {(["holdings", "history", "tax"] as TabType[]).map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.tab, tab === t && styles.tabActive]}
              onPress={() => setTab(t)}
            >
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {t === "holdings" ? "Holdings" : t === "history" ? "History" : "Tax Report"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Holdings */}
        {tab === "holdings" && (
          <View style={styles.section}>
            {holdings.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="bar-chart" size={40} color={C.textMuted} />
                <Text style={styles.emptyText}>No holdings yet</Text>
                <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push("/(tabs)/trade")}>
                  <Text style={styles.emptyBtnText}>Start Trading</Text>
                </TouchableOpacity>
              </View>
            ) : (
              holdings.map((h) => {
                const isPos = h.coin.change24h >= 0;
                const dailyPnl = h.amount * h.coin.price * (h.coin.change24h / 100);
                return (
                  <TouchableOpacity
                    key={h.coinId}
                    style={styles.holdingCard}
                    onPress={() => router.push({ pathname: "/coin/[id]", params: { id: h.coinId } })}
                  >
                    <View style={[styles.holdingIcon, { backgroundColor: h.coin.color + "22" }]}>
                      <Text style={[styles.holdingIconText, { color: h.coin.color }]}>{h.coin.symbol[0]}</Text>
                    </View>
                    <View style={styles.holdingInfo}>
                      <Text style={styles.holdingName}>{h.coin.name}</Text>
                      <Text style={styles.holdingAmount}>{h.amount.toFixed(6)} {h.coin.symbol}</Text>
                    </View>
                    <View style={styles.holdingRight}>
                      <Text style={styles.holdingValue}>{formatINR(h.value)}</Text>
                      <Text style={[styles.holdingPnl, { color: isPos ? C.emerald : C.red }]}>
                        {isPos ? "+" : ""}{formatINR(dailyPnl)} today
                      </Text>
                      <View style={styles.holdingBar}>
                        <View style={[styles.holdingBarFill, { width: `${Math.min(h.pct, 100)}%`, backgroundColor: h.coin.color }]} />
                      </View>
                      <Text style={styles.holdingPct}>{h.pct.toFixed(1)}%</Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}

            {/* Wallet Balances */}
            <Text style={styles.walletTitle}>Cash & Balances</Text>
            <View style={styles.cashCard}>
              <View style={styles.cashRow}>
                <View style={[styles.cashIcon, { backgroundColor: "#FF9933" + "22" }]}>
                  <Text style={{ fontSize: 14, color: "#FF9933", fontFamily: "Inter_700Bold" }}>₹</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cashName}>Indian Rupee (INR)</Text>
                  <Text style={styles.cashType}>Funding Wallet</Text>
                </View>
                <Text style={styles.cashValue}>₹{wallets.funding.inr.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
              </View>
              <View style={[styles.cashRow, { marginTop: 12 }]}>
                <View style={[styles.cashIcon, { backgroundColor: "#10B981" + "22" }]}>
                  <Text style={{ fontSize: 13, color: "#10B981", fontFamily: "Inter_700Bold" }}>e₹</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cashName}>Digital e-Rupee (CBDC)</Text>
                  <Text style={styles.cashType}>Funding Wallet</Text>
                </View>
                <Text style={styles.cashValue}>e₹{wallets.funding.erupee.toLocaleString("en-IN")}</Text>
              </View>
            </View>
          </View>
        )}

        {/* History */}
        {tab === "history" && (
          <View style={styles.section}>
            {transactions.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="time" size={40} color={C.textMuted} />
                <Text style={styles.emptyText}>No transactions yet</Text>
              </View>
            ) : (
              transactions.map((tx) => {
                const color = txTypeColor(tx.type);
                const date = new Date(tx.timestamp);
                return (
                  <View key={tx.id} style={styles.txCard}>
                    <View style={[styles.txIcon, { backgroundColor: color + "22" }]}>
                      <Ionicons name={txTypeIcon(tx.type)} size={18} color={color} />
                    </View>
                    <View style={styles.txInfo}>
                      <Text style={styles.txTitle}>
                        {tx.type === "buy" ? "Bought" : tx.type === "sell" ? "Sold" : tx.type === "convert" ? "Converted" : tx.type === "deposit" ? "Deposited" : "P2P Trade"}{" "}
                        {tx.coinSymbol}
                      </Text>
                      <Text style={styles.txSub}>{tx.txId} · {date.toLocaleDateString("en-IN")}</Text>
                      {(tx.fee > 0 || tx.tds > 0) && (
                        <Text style={styles.txFees}>Fee: ₹{tx.fee.toFixed(2)} · TDS: ₹{tx.tds.toFixed(2)}</Text>
                      )}
                    </View>
                    <View style={styles.txRight}>
                      <Text style={styles.txAmount}>
                        {tx.type === "buy" || tx.type === "p2p_buy" ? "+" : tx.type === "deposit" ? "+" : "-"}
                        {tx.amount.toFixed(6)} {tx.coinSymbol}
                      </Text>
                      <Text style={[styles.txValue, { color }]}>
                        ₹{tx.totalValue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                      </Text>
                      <View style={[styles.txStatusBadge, { backgroundColor: C.emerald + "22" }]}>
                        <Text style={[styles.txStatusText, { color: C.emerald }]}>{tx.status}</Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* Tax Report */}
        {tab === "tax" && (
          <View style={styles.section}>
            <View style={styles.taxCard}>
              <View style={styles.taxHeader}>
                <Ionicons name="document-text" size={18} color={C.saffron} />
                <Text style={styles.taxTitle}>FY 2025-26 Tax Summary</Text>
              </View>
              <View style={styles.taxRow}>
                <Text style={styles.taxLabel}>Total Trading Volume</Text>
                <Text style={styles.taxVal}>{formatINR(totalVolume)}</Text>
              </View>
              <View style={styles.taxRow}>
                <Text style={styles.taxLabel}>Platform Fees Paid</Text>
                <Text style={styles.taxVal}>{formatINR(totalFees)}</Text>
              </View>
              <View style={styles.taxRow}>
                <Text style={styles.taxLabel}>TDS Deducted (1%)</Text>
                <Text style={[styles.taxVal, { color: C.saffron }]}>{formatINR(transactions.reduce((a, t) => a + t.tds, 0))}</Text>
              </View>
              <View style={styles.taxRow}>
                <Text style={styles.taxLabel}>Capital Gains Tax (30%)</Text>
                <Text style={[styles.taxVal, { color: C.red }]}>{formatINR(transactions.reduce((a, t) => a + t.tax, 0))}</Text>
              </View>
              <View style={[styles.taxRow, styles.taxTotalRow]}>
                <Text style={styles.taxTotalLabel}>Total Tax Liability</Text>
                <Text style={styles.taxTotalVal}>{formatINR(totalTax)}</Text>
              </View>
            </View>

            <View style={styles.taxInfoCard}>
              <Ionicons name="information-circle" size={18} color={C.saffron} />
              <Text style={styles.taxInfoText}>
                As per Indian Income Tax Act Section 115BBH:{"\n"}
                • 30% flat tax on crypto profits{"\n"}
                • 1% TDS on each crypto transaction{"\n"}
                • No loss set-off allowed between crypto assets{"\n"}
                • Report in ITR under Schedule VDA
              </Text>
            </View>
          </View>
        )}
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
  walletBtn: {
    width: 40,
    height: 40,
    backgroundColor: C.card,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerBtns: {
    flexDirection: "row",
    gap: 8,
  },
  headerBtn: {
    width: 40,
    height: 40,
    backgroundColor: C.card,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#1F2937",
  },
  summaryCard: {
    borderRadius: 20,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#1F2937",
  },
  summaryLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 6 },
  summaryValue: { fontSize: 36, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 6 },
  summaryChangeRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 20 },
  summaryChangePct: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  summaryChangeAmt: { fontSize: 12, fontFamily: "Inter_400Regular" },
  statsRow: {
    flexDirection: "row",
    backgroundColor: "#ffffff0a",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  statItem: { flex: 1, alignItems: "center", gap: 4 },
  statLabel: { fontSize: 10, fontFamily: "Inter_400Regular", color: C.textSecondary },
  statValue: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.text },
  statDivider: { width: 1, height: 30, backgroundColor: "#ffffff15" },
  tabsRow: {
    flexDirection: "row",
    backgroundColor: C.card,
    borderRadius: 12,
    padding: 3,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  tab: { flex: 1, paddingVertical: 9, alignItems: "center", borderRadius: 10 },
  tabActive: { backgroundColor: C.saffron },
  tabText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  tabTextActive: { color: "#000" },
  section: { paddingHorizontal: 16 },
  holdingCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    gap: 12,
  },
  holdingIcon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  holdingIconText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  holdingInfo: { flex: 1 },
  holdingName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text },
  holdingAmount: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 2 },
  holdingRight: { alignItems: "flex-end", gap: 3 },
  holdingValue: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.text },
  holdingPnl: { fontSize: 11, fontFamily: "Inter_500Medium" },
  holdingBar: { width: 60, height: 3, backgroundColor: C.border, borderRadius: 2 },
  holdingBarFill: { height: 3, borderRadius: 2 },
  holdingPct: { fontSize: 10, fontFamily: "Inter_400Regular", color: C.textMuted },
  walletTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, marginTop: 16, marginBottom: 10 },
  cashCard: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  cashRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  cashIcon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  cashName: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text },
  cashType: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary },
  cashValue: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.text },
  txCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    gap: 12,
  },
  txIcon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  txInfo: { flex: 1 },
  txTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text },
  txSub: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 2 },
  txFees: { fontSize: 10, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 },
  txRight: { alignItems: "flex-end", gap: 3 },
  txAmount: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.text },
  txValue: { fontSize: 13, fontFamily: "Inter_700Bold" },
  txStatusBadge: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  txStatusText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  taxCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  taxHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 },
  taxTitle: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.text },
  taxRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  taxLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  taxVal: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text },
  taxTotalRow: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 12,
    marginTop: 4,
    marginBottom: 0,
  },
  taxTotalLabel: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.text },
  taxTotalVal: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.saffron },
  taxInfoCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: C.saffron + "11",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: C.saffron + "33",
  },
  taxInfoText: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 18 },
  empty: { alignItems: "center", paddingTop: 50, gap: 10 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted },
  emptyBtn: {
    backgroundColor: C.saffron,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
    marginTop: 8,
  },
  emptyBtnText: { fontSize: 14, fontFamily: "Inter_700Bold", color: "#000" },
});

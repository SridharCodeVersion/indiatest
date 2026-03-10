import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useApp } from "@/context/AppContext";
import { MiniChart } from "@/components/MiniChart";
import Colors from "@/constants/colors";

const C = Colors.dark;

const COIN_ORDER = ["bitcoin", "ethereum", "tether", "bnb", "solana", "xrp", "dogecoin", "erupee"];

function formatPrice(price: number): string {
  if (price >= 100000) return `₹${(price / 100000).toFixed(2)}L`;
  if (price >= 1000) return `₹${price.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  if (price >= 1) return `₹${price.toFixed(2)}`;
  return `₹${price.toFixed(4)}`;
}

function formatVolume(vol: number): string {
  if (vol >= 1e12) return `₹${(vol / 1e12).toFixed(2)}T`;
  if (vol >= 1e9) return `₹${(vol / 1e9).toFixed(2)}B`;
  if (vol >= 1e6) return `₹${(vol / 1e6).toFixed(2)}M`;
  return `₹${vol.toFixed(0)}`;
}

type FilterType = "All" | "Gainers" | "Losers" | "e₹ Pairs";

export default function MarketsScreen() {
  const insets = useSafeAreaInsets();
  const { prices } = useApp();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("All");

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const filteredCoins = useMemo(() => {
    let coins = COIN_ORDER.map((id) => prices[id]).filter(Boolean);

    if (search) {
      const q = search.toLowerCase();
      coins = coins.filter(
        (c) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q)
      );
    }

    if (filter === "Gainers") coins = coins.filter((c) => c.change24h > 0).sort((a, b) => b.change24h - a.change24h);
    else if (filter === "Losers") coins = coins.filter((c) => c.change24h < 0).sort((a, b) => a.change24h - b.change24h);
    else if (filter === "e₹ Pairs") coins = coins.filter((c) => c.id !== "erupee");

    return coins;
  }, [prices, search, filter]);

  const filters: FilterType[] = ["All", "Gainers", "Losers", "e₹ Pairs"];

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Markets</Text>
        <View style={styles.headerStats}>
          <View style={styles.statChip}>
            <Ionicons name="trending-up" size={12} color={C.emerald} />
            <Text style={[styles.statText, { color: C.emerald }]}>
              {Object.values(prices).filter((c) => c.change24h > 0).length} Up
            </Text>
          </View>
          <View style={styles.statChip}>
            <Ionicons name="trending-down" size={12} color={C.red} />
            <Text style={[styles.statText, { color: C.red }]}>
              {Object.values(prices).filter((c) => c.change24h < 0).length} Down
            </Text>
          </View>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchWrapper}>
        <Ionicons name="search" size={16} color={C.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search markets..."
          placeholderTextColor={C.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={16} color={C.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterRow}>
        {filters.map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterTab, filter === f && styles.filterTabActive]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setFilter(f);
            }}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Column Headers */}
      <View style={styles.colHeaders}>
        <Text style={[styles.colHeader, { flex: 2 }]}>Coin</Text>
        <Text style={[styles.colHeader, { flex: 1.5, textAlign: "right" }]}>Price</Text>
        <Text style={[styles.colHeader, { width: 70, textAlign: "center" }]}>24h</Text>
        <Text style={[styles.colHeader, { flex: 1, textAlign: "right" }]}>24h %</Text>
      </View>

      <FlatList
        data={filteredCoins}
        keyExtractor={(item) => item.id}
        renderItem={({ item: coin }) => {
          const isPos = coin.change24h >= 0;
          return (
            <TouchableOpacity
              style={styles.coinRow}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push({ pathname: "/coin/[id]", params: { id: coin.id } });
              }}
            >
              <View style={{ flex: 2, flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={[styles.coinIcon, { backgroundColor: coin.color + "22" }]}>
                  <Text style={[styles.coinIconText, { color: coin.color }]}>{coin.symbol[0]}</Text>
                </View>
                <View>
                  <Text style={styles.coinName}>{coin.name}</Text>
                  <Text style={styles.coinSymbol}>{coin.symbol}</Text>
                </View>
              </View>
              <View style={{ flex: 1.5, alignItems: "flex-end" }}>
                <Text style={styles.priceText}>{formatPrice(coin.price)}</Text>
                <Text style={styles.volumeText}>Vol: {formatVolume(coin.volume24h)}</Text>
              </View>
              <MiniChart data={coin.priceHistory} positive={isPos} width={65} height={28} />
              <View style={[styles.changeBadge, { backgroundColor: isPos ? C.emerald + "22" : C.red + "22", marginLeft: 6 }]}>
                <Text style={[styles.changeText, { color: isPos ? C.emerald : C.red }]}>
                  {isPos ? "+" : ""}{coin.change24h.toFixed(2)}%
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="search" size={40} color={C.textMuted} />
            <Text style={styles.emptyText}>No results found</Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      />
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
  headerStats: { flexDirection: "row", gap: 8 },
  statChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.card,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.card,
    borderRadius: 12,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
    padding: 0,
  },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  filterTab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  filterTabActive: { backgroundColor: C.saffron, borderColor: C.saffron },
  filterText: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary },
  filterTextActive: { color: "#000", fontFamily: "Inter_700Bold" },
  colHeaders: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  colHeader: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted },
  coinRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border + "66",
  },
  coinIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  coinIconText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  coinName: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text },
  coinSymbol: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary },
  priceText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text },
  volumeText: { fontSize: 10, fontFamily: "Inter_400Regular", color: C.textMuted },
  changeBadge: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 3 },
  changeText: { fontSize: 11, fontFamily: "Inter_700Bold" },
  empty: { alignItems: "center", padding: 60, gap: 12 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted },
});

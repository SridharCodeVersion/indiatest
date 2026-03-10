import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { apiRequest } from "@/lib/query-client";
import { useAuth } from "./AuthContext";

export interface CryptoPrice {
  id: string;
  name: string;
  symbol: string;
  price: number;
  change24h: number;
  volume24h: number;
  marketCap: number;
  high24h: number;
  low24h: number;
  priceHistory: number[];
  color: string;
}

export interface Wallets {
  funding: { inr: number; erupee: number };
  spot: Record<string, number>;
  futures: { balance: number; margin: number };
}

export interface Transaction {
  id: string;
  type: "buy" | "sell" | "convert" | "p2p_buy" | "p2p_sell" | "deposit" | "withdraw";
  coinId: string;
  coinSymbol: string;
  amount: number;
  pricePerUnit: number;
  totalValue: number;
  fee: number;
  tds: number;
  tax: number;
  netAmount: number;
  timestamp: Date;
  status: "completed" | "pending" | "failed";
  txId: string;
}

export interface TradeMessage {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  timestamp: Date;
  type: "text" | "payment_proof" | "system";
}

export interface P2PTrade {
  id: string;
  type: "buy" | "sell";
  coinId: string;
  coinSymbol: string;
  amount: number;
  pricePerUnit: number;
  totalValue: number;
  traderId: string;
  traderName: string;
  traderRating: number;
  traderCompletedTrades: number;
  traderSuccessRate: number;
  status: "open" | "pending" | "escrow_locked" | "payment_sent" | "payment_verified" | "completed" | "cancelled";
  paymentMethod: string;
  createdAt: Date;
  messages: TradeMessage[];
  escrowLocked: boolean;
  isMyTrade: boolean;
  isCreator: boolean;
  takerId: string | null;
  takerName: string | null;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  completedTrades: number;
  successRate: number;
  trustScore: "New" | "Low" | "Medium" | "High" | "Excellent";
  rating: number;
  joinedAt: Date;
}

interface AppContextType {
  prices: Record<string, CryptoPrice>;
  wallets: Wallets;
  transactions: Transaction[];
  p2pTrades: P2PTrade[];
  userProfile: UserProfile;
  totalPortfolioValue: number;
  portfolioChange24h: number;
  executeTrade: (
    coinId: string,
    type: "buy" | "sell",
    amountInr: number
  ) => Promise<{ success: boolean; message: string }>;
  convertCrypto: (
    fromCoinId: string,
    toCoinId: string,
    amount: number
  ) => Promise<{ success: boolean; message: string }>;
  createP2PTrade: (
    type: "buy" | "sell",
    coinId: string,
    amount: number,
    pricePerUnit: number,
    paymentMethod: string
  ) => Promise<{ success: boolean; message: string }>;
  acceptP2PTrade: (tradeId: string) => Promise<{ success: boolean; message: string }>;
  sendPayment: (tradeId: string) => Promise<{ success: boolean; message: string }>;
  confirmPayment: (tradeId: string) => Promise<{ success: boolean; message: string }>;
  sendMessage: (tradeId: string, content: string) => Promise<void>;
  cancelTrade: (tradeId: string) => Promise<{ success: boolean; message: string }>;
  addFunds: (amount: number) => Promise<void>;
  refreshWallet: () => Promise<void>;
  refreshTransactions: () => Promise<void>;
  refreshP2P: () => Promise<void>;
  refreshTradeMessages: (tradeId: string) => Promise<void>;
  isLoading: boolean;
}

const INITIAL_PRICES: Record<string, CryptoPrice> = {
  bitcoin: { id: "bitcoin", name: "Bitcoin", symbol: "BTC", price: 5820000, change24h: 2.34, volume24h: 125000000000, marketCap: 1130000000000, high24h: 5930000, low24h: 5720000, priceHistory: Array.from({ length: 24 }, (_, i) => 5700000 + i * 5000 + Math.random() * 50000), color: "#F7931A" },
  ethereum: { id: "ethereum", name: "Ethereum", symbol: "ETH", price: 258000, change24h: 1.87, volume24h: 68000000000, marketCap: 311000000000, high24h: 263000, low24h: 253000, priceHistory: Array.from({ length: 24 }, (_, i) => 250000 + i * 333 + Math.random() * 3000), color: "#627EEA" },
  bnb: { id: "bnb", name: "BNB", symbol: "BNB", price: 37500, change24h: -0.92, volume24h: 12000000000, marketCap: 56000000000, high24h: 38200, low24h: 37100, priceHistory: Array.from({ length: 24 }, () => 37000 + Math.random() * 1000), color: "#F3BA2F" },
  solana: { id: "solana", name: "Solana", symbol: "SOL", price: 12800, change24h: 4.21, volume24h: 8000000000, marketCap: 61000000000, high24h: 13100, low24h: 12300, priceHistory: Array.from({ length: 24 }, (_, i) => 12000 + i * 33 + Math.random() * 300), color: "#9945FF" },
  xrp: { id: "xrp", name: "XRP", symbol: "XRP", price: 48, change24h: -1.45, volume24h: 4500000000, marketCap: 27000000000, high24h: 50, low24h: 47, priceHistory: Array.from({ length: 24 }, () => 47 + Math.random() * 3), color: "#00AAE4" },
  dogecoin: { id: "dogecoin", name: "Dogecoin", symbol: "DOGE", price: 13.5, change24h: 3.67, volume24h: 2500000000, marketCap: 20000000000, high24h: 14.2, low24h: 13.0, priceHistory: Array.from({ length: 24 }, () => 13 + Math.random() * 1.5), color: "#C2A633" },
  tether: { id: "tether", name: "Tether", symbol: "USDT", price: 84, change24h: 0.02, volume24h: 98000000000, marketCap: 131000000000, high24h: 84.1, low24h: 83.9, priceHistory: Array.from({ length: 24 }, () => 84 + (Math.random() - 0.5) * 0.1), color: "#26A17B" },
  erupee: { id: "erupee", name: "Digital e-Rupee", symbol: "e₹", price: 1, change24h: 0, volume24h: 50000000000, marketCap: 100000000000, high24h: 1, low24h: 1, priceHistory: Array.from({ length: 24 }, () => 1), color: "#FF9933" },
};

const DEFAULT_WALLETS: Wallets = {
  funding: { inr: 0, erupee: 0 },
  spot: {},
  futures: { balance: 0, margin: 0 },
};

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [prices, setPrices] = useState<Record<string, CryptoPrice>>(INITIAL_PRICES);
  const [wallets, setWallets] = useState<Wallets>(DEFAULT_WALLETS);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [p2pTrades, setP2pTrades] = useState<P2PTrade[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const pricesRef = useRef(prices);

  useEffect(() => {
    pricesRef.current = prices;
  }, [prices]);

  useEffect(() => {
    if (user) {
      loadAllData();
      const pollInterval = setInterval(refreshP2P, 5000);
      return () => clearInterval(pollInterval);
    } else {
      setWallets(DEFAULT_WALLETS);
      setTransactions([]);
      setP2pTrades([]);
    }
  }, [user?.id]);

  useEffect(() => {
    const interval = setInterval(() => {
      setPrices((prev) => {
        const updated = { ...prev };
        Object.keys(updated).forEach((coinId) => {
          if (coinId === "erupee" || coinId === "tether") return;
          const coin = { ...updated[coinId] };
          const changePercent = (Math.random() - 0.48) * 0.3;
          const newPrice = coin.price * (1 + changePercent / 100);
          const history = [...coin.priceHistory.slice(-23), newPrice];
          const openPrice = history[0];
          const change24h = ((newPrice - openPrice) / openPrice) * 100;
          updated[coinId] = { ...coin, price: newPrice, change24h: parseFloat(change24h.toFixed(2)), priceHistory: history };
        });
        return updated;
      });
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      await Promise.all([refreshWallet(), refreshTransactions(), refreshP2P()]);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshWallet = useCallback(async () => {
    try {
      const res = await apiRequest("GET", "/api/wallet");
      const data = await res.json();
      setWallets(data);
    } catch {}
  }, []);

  const refreshTransactions = useCallback(async () => {
    try {
      const res = await apiRequest("GET", "/api/transactions");
      const data = await res.json();
      setTransactions(data.map((t: Transaction & { timestamp: string }) => ({ ...t, timestamp: new Date(t.timestamp) })));
    } catch {}
  }, []);

  const refreshP2P = useCallback(async () => {
    try {
      const res = await apiRequest("GET", "/api/p2p");
      const data = await res.json();
      setP2pTrades(data.map((t: P2PTrade & { createdAt: string }) => ({ ...t, createdAt: new Date(t.createdAt), messages: [] })));
    } catch {}
  }, []);

  const refreshTradeMessages = useCallback(async (tradeId: string) => {
    try {
      const res = await apiRequest("GET", `/api/p2p/${tradeId}`);
      const data = await res.json();
      setP2pTrades((prev) =>
        prev.map((t) => t.id === tradeId ? {
          ...t,
          ...data,
          createdAt: new Date(data.createdAt),
          messages: data.messages.map((m: TradeMessage & { timestamp: string }) => ({ ...m, timestamp: new Date(m.timestamp) })),
        } : t)
      );
    } catch {}
  }, []);

  const userProfile: UserProfile = {
    id: String(user?.id ?? ""),
    name: user?.username ?? "",
    email: user?.email ?? "",
    completedTrades: user?.completedTrades ?? 0,
    successRate: user?.successRate ?? 100,
    trustScore: (user?.trustScore ?? "New") as UserProfile["trustScore"],
    rating: user?.rating ?? 5.0,
    joinedAt: new Date(),
  };

  const totalPortfolioValue = React.useMemo(() => {
    const spotValue = Object.entries(wallets.spot).reduce((acc, [coinId, amount]) => {
      const price = prices[coinId]?.price ?? 0;
      return acc + amount * price;
    }, 0);
    return wallets.funding.inr + wallets.funding.erupee + spotValue + wallets.futures.balance;
  }, [wallets, prices]);

  const portfolioChange24h = React.useMemo(() => {
    if (totalPortfolioValue === 0) return 0;
    const totalChange = Object.entries(wallets.spot).reduce((acc, [coinId, amount]) => {
      const coin = prices[coinId];
      if (!coin) return acc;
      return acc + amount * coin.price * (coin.change24h / 100);
    }, 0);
    return (totalChange / totalPortfolioValue) * 100;
  }, [wallets, prices, totalPortfolioValue]);

  const executeTrade = useCallback(async (coinId: string, type: "buy" | "sell", amountInr: number) => {
    const coin = pricesRef.current[coinId];
    if (!coin) return { success: false, message: "Coin not found" };
    try {
      const res = await apiRequest("POST", "/api/trade", {
        coinId, type, amountInr, pricePerUnit: coin.price, coinSymbol: coin.symbol,
      });
      const data = await res.json();
      await refreshWallet();
      await refreshTransactions();
      return { success: true, message: data.message };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message.replace(/^\d+: /, "") : "Trade failed";
      return { success: false, message: msg };
    }
  }, [refreshWallet, refreshTransactions]);

  const convertCrypto = useCallback(async (fromCoinId: string, toCoinId: string, amount: number) => {
    const fromCoin = pricesRef.current[fromCoinId];
    const toCoin = pricesRef.current[toCoinId];
    if (!fromCoin || !toCoin) return { success: false, message: "Invalid coins" };
    try {
      const res = await apiRequest("POST", "/api/convert", {
        fromCoinId, toCoinId, amount,
        fromPrice: fromCoin.price, toPrice: toCoin.price,
        fromSymbol: fromCoin.symbol, toSymbol: toCoin.symbol,
      });
      const data = await res.json();
      await refreshWallet();
      await refreshTransactions();
      return { success: true, message: data.message };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message.replace(/^\d+: /, "") : "Conversion failed";
      return { success: false, message: msg };
    }
  }, [refreshWallet, refreshTransactions]);

  const createP2PTrade = useCallback(async (type: "buy" | "sell", coinId: string, amount: number, pricePerUnit: number, paymentMethod: string) => {
    const coin = pricesRef.current[coinId];
    if (!coin) return { success: false, message: "Coin not found" };
    try {
      await apiRequest("POST", "/api/p2p", {
        type, coinId, coinSymbol: coin.symbol, amount, pricePerUnit, paymentMethod,
      });
      await refreshP2P();
      return { success: true, message: "Trade listing created" };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message.replace(/^\d+: /, "") : "Failed to create trade";
      return { success: false, message: msg };
    }
  }, [refreshP2P]);

  const acceptP2PTrade = useCallback(async (tradeId: string) => {
    try {
      const res = await apiRequest("POST", `/api/p2p/${tradeId}/accept`);
      const data = await res.json();
      await refreshP2P();
      await refreshWallet();
      return { success: true, message: data.message };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message.replace(/^\d+: /, "") : "Failed to accept trade";
      return { success: false, message: msg };
    }
  }, [refreshP2P, refreshWallet]);

  const sendPayment = useCallback(async (tradeId: string) => {
    try {
      await apiRequest("POST", `/api/p2p/${tradeId}/payment-sent`);
      await refreshTradeMessages(tradeId);
      return { success: true, message: "Payment marked as sent" };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message.replace(/^\d+: /, "") : "Failed";
      return { success: false, message: msg };
    }
  }, [refreshTradeMessages]);

  const confirmPayment = useCallback(async (tradeId: string) => {
    try {
      const res = await apiRequest("POST", `/api/p2p/${tradeId}/confirm`);
      const data = await res.json();
      await refreshP2P();
      await refreshWallet();
      await refreshTransactions();
      return { success: true, message: data.message };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message.replace(/^\d+: /, "") : "Failed to confirm";
      return { success: false, message: msg };
    }
  }, [refreshP2P, refreshWallet, refreshTransactions]);

  const cancelTrade = useCallback(async (tradeId: string) => {
    try {
      const res = await apiRequest("POST", `/api/p2p/${tradeId}/cancel`);
      const data = await res.json();
      await refreshP2P();
      await refreshWallet();
      return { success: true, message: data.message };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message.replace(/^\d+: /, "") : "Failed to cancel";
      return { success: false, message: msg };
    }
  }, [refreshP2P, refreshWallet]);

  const sendMessage = useCallback(async (tradeId: string, content: string) => {
    try {
      await apiRequest("POST", `/api/p2p/${tradeId}/message`, { content });
      await refreshTradeMessages(tradeId);
    } catch {}
  }, [refreshTradeMessages]);

  const addFunds = useCallback(async (amount: number) => {
    try {
      await apiRequest("POST", "/api/wallet/fund", { amount });
      await refreshWallet();
      await refreshTransactions();
    } catch {}
  }, [refreshWallet, refreshTransactions]);

  return (
    <AppContext.Provider
      value={{
        prices, wallets, transactions, p2pTrades, userProfile,
        totalPortfolioValue, portfolioChange24h,
        executeTrade, convertCrypto, createP2PTrade, acceptP2PTrade,
        sendPayment, confirmPayment, cancelTrade, sendMessage, addFunds,
        refreshWallet, refreshTransactions, refreshP2P, refreshTradeMessages,
        isLoading,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/context/AuthContext";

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
  type:
    | "buy"
    | "sell"
    | "convert"
    | "p2p_buy"
    | "p2p_sell"
    | "deposit"
    | "withdraw";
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
  status:
    | "open"
    | "pending"
    | "escrow_locked"
    | "payment_sent"
    | "payment_verified"
    | "completed"
    | "cancelled";
  paymentMethod: string;
  createdAt: Date;
  messages: TradeMessage[];
  escrowLocked: boolean;
  isMyTrade: boolean;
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
  ) => { success: boolean; message: string; tx?: Transaction };
  convertCrypto: (
    fromCoinId: string,
    toCoinId: string,
    amount: number
  ) => { success: boolean; message: string };
  createP2PTrade: (
    type: "buy" | "sell",
    coinId: string,
    amount: number,
    pricePerUnit: number,
    paymentMethod: string
  ) => void;
  acceptP2PTrade: (tradeId: string) => void;
  sendPayment: (tradeId: string) => void;
  confirmPayment: (tradeId: string) => void;
  sendMessage: (tradeId: string, content: string) => void;
  addFunds: (amount: number) => void;
  isLoading: boolean;
}

const INITIAL_PRICES: Record<string, CryptoPrice> = {
  bitcoin: {
    id: "bitcoin",
    name: "Bitcoin",
    symbol: "BTC",
    price: 5820000,
    change24h: 2.34,
    volume24h: 125000000000,
    marketCap: 1130000000000,
    high24h: 5930000,
    low24h: 5720000,
    priceHistory: Array.from({ length: 24 }, (_, i) => 5700000 + i * 5000 + Math.random() * 50000),
    color: "#F7931A",
  },
  ethereum: {
    id: "ethereum",
    name: "Ethereum",
    symbol: "ETH",
    price: 258000,
    change24h: 1.87,
    volume24h: 68000000000,
    marketCap: 311000000000,
    high24h: 263000,
    low24h: 253000,
    priceHistory: Array.from({ length: 24 }, (_, i) => 250000 + i * 333 + Math.random() * 3000),
    color: "#627EEA",
  },
  bnb: {
    id: "bnb",
    name: "BNB",
    symbol: "BNB",
    price: 37500,
    change24h: -0.92,
    volume24h: 12000000000,
    marketCap: 56000000000,
    high24h: 38200,
    low24h: 37100,
    priceHistory: Array.from({ length: 24 }, (_, i) => 37000 + Math.random() * 1000),
    color: "#F3BA2F",
  },
  solana: {
    id: "solana",
    name: "Solana",
    symbol: "SOL",
    price: 12800,
    change24h: 4.21,
    volume24h: 8000000000,
    marketCap: 61000000000,
    high24h: 13100,
    low24h: 12300,
    priceHistory: Array.from({ length: 24 }, (_, i) => 12000 + i * 33 + Math.random() * 300),
    color: "#9945FF",
  },
  xrp: {
    id: "xrp",
    name: "XRP",
    symbol: "XRP",
    price: 48,
    change24h: -1.45,
    volume24h: 4500000000,
    marketCap: 27000000000,
    high24h: 50,
    low24h: 47,
    priceHistory: Array.from({ length: 24 }, (_, i) => 47 + Math.random() * 3),
    color: "#00AAE4",
  },
  dogecoin: {
    id: "dogecoin",
    name: "Dogecoin",
    symbol: "DOGE",
    price: 13.5,
    change24h: 3.67,
    volume24h: 2500000000,
    marketCap: 20000000000,
    high24h: 14.2,
    low24h: 13.0,
    priceHistory: Array.from({ length: 24 }, (_, i) => 13 + Math.random() * 1.5),
    color: "#C2A633",
  },
  tether: {
    id: "tether",
    name: "Tether",
    symbol: "USDT",
    price: 84,
    change24h: 0.02,
    volume24h: 98000000000,
    marketCap: 131000000000,
    high24h: 84.1,
    low24h: 83.9,
    priceHistory: Array.from({ length: 24 }, () => 84 + (Math.random() - 0.5) * 0.1),
    color: "#26A17B",
  },
  erupee: {
    id: "erupee",
    name: "Digital e-Rupee",
    symbol: "e₹",
    price: 1,
    change24h: 0,
    volume24h: 50000000000,
    marketCap: 100000000000,
    high24h: 1,
    low24h: 1,
    priceHistory: Array.from({ length: 24 }, () => 1),
    color: "#FF9933",
  },
};

const INITIAL_WALLETS: Wallets = {
  funding: { inr: 100000, erupee: 5000 },
  spot: {
    bitcoin: 0.0035,
    ethereum: 0.15,
    bnb: 2.5,
    solana: 8,
    xrp: 500,
    dogecoin: 1000,
    tether: 500,
    erupee: 0,
  },
  futures: { balance: 25000, margin: 0 },
};

const MOCK_TRADERS = [
  { id: "t1", name: "Rahul Sharma", rating: 4.9, trades: 342, successRate: 99, paymentMethod: "UPI" },
  { id: "t2", name: "Priya Patel", rating: 4.7, trades: 187, successRate: 97, paymentMethod: "IMPS" },
  { id: "t3", name: "Arjun Singh", rating: 4.8, trades: 521, successRate: 98, paymentMethod: "UPI" },
  { id: "t4", name: "Sneha Reddy", rating: 4.6, trades: 93, successRate: 95, paymentMethod: "NEFT" },
  { id: "t5", name: "Vikram Nair", rating: 5.0, trades: 1024, successRate: 100, paymentMethod: "UPI" },
];

function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

function generateTxId(): string {
  return "BK" + Math.random().toString(36).substr(2, 12).toUpperCase();
}

const INITIAL_P2P_TRADES: P2PTrade[] = [
  {
    id: generateId(),
    type: "sell",
    coinId: "bitcoin",
    coinSymbol: "BTC",
    amount: 0.05,
    pricePerUnit: 5850000,
    totalValue: 292500,
    traderId: "t1",
    traderName: "Rahul Sharma",
    traderRating: 4.9,
    traderCompletedTrades: 342,
    traderSuccessRate: 99,
    status: "open",
    paymentMethod: "UPI",
    createdAt: new Date(Date.now() - 3600000),
    messages: [],
    escrowLocked: false,
    isMyTrade: false,
  },
  {
    id: generateId(),
    type: "sell",
    coinId: "ethereum",
    coinSymbol: "ETH",
    amount: 1.2,
    pricePerUnit: 260000,
    totalValue: 312000,
    traderId: "t2",
    traderName: "Priya Patel",
    traderRating: 4.7,
    traderCompletedTrades: 187,
    traderSuccessRate: 97,
    status: "open",
    paymentMethod: "IMPS",
    createdAt: new Date(Date.now() - 7200000),
    messages: [],
    escrowLocked: false,
    isMyTrade: false,
  },
  {
    id: generateId(),
    type: "buy",
    coinId: "solana",
    coinSymbol: "SOL",
    amount: 25,
    pricePerUnit: 12900,
    totalValue: 322500,
    traderId: "t3",
    traderName: "Arjun Singh",
    traderRating: 4.8,
    traderCompletedTrades: 521,
    traderSuccessRate: 98,
    status: "open",
    paymentMethod: "UPI",
    createdAt: new Date(Date.now() - 1800000),
    messages: [],
    escrowLocked: false,
    isMyTrade: false,
  },
  {
    id: generateId(),
    type: "sell",
    coinId: "xrp",
    coinSymbol: "XRP",
    amount: 5000,
    pricePerUnit: 49,
    totalValue: 245000,
    traderId: "t5",
    traderName: "Vikram Nair",
    traderRating: 5.0,
    traderCompletedTrades: 1024,
    traderSuccessRate: 100,
    status: "open",
    paymentMethod: "UPI",
    createdAt: new Date(Date.now() - 900000),
    messages: [],
    escrowLocked: false,
    isMyTrade: false,
  },
];

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [prices, setPrices] = useState<Record<string, CryptoPrice>>(INITIAL_PRICES);
  const [wallets, setWallets] = useState<Wallets>(INITIAL_WALLETS);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [p2pTrades, setP2pTrades] = useState<P2PTrade[]>(INITIAL_P2P_TRADES);
  const [isLoading, setIsLoading] = useState(false);
  const pricesRef = useRef(prices);
  const walletsRef = useRef(wallets);

  const userProfile: UserProfile = {
    id: user?.id ?? "me",
    name: user?.username ?? "You",
    email: user?.contact ?? "trader@bharatkrypto.in",
    completedTrades: 24,
    successRate: 96,
    trustScore: "High",
    rating: 4.7,
    joinedAt: user?.createdAt ?? new Date(Date.now() - 86400000 * 90),
  };

  useEffect(() => {
    pricesRef.current = prices;
  }, [prices]);

  useEffect(() => {
    walletsRef.current = wallets;
  }, [wallets]);

  useEffect(() => {
    setWallets(INITIAL_WALLETS);
    setTransactions([]);
    setP2pTrades(INITIAL_P2P_TRADES);
    if (user) {
      loadData();
    }
  }, [user]);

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
          updated[coinId] = {
            ...coin,
            price: newPrice,
            change24h: parseFloat(change24h.toFixed(2)),
            priceHistory: history,
          };
        });
        return updated;
      });
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  const getTxKey = () => (user ? `bk_transactions_${user.id}` : "bk_transactions");
  const getWalletKey = () => (user ? `bk_wallets_${user.id}` : "bk_wallets");

  const loadData = async () => {
    if (!user) return;
    try {
      const [txData, p2pData, walletData] = await Promise.all([
        AsyncStorage.getItem(getTxKey()),
        AsyncStorage.getItem("bk_p2p_trades"),
        AsyncStorage.getItem(getWalletKey()),
      ]);
      if (txData) {
        const parsed = JSON.parse(txData).map((t: Transaction) => ({
          ...t,
          timestamp: new Date(t.timestamp),
        }));
        setTransactions(parsed);
      }
      if (walletData) {
        setWallets(JSON.parse(walletData));
      }
      if (p2pData) {
        const parsed: P2PTrade[] = JSON.parse(p2pData).map((t: any) => ({
          ...t,
          createdAt: new Date(t.createdAt),
          messages: (t.messages ?? []).map((m: any) => ({
            ...m,
            timestamp: new Date(m.timestamp),
          })),
          isMyTrade: user ? t.traderId === user.id : !!t.isMyTrade,
        }));
        setP2pTrades(parsed);
      } else {
        setP2pTrades((prev) =>
          prev.map((t) => ({
            ...t,
            isMyTrade: user ? t.traderId === user.id : t.isMyTrade,
          })),
        );
      }
    } catch {
      // ignore
    }
  };

  const saveTransactions = async (txs: Transaction[]) => {
    try {
      await AsyncStorage.setItem(getTxKey(), JSON.stringify(txs));
    } catch {}
  };

  const saveWallets = async (w: Wallets) => {
    try {
      await AsyncStorage.setItem(getWalletKey(), JSON.stringify(w));
    } catch {}
  };

  const saveP2pTrades = async (trades: P2PTrade[]) => {
    try {
      await AsyncStorage.setItem("bk_p2p_trades", JSON.stringify(trades));
    } catch {}
  };

  const totalPortfolioValue = React.useMemo(() => {
    const spotValue = Object.entries(wallets.spot).reduce((acc, [coinId, amount]) => {
      const price = prices[coinId]?.price ?? 0;
      return acc + amount * price;
    }, 0);
    return wallets.funding.inr + wallets.funding.erupee + spotValue + wallets.futures.balance;
  }, [wallets, prices]);

  const portfolioChange24h = React.useMemo(() => {
    const totalChange = Object.entries(wallets.spot).reduce((acc, [coinId, amount]) => {
      const coin = prices[coinId];
      if (!coin) return acc;
      return acc + amount * coin.price * (coin.change24h / 100);
    }, 0);
    return (totalChange / totalPortfolioValue) * 100;
  }, [wallets, prices, totalPortfolioValue]);

  const executeTrade = useCallback(
    (coinId: string, type: "buy" | "sell", amountInr: number): { success: boolean; message: string; tx?: Transaction } => {
      const coin = pricesRef.current[coinId];
      const currentWallets = walletsRef.current;
      if (!coin) return { success: false, message: "Coin not found" };

      const pricePerUnit = coin.price;
      const coinAmount = amountInr / pricePerUnit;
      const fee = amountInr * 0.002;
      const tds = amountInr * 0.01;
      const taxOnProfit = type === "sell" ? amountInr * 0.3 * 0.05 : 0;
      const netAmount = type === "buy" ? coinAmount : amountInr - fee - tds - taxOnProfit;

      if (type === "buy") {
        const totalCost = amountInr + fee + tds;
        if (currentWallets.funding.inr < totalCost) {
          return { success: false, message: "Insufficient INR balance" };
        }
        const newWallets: Wallets = {
          ...currentWallets,
          funding: { ...currentWallets.funding, inr: currentWallets.funding.inr - totalCost },
          spot: {
            ...currentWallets.spot,
            [coinId]: (currentWallets.spot[coinId] ?? 0) + coinAmount,
          },
        };
        setWallets(newWallets);
        saveWallets(newWallets);
      } else {
        if ((currentWallets.spot[coinId] ?? 0) < coinAmount) {
          return { success: false, message: `Insufficient ${coin.symbol} balance` };
        }
        const newWallets: Wallets = {
          ...currentWallets,
          funding: {
            ...currentWallets.funding,
            inr: currentWallets.funding.inr + netAmount,
          },
          spot: {
            ...currentWallets.spot,
            [coinId]: (currentWallets.spot[coinId] ?? 0) - coinAmount,
          },
        };
        setWallets(newWallets);
        saveWallets(newWallets);
      }

      const tx: Transaction = {
        id: generateId(),
        type,
        coinId,
        coinSymbol: coin.symbol,
        amount: coinAmount,
        pricePerUnit,
        totalValue: amountInr,
        fee,
        tds,
        tax: taxOnProfit,
        netAmount,
        timestamp: new Date(),
        status: "completed",
        txId: generateTxId(),
      };

      setTransactions((prev) => {
        const newTxs = [tx, ...prev];
        saveTransactions(newTxs);
        return newTxs;
      });

      return { success: true, message: `${type === "buy" ? "Purchased" : "Sold"} ${coinAmount.toFixed(6)} ${coin.symbol}`, tx };
    },
    []
  );

  const convertCrypto = useCallback(
    (fromCoinId: string, toCoinId: string, amount: number): { success: boolean; message: string } => {
      const fromCoin = pricesRef.current[fromCoinId];
      const toCoin = pricesRef.current[toCoinId];
      const currentWallets = walletsRef.current;
      if (!fromCoin || !toCoin) return { success: false, message: "Invalid coins" };
      if ((currentWallets.spot[fromCoinId] ?? 0) < amount) {
        return { success: false, message: `Insufficient ${fromCoin.symbol} balance` };
      }

      const valueInInr = amount * fromCoin.price;
      const fee = valueInInr * 0.001;
      const toAmount = (valueInInr - fee) / toCoin.price;

      const newWallets: Wallets = {
        ...currentWallets,
        spot: {
          ...currentWallets.spot,
          [fromCoinId]: (currentWallets.spot[fromCoinId] ?? 0) - amount,
          [toCoinId]: (currentWallets.spot[toCoinId] ?? 0) + toAmount,
        },
      };
      setWallets(newWallets);
      saveWallets(newWallets);

      const tx: Transaction = {
        id: generateId(),
        type: "convert",
        coinId: toCoinId,
        coinSymbol: toCoin.symbol,
        amount: toAmount,
        pricePerUnit: toCoin.price,
        totalValue: valueInInr,
        fee,
        tds: 0,
        tax: 0,
        netAmount: toAmount,
        timestamp: new Date(),
        status: "completed",
        txId: generateTxId(),
      };
      setTransactions((prev) => {
        const newTxs = [tx, ...prev];
        saveTransactions(newTxs);
        return newTxs;
      });

      return { success: true, message: `Converted ${amount} ${fromCoin.symbol} to ${toAmount.toFixed(6)} ${toCoin.symbol}` };
    },
    []
  );

  const createP2PTrade = useCallback(
    (type: "buy" | "sell", coinId: string, amount: number, pricePerUnit: number, paymentMethod: string) => {
      const coin = pricesRef.current[coinId];
      if (!coin || !user) return;
      const newTrade: P2PTrade = {
        id: generateId(),
        type,
        coinId,
        coinSymbol: coin.symbol,
        amount,
        pricePerUnit,
        totalValue: amount * pricePerUnit,
        traderId: user.id,
        traderName: user.username,
        traderRating: userProfile.rating,
        traderCompletedTrades: userProfile.completedTrades,
        traderSuccessRate: userProfile.successRate,
        status: "open",
        paymentMethod,
        createdAt: new Date(),
        messages: [
          {
            id: generateId(),
            senderId: "system",
            senderName: "System",
            content: `Trade created. ${type === "sell" ? "Crypto will be locked in escrow once a buyer accepts." : "Waiting for a seller to accept your offer."}`,
            timestamp: new Date(),
            type: "system",
          },
        ],
        escrowLocked: false,
        isMyTrade: true,
      };
      setP2pTrades((prev) => {
        const updated = [newTrade, ...prev];
        saveP2pTrades(updated);
        return updated;
      });
    },
    [user],
  );

  const acceptP2PTrade = useCallback((tradeId: string) => {
    setP2pTrades((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== tradeId) return t;
        return {
          ...t,
          status: "escrow_locked" as const,
          escrowLocked: true,
          messages: [
            ...t.messages,
            {
              id: generateId(),
              senderId: "system",
              senderName: "System",
              content: `Escrow activated! ${t.amount} ${t.coinSymbol} is now locked. Please send payment of ₹${t.totalValue.toLocaleString("en-IN")} via ${t.paymentMethod}.`,
              timestamp: new Date(),
              type: "system" as const,
            },
          ],
        };
      });
      saveP2pTrades(updated);
      return updated;
    });
  }, []);

  const sendPayment = useCallback((tradeId: string) => {
    setP2pTrades((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== tradeId) return t;
        return {
          ...t,
          status: "payment_sent" as const,
          messages: [
            ...t.messages,
            {
              id: generateId(),
              senderId: "me",
              senderName: "You",
              content: "Payment sent! Please verify and release the crypto.",
              timestamp: new Date(),
              type: "payment_proof" as const,
            },
          ],
        };
      });
      saveP2pTrades(updated);
      return updated;
    });
  }, []);

  const confirmPayment = useCallback((tradeId: string) => {
    setP2pTrades((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== tradeId) return t;
        const fee = t.totalValue * 0.002;
        const tds = t.totalValue * 0.01;
        const tx: Transaction = {
          id: generateId(),
          type: "p2p_buy",
          coinId: t.coinId,
          coinSymbol: t.coinSymbol,
          amount: t.amount,
          pricePerUnit: t.pricePerUnit,
          totalValue: t.totalValue,
          fee,
          tds,
          tax: 0,
          netAmount: t.amount,
          timestamp: new Date(),
          status: "completed" as const,
          txId: generateTxId(),
        };
        setTransactions((prev2) => {
          const newTxs = [tx, ...prev2];
          saveTransactions(newTxs);
          return newTxs;
        });
        setWallets((w) => {
          const newW = {
            ...w,
            spot: {
              ...w.spot,
              [t.coinId]: (w.spot[t.coinId] ?? 0) + t.amount,
            },
            funding: {
              ...w.funding,
              inr: Math.max(0, w.funding.inr - t.totalValue - fee - tds),
            },
          };
          saveWallets(newW);
          return newW;
        });
        return {
          ...t,
          status: "completed" as const,
          messages: [
            ...t.messages,
            {
              id: generateId(),
              senderId: "system",
              senderName: "System",
              content: `Trade completed! ${t.amount} ${t.coinSymbol} has been released from escrow to your wallet.`,
              timestamp: new Date(),
              type: "system" as const,
            },
          ],
        };
      });
      saveP2pTrades(updated);
      return updated;
    });
  }, []);

  const sendMessage = useCallback((tradeId: string, content: string) => {
    setP2pTrades((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== tradeId) return t;
        return {
          ...t,
          messages: [
            ...t.messages,
            {
              id: generateId(),
              senderId: "me",
              senderName: "You",
              content,
              timestamp: new Date(),
              type: "text" as const,
            },
          ],
        };
      });
      saveP2pTrades(updated);
      return updated;
    });
  }, []);

  const addFunds = useCallback((amount: number) => {
    setWallets((prev) => {
      const newW = {
        ...prev,
        funding: { ...prev.funding, inr: prev.funding.inr + amount },
      };
      saveWallets(newW);
      return newW;
    });
    const tx: Transaction = {
      id: generateId(),
      type: "deposit",
      coinId: "inr",
      coinSymbol: "INR",
      amount,
      pricePerUnit: 1,
      totalValue: amount,
      fee: 0,
      tds: 0,
      tax: 0,
      netAmount: amount,
      timestamp: new Date(),
      status: "completed" as const,
      txId: generateTxId(),
    };
    setTransactions((prev) => {
      const newTxs = [tx, ...prev];
      saveTransactions(newTxs);
      return newTxs;
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        prices,
        wallets,
        transactions,
        p2pTrades,
        userProfile,
        totalPortfolioValue,
        portfolioChange24h,
        executeTrade,
        convertCrypto,
        createP2PTrade,
        acceptP2PTrade,
        sendPayment,
        confirmPayment,
        sendMessage,
        addFunds,
        isLoading,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextType {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

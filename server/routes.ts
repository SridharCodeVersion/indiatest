import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { query, queryOne } from "./db";
import { requireAuth, hashPassword, generateToken } from "./auth";

function generateTxId(): string {
  return "BK" + Math.random().toString(36).substr(2, 12).toUpperCase();
}

export async function registerRoutes(app: Express): Promise<Server> {

  // ─── AUTH ──────────────────────────────────────────────────────────────────

  app.post("/api/auth/register", async (req, res) => {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ message: "Username, email and password are required" });
    }
    if (username.length < 3) return res.status(400).json({ message: "Username must be at least 3 characters" });
    if (password.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters" });

    const existing = await queryOne(
      "SELECT id FROM users WHERE email = $1 OR username = $2",
      [email.toLowerCase(), username.toLowerCase()]
    );
    if (existing) return res.status(409).json({ message: "Username or email already taken" });

    const passwordHash = hashPassword(password);
    const [user] = await query<{ id: number; username: string; email: string }>(
      "INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email",
      [username.toLowerCase(), email.toLowerCase(), passwordHash]
    );

    await query(
      "INSERT INTO wallets (user_id) VALUES ($1)",
      [user.id]
    );

    const token = generateToken();
    await query(
      "INSERT INTO sessions (token, user_id) VALUES ($1, $2)",
      [token, user.id]
    );

    return res.status(201).json({
      token,
      user: { id: user.id, username: user.username, email: user.email, completedTrades: 0, successRate: 100, trustScore: "New", rating: 5.0 },
    });
  });

  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

    const user = await queryOne<{
      id: number; username: string; email: string; password_hash: string;
      completed_trades: number; success_rate: string; trust_score: string; rating: string;
    }>(
      "SELECT id, username, email, password_hash, completed_trades, success_rate, trust_score, rating FROM users WHERE email = $1",
      [email.toLowerCase()]
    );

    if (!user || user.password_hash !== hashPassword(password)) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = generateToken();
    await query("INSERT INTO sessions (token, user_id) VALUES ($1, $2)", [token, user.id]);

    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        completedTrades: user.completed_trades,
        successRate: parseFloat(user.success_rate),
        trustScore: user.trust_score,
        rating: parseFloat(user.rating),
      },
    });
  });

  app.post("/api/auth/logout", requireAuth, async (req, res) => {
    const token = req.headers.authorization?.slice(7);
    if (token) await query("DELETE FROM sessions WHERE token = $1", [token]);
    return res.json({ message: "Logged out" });
  });

  app.get("/api/auth/me", requireAuth, async (req, res) => {
    return res.json({ user: req.user });
  });

  // ─── WALLET ────────────────────────────────────────────────────────────────

  app.get("/api/wallet", requireAuth, async (req, res) => {
    const wallet = await queryOne<{
      funding_inr: string; funding_erupee: string; futures_balance: string; spot_holdings: Record<string, number>;
    }>(
      "SELECT funding_inr, funding_erupee, futures_balance, spot_holdings FROM wallets WHERE user_id = $1",
      [req.user!.id]
    );
    if (!wallet) return res.status(404).json({ message: "Wallet not found" });

    return res.json({
      funding: {
        inr: parseFloat(wallet.funding_inr),
        erupee: parseFloat(wallet.funding_erupee),
      },
      spot: wallet.spot_holdings,
      futures: { balance: parseFloat(wallet.futures_balance), margin: 0 },
    });
  });

  app.post("/api/wallet/fund", requireAuth, async (req, res) => {
    const { amount } = req.body;
    if (!amount || amount <= 0) return res.status(400).json({ message: "Invalid amount" });

    await query(
      "UPDATE wallets SET funding_inr = funding_inr + $1, updated_at = NOW() WHERE user_id = $2",
      [amount, req.user!.id]
    );

    const txId = generateTxId();
    await query(
      `INSERT INTO transactions (user_id, type, coin_id, coin_symbol, amount, price_per_unit, total_value, fee, tds, tax, net_amount, tx_id)
       VALUES ($1, 'deposit', 'inr', 'INR', $2, 1, $2, 0, 0, 0, $2, $3)`,
      [req.user!.id, amount, txId]
    );

    return res.json({ message: `₹${amount.toLocaleString("en-IN")} added to wallet` });
  });

  // ─── TRADE ─────────────────────────────────────────────────────────────────

  app.post("/api/trade", requireAuth, async (req, res) => {
    const { coinId, type, amountInr, pricePerUnit, coinSymbol } = req.body;
    if (!coinId || !type || !amountInr || !pricePerUnit) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const wallet = await queryOne<{
      funding_inr: string; spot_holdings: Record<string, number>;
    }>(
      "SELECT funding_inr, spot_holdings FROM wallets WHERE user_id = $1",
      [req.user!.id]
    );
    if (!wallet) return res.status(404).json({ message: "Wallet not found" });

    const fundingInr = parseFloat(wallet.funding_inr);
    const spotHoldings = wallet.spot_holdings as Record<string, number>;
    const coinAmount = amountInr / pricePerUnit;
    const fee = amountInr * 0.002;
    const tds = amountInr * 0.01;
    const taxOnProfit = type === "sell" ? amountInr * 0.3 * 0.05 : 0;
    const netAmount = type === "buy" ? coinAmount : amountInr - fee - tds - taxOnProfit;

    if (type === "buy") {
      const totalCost = amountInr + fee + tds;
      if (fundingInr < totalCost) return res.status(400).json({ message: "Insufficient INR balance" });

      const newSpot = { ...spotHoldings, [coinId]: (spotHoldings[coinId] ?? 0) + coinAmount };
      await query(
        "UPDATE wallets SET funding_inr = funding_inr - $1, spot_holdings = $2::jsonb, updated_at = NOW() WHERE user_id = $3",
        [totalCost, JSON.stringify(newSpot), req.user!.id]
      );
    } else {
      const holding = spotHoldings[coinId] ?? 0;
      if (holding < coinAmount) return res.status(400).json({ message: `Insufficient ${coinSymbol} balance` });

      const newSpot = { ...spotHoldings, [coinId]: holding - coinAmount };
      await query(
        "UPDATE wallets SET funding_inr = funding_inr + $1, spot_holdings = $2::jsonb, updated_at = NOW() WHERE user_id = $3",
        [netAmount, JSON.stringify(newSpot), req.user!.id]
      );
    }

    const txId = generateTxId();
    const [tx] = await query<{ id: number; created_at: Date }>(
      `INSERT INTO transactions (user_id, type, coin_id, coin_symbol, amount, price_per_unit, total_value, fee, tds, tax, net_amount, tx_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id, created_at`,
      [req.user!.id, type, coinId, coinSymbol, coinAmount, pricePerUnit, amountInr, fee, tds, taxOnProfit, netAmount, txId]
    );

    return res.json({
      success: true,
      message: `${type === "buy" ? "Purchased" : "Sold"} ${coinAmount.toFixed(6)} ${coinSymbol}`,
      transaction: { id: tx.id, txId, coinAmount, fee, tds, tax: taxOnProfit, netAmount, timestamp: tx.created_at },
    });
  });

  app.post("/api/convert", requireAuth, async (req, res) => {
    const { fromCoinId, toCoinId, amount, fromPrice, toPrice, fromSymbol, toSymbol } = req.body;
    if (!fromCoinId || !toCoinId || !amount) return res.status(400).json({ message: "Missing fields" });

    const wallet = await queryOne<{ spot_holdings: Record<string, number> }>(
      "SELECT spot_holdings FROM wallets WHERE user_id = $1",
      [req.user!.id]
    );
    if (!wallet) return res.status(404).json({ message: "Wallet not found" });

    const spotHoldings = wallet.spot_holdings as Record<string, number>;
    if ((spotHoldings[fromCoinId] ?? 0) < amount) {
      return res.status(400).json({ message: `Insufficient ${fromSymbol} balance` });
    }

    const valueInInr = amount * fromPrice;
    const fee = valueInInr * 0.001;
    const toAmount = (valueInInr - fee) / toPrice;

    const newSpot = {
      ...spotHoldings,
      [fromCoinId]: (spotHoldings[fromCoinId] ?? 0) - amount,
      [toCoinId]: (spotHoldings[toCoinId] ?? 0) + toAmount,
    };
    await query(
      "UPDATE wallets SET spot_holdings = $1::jsonb, updated_at = NOW() WHERE user_id = $2",
      [JSON.stringify(newSpot), req.user!.id]
    );

    const txId = generateTxId();
    await query(
      `INSERT INTO transactions (user_id, type, coin_id, coin_symbol, amount, price_per_unit, total_value, fee, tds, tax, net_amount, tx_id)
       VALUES ($1, 'convert', $2, $3, $4, $5, $6, $7, 0, 0, $4, $8)`,
      [req.user!.id, toCoinId, toSymbol, toAmount, toPrice, valueInInr, fee, txId]
    );

    return res.json({
      success: true,
      message: `Converted ${amount} ${fromSymbol} to ${toAmount.toFixed(6)} ${toSymbol}`,
    });
  });

  // ─── TRANSACTIONS ──────────────────────────────────────────────────────────

  app.get("/api/transactions", requireAuth, async (req, res) => {
    const txs = await query<{
      id: number; type: string; coin_id: string; coin_symbol: string; amount: string;
      price_per_unit: string; total_value: string; fee: string; tds: string; tax: string;
      net_amount: string; status: string; tx_id: string; created_at: Date;
    }>(
      "SELECT * FROM transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100",
      [req.user!.id]
    );

    return res.json(txs.map((t) => ({
      id: String(t.id),
      type: t.type,
      coinId: t.coin_id,
      coinSymbol: t.coin_symbol,
      amount: parseFloat(t.amount),
      pricePerUnit: parseFloat(t.price_per_unit),
      totalValue: parseFloat(t.total_value),
      fee: parseFloat(t.fee),
      tds: parseFloat(t.tds),
      tax: parseFloat(t.tax),
      netAmount: parseFloat(t.net_amount),
      status: t.status,
      txId: t.tx_id,
      timestamp: t.created_at,
    })));
  });

  // ─── P2P TRADES ────────────────────────────────────────────────────────────

  app.get("/api/p2p", requireAuth, async (req, res) => {
    const trades = await query<{
      id: number; creator_id: number; taker_id: number | null; type: string;
      coin_id: string; coin_symbol: string; amount: string; price_per_unit: string;
      total_value: string; payment_method: string; status: string; escrow_locked: boolean;
      created_at: Date; creator_username: string; creator_rating: string;
      creator_completed_trades: number; creator_success_rate: string; taker_username: string | null;
    }>(
      `SELECT t.*, u.username as creator_username, u.rating as creator_rating,
              u.completed_trades as creator_completed_trades, u.success_rate as creator_success_rate,
              u2.username as taker_username
       FROM p2p_trades t
       JOIN users u ON t.creator_id = u.id
       LEFT JOIN users u2 ON t.taker_id = u2.id
       WHERE t.status IN ('open', 'escrow_locked', 'payment_sent', 'pending')
          OR t.creator_id = $1 OR t.taker_id = $1
       ORDER BY t.created_at DESC`,
      [req.user!.id]
    );

    return res.json(trades.map((t) => ({
      id: String(t.id),
      type: t.type,
      coinId: t.coin_id,
      coinSymbol: t.coin_symbol,
      amount: parseFloat(t.amount),
      pricePerUnit: parseFloat(t.price_per_unit),
      totalValue: parseFloat(t.total_value),
      traderId: String(t.creator_id),
      traderName: t.creator_username,
      traderRating: parseFloat(t.creator_rating),
      traderCompletedTrades: t.creator_completed_trades,
      traderSuccessRate: parseFloat(t.creator_success_rate),
      status: t.status,
      paymentMethod: t.payment_method,
      createdAt: t.created_at,
      escrowLocked: t.escrow_locked,
      isMyTrade: t.creator_id === req.user!.id || t.taker_id === req.user!.id,
      isCreator: t.creator_id === req.user!.id,
      takerId: t.taker_id ? String(t.taker_id) : null,
      takerName: t.taker_username,
    })));
  });

  app.post("/api/p2p", requireAuth, async (req, res) => {
    const { type, coinId, coinSymbol, amount, pricePerUnit, paymentMethod } = req.body;
    if (!type || !coinId || !amount || !pricePerUnit || !paymentMethod) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const totalValue = amount * pricePerUnit;

    if (type === "sell") {
      const wallet = await queryOne<{ spot_holdings: Record<string, number> }>(
        "SELECT spot_holdings FROM wallets WHERE user_id = $1",
        [req.user!.id]
      );
      if (!wallet) return res.status(404).json({ message: "Wallet not found" });
      const holding = (wallet.spot_holdings as Record<string, number>)[coinId] ?? 0;
      if (holding < amount) return res.status(400).json({ message: `Insufficient ${coinSymbol} balance` });
    }

    const [trade] = await query<{ id: number }>(
      `INSERT INTO p2p_trades (creator_id, type, coin_id, coin_symbol, amount, price_per_unit, total_value, payment_method)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [req.user!.id, type, coinId, coinSymbol, amount, pricePerUnit, totalValue, paymentMethod]
    );

    const systemMsg = type === "sell"
      ? "Trade created. Crypto will be locked in escrow once a buyer accepts."
      : "Trade created. Waiting for a seller to accept your offer.";
    await query(
      "INSERT INTO trade_messages (trade_id, sender_id, sender_name, content, type) VALUES ($1, NULL, 'System', $2, 'system')",
      [trade.id, systemMsg]
    );

    return res.status(201).json({ id: String(trade.id) });
  });

  app.get("/api/p2p/:id", requireAuth, async (req, res) => {
    const tradeId = parseInt(req.params.id);

    const trade = await queryOne<{
      id: number; creator_id: number; taker_id: number | null; type: string;
      coin_id: string; coin_symbol: string; amount: string; price_per_unit: string;
      total_value: string; payment_method: string; status: string; escrow_locked: boolean;
      created_at: Date; creator_username: string; creator_rating: string;
      creator_completed_trades: number; creator_success_rate: string; taker_username: string | null;
    }>(
      `SELECT t.*, u.username as creator_username, u.rating as creator_rating,
              u.completed_trades as creator_completed_trades, u.success_rate as creator_success_rate,
              u2.username as taker_username
       FROM p2p_trades t
       JOIN users u ON t.creator_id = u.id
       LEFT JOIN users u2 ON t.taker_id = u2.id
       WHERE t.id = $1`,
      [tradeId]
    );

    if (!trade) return res.status(404).json({ message: "Trade not found" });

    const messages = await query<{
      id: number; sender_id: number | null; sender_name: string; content: string; type: string; created_at: Date;
    }>(
      "SELECT id, sender_id, sender_name, content, type, created_at FROM trade_messages WHERE trade_id = $1 ORDER BY created_at ASC",
      [tradeId]
    );

    return res.json({
      id: String(trade.id),
      type: trade.type,
      coinId: trade.coin_id,
      coinSymbol: trade.coin_symbol,
      amount: parseFloat(trade.amount),
      pricePerUnit: parseFloat(trade.price_per_unit),
      totalValue: parseFloat(trade.total_value),
      traderId: String(trade.creator_id),
      traderName: trade.creator_username,
      traderRating: parseFloat(trade.creator_rating),
      traderCompletedTrades: trade.creator_completed_trades,
      traderSuccessRate: parseFloat(trade.creator_success_rate),
      status: trade.status,
      paymentMethod: trade.payment_method,
      createdAt: trade.created_at,
      escrowLocked: trade.escrow_locked,
      isMyTrade: trade.creator_id === req.user!.id || trade.taker_id === req.user!.id,
      isCreator: trade.creator_id === req.user!.id,
      takerId: trade.taker_id ? String(trade.taker_id) : null,
      takerName: trade.taker_username,
      messages: messages.map((m) => ({
        id: String(m.id),
        senderId: m.sender_id ? String(m.sender_id) : "system",
        senderName: m.sender_name,
        content: m.content,
        timestamp: m.created_at,
        type: m.type,
      })),
    });
  });

  app.post("/api/p2p/:id/accept", requireAuth, async (req, res) => {
    const tradeId = parseInt(req.params.id);

    const trade = await queryOne<{
      id: number; creator_id: number; taker_id: number | null; type: string;
      coin_id: string; coin_symbol: string; amount: string; price_per_unit: string;
      total_value: string; payment_method: string; status: string;
    }>(
      "SELECT * FROM p2p_trades WHERE id = $1",
      [tradeId]
    );

    if (!trade) return res.status(404).json({ message: "Trade not found" });
    if (trade.status !== "open") return res.status(400).json({ message: "Trade is not open" });
    if (trade.creator_id === req.user!.id) return res.status(400).json({ message: "Cannot accept your own trade" });

    const amount = parseFloat(trade.amount);
    const totalValue = parseFloat(trade.total_value);

    if (trade.type === "sell") {
      const sellerWallet = await queryOne<{ spot_holdings: Record<string, number> }>(
        "SELECT spot_holdings FROM wallets WHERE user_id = $1",
        [trade.creator_id]
      );
      if (!sellerWallet) return res.status(400).json({ message: "Seller wallet not found" });
      const holding = (sellerWallet.spot_holdings as Record<string, number>)[trade.coin_id] ?? 0;
      if (holding < amount) return res.status(400).json({ message: "Seller has insufficient balance" });

      const newSpot = { ...(sellerWallet.spot_holdings as Record<string, number>), [trade.coin_id]: holding - amount };
      await query(
        "UPDATE wallets SET spot_holdings = $1::jsonb, updated_at = NOW() WHERE user_id = $2",
        [JSON.stringify(newSpot), trade.creator_id]
      );
    } else {
      const buyerWallet = await queryOne<{ funding_inr: string }>(
        "SELECT funding_inr FROM wallets WHERE user_id = $1",
        [req.user!.id]
      );
      if (!buyerWallet) return res.status(400).json({ message: "Your wallet not found" });
      if (parseFloat(buyerWallet.funding_inr) < totalValue) {
        return res.status(400).json({ message: "Insufficient INR to accept this trade" });
      }
    }

    await query(
      "UPDATE p2p_trades SET taker_id = $1, status = 'escrow_locked', escrow_locked = TRUE, updated_at = NOW() WHERE id = $2",
      [req.user!.id, tradeId]
    );

    const traderRows = await query<{ username: string }>(
      "SELECT username FROM users WHERE id = $1",
      [req.user!.id]
    );
    const takerName = traderRows[0]?.username ?? "User";
    await query(
      "INSERT INTO trade_messages (trade_id, sender_id, sender_name, content, type) VALUES ($1, NULL, 'System', $2, 'system')",
      [tradeId, `${takerName} accepted the trade! Escrow activated — ${trade.amount} ${trade.coin_symbol} is now locked. Send ₹${parseFloat(trade.total_value).toLocaleString("en-IN")} via ${trade.payment_method}.`]
    );

    return res.json({ message: "Trade accepted, escrow locked" });
  });

  app.post("/api/p2p/:id/payment-sent", requireAuth, async (req, res) => {
    const tradeId = parseInt(req.params.id);

    const trade = await queryOne<{ id: number; creator_id: number; taker_id: number | null; status: string; type: string }>(
      "SELECT id, creator_id, taker_id, status, type FROM p2p_trades WHERE id = $1",
      [tradeId]
    );

    if (!trade) return res.status(404).json({ message: "Trade not found" });
    if (trade.status !== "escrow_locked") return res.status(400).json({ message: "Trade not in escrow" });

    const buyerId = trade.type === "sell" ? trade.taker_id : trade.creator_id;
    if (req.user!.id !== buyerId) return res.status(403).json({ message: "Only the buyer can mark payment sent" });

    await query("UPDATE p2p_trades SET status = 'payment_sent', updated_at = NOW() WHERE id = $1", [tradeId]);

    const userRows = await query<{ username: string }>("SELECT username FROM users WHERE id = $1", [req.user!.id]);
    await query(
      "INSERT INTO trade_messages (trade_id, sender_id, sender_name, content, type) VALUES ($1, $2, $3, $4, 'payment_proof')",
      [tradeId, req.user!.id, userRows[0]?.username ?? "User", "Payment sent! Please verify and release the crypto."]
    );

    return res.json({ message: "Payment marked as sent" });
  });

  app.post("/api/p2p/:id/confirm", requireAuth, async (req, res) => {
    const tradeId = parseInt(req.params.id);

    const trade = await queryOne<{
      id: number; creator_id: number; taker_id: number | null; type: string;
      coin_id: string; coin_symbol: string; amount: string; total_value: string;
      price_per_unit: string; status: string;
    }>(
      "SELECT * FROM p2p_trades WHERE id = $1",
      [tradeId]
    );

    if (!trade) return res.status(404).json({ message: "Trade not found" });
    if (trade.status !== "payment_sent") return res.status(400).json({ message: "Payment not yet sent" });

    const amount = parseFloat(trade.amount);
    const totalValue = parseFloat(trade.total_value);
    const pricePerUnit = parseFloat(trade.price_per_unit);
    const sellerId = trade.type === "sell" ? trade.creator_id : trade.taker_id!;
    const buyerId = trade.type === "sell" ? trade.taker_id! : trade.creator_id;

    if (req.user!.id !== sellerId) return res.status(403).json({ message: "Only the seller can confirm payment" });

    const buyerWallet = await queryOne<{ spot_holdings: Record<string, number>; funding_inr: string }>(
      "SELECT spot_holdings, funding_inr FROM wallets WHERE user_id = $1",
      [buyerId]
    );
    if (!buyerWallet) return res.status(400).json({ message: "Buyer wallet not found" });

    const fee = totalValue * 0.002;
    const tds = totalValue * 0.01;
    const buyerCost = totalValue + fee + tds;

    if (parseFloat(buyerWallet.funding_inr) < buyerCost) {
      return res.status(400).json({ message: "Buyer has insufficient INR" });
    }

    const newBuyerSpot = {
      ...(buyerWallet.spot_holdings as Record<string, number>),
      [trade.coin_id]: ((buyerWallet.spot_holdings as Record<string, number>)[trade.coin_id] ?? 0) + amount,
    };
    await query(
      "UPDATE wallets SET spot_holdings = $1::jsonb, funding_inr = funding_inr - $2, updated_at = NOW() WHERE user_id = $3",
      [JSON.stringify(newBuyerSpot), buyerCost, buyerId]
    );

    await query(
      "UPDATE wallets SET funding_inr = funding_inr + $1, updated_at = NOW() WHERE user_id = $2",
      [totalValue, sellerId]
    );

    await query("UPDATE p2p_trades SET status = 'completed', updated_at = NOW() WHERE id = $1", [tradeId]);
    await query("UPDATE users SET completed_trades = completed_trades + 1 WHERE id = $1 OR id = $2", [buyerId, sellerId]);

    const buyerTxId = generateTxId();
    const sellerTxId = generateTxId();
    await query(
      `INSERT INTO transactions (user_id, type, coin_id, coin_symbol, amount, price_per_unit, total_value, fee, tds, tax, net_amount, tx_id)
       VALUES ($1, 'p2p_buy', $2, $3, $4, $5, $6, $7, $8, 0, $4, $9)`,
      [buyerId, trade.coin_id, trade.coin_symbol, amount, pricePerUnit, totalValue, fee, tds, buyerTxId]
    );
    await query(
      `INSERT INTO transactions (user_id, type, coin_id, coin_symbol, amount, price_per_unit, total_value, fee, tds, tax, net_amount, tx_id)
       VALUES ($1, 'p2p_sell', $2, $3, $4, $5, $6, 0, 0, 0, $6, $7)`,
      [sellerId, trade.coin_id, trade.coin_symbol, amount, pricePerUnit, totalValue, sellerTxId]
    );

    await query(
      "INSERT INTO trade_messages (trade_id, sender_id, sender_name, content, type) VALUES ($1, NULL, 'System', $2, 'system')",
      [tradeId, `Trade completed! ${amount} ${trade.coin_symbol} has been released from escrow to the buyer's wallet.`]
    );

    return res.json({ message: "Trade completed successfully" });
  });

  app.post("/api/p2p/:id/cancel", requireAuth, async (req, res) => {
    const tradeId = parseInt(req.params.id);

    const trade = await queryOne<{
      id: number; creator_id: number; taker_id: number | null; status: string;
      type: string; coin_id: string; amount: string; escrow_locked: boolean;
    }>(
      "SELECT * FROM p2p_trades WHERE id = $1",
      [tradeId]
    );

    if (!trade) return res.status(404).json({ message: "Trade not found" });
    if (trade.creator_id !== req.user!.id && trade.taker_id !== req.user!.id) {
      return res.status(403).json({ message: "Not your trade" });
    }
    if (!["open", "escrow_locked"].includes(trade.status)) {
      return res.status(400).json({ message: "Cannot cancel this trade" });
    }

    if (trade.escrow_locked && trade.type === "sell") {
      const sellerWallet = await queryOne<{ spot_holdings: Record<string, number> }>(
        "SELECT spot_holdings FROM wallets WHERE user_id = $1",
        [trade.creator_id]
      );
      if (sellerWallet) {
        const amount = parseFloat(trade.amount);
        const newSpot = {
          ...(sellerWallet.spot_holdings as Record<string, number>),
          [trade.coin_id]: ((sellerWallet.spot_holdings as Record<string, number>)[trade.coin_id] ?? 0) + amount,
        };
        await query(
          "UPDATE wallets SET spot_holdings = $1::jsonb, updated_at = NOW() WHERE user_id = $2",
          [JSON.stringify(newSpot), trade.creator_id]
        );
      }
    }

    await query("UPDATE p2p_trades SET status = 'cancelled', updated_at = NOW() WHERE id = $1", [tradeId]);
    await query(
      "INSERT INTO trade_messages (trade_id, sender_id, sender_name, content, type) VALUES ($1, NULL, 'System', 'Trade cancelled.', 'system')",
      [tradeId]
    );

    return res.json({ message: "Trade cancelled" });
  });

  app.post("/api/p2p/:id/message", requireAuth, async (req, res) => {
    const tradeId = parseInt(req.params.id);
    const { content } = req.body;
    if (!content?.trim()) return res.status(400).json({ message: "Message cannot be empty" });

    const trade = await queryOne<{ id: number; creator_id: number; taker_id: number | null }>(
      "SELECT id, creator_id, taker_id FROM p2p_trades WHERE id = $1",
      [tradeId]
    );
    if (!trade) return res.status(404).json({ message: "Trade not found" });
    if (trade.creator_id !== req.user!.id && trade.taker_id !== req.user!.id) {
      return res.status(403).json({ message: "Not your trade" });
    }

    await query(
      "INSERT INTO trade_messages (trade_id, sender_id, sender_name, content, type) VALUES ($1, $2, $3, $4, 'text')",
      [tradeId, req.user!.id, req.user!.username, content.trim()]
    );

    return res.json({ message: "Message sent" });
  });

  const httpServer = createServer(app);
  return httpServer;
}

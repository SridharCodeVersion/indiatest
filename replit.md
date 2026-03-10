# BharatKrypto — India's Crypto Exchange Platform

## Overview
A gamified (simulated) crypto exchange platform for India built with Expo React Native.
All trades use virtual balances — no real money or blockchain transactions.

## Architecture

### Frontend (Expo / React Native)
- **Framework**: Expo Router with file-based routing
- **State Management**: React Context (`context/AppContext.tsx`) + AsyncStorage
- **UI Theme**: Dark navy, saffron orange (#FF9933), emerald green (#10B981)
- **Font**: Inter (all weights)

### Backend (Express)
- Serves static Expo build + landing page
- Port: 5000

## Screens

### Tab Navigation (5 tabs)
1. **Home** (`app/(tabs)/index.tsx`) — Portfolio value, watchlist, quick actions
2. **Markets** (`app/(tabs)/markets.tsx`) — Full market list with price filters
3. **Trade** (`app/(tabs)/trade.tsx`) — Buy/Sell with tax breakdown
4. **P2P** (`app/(tabs)/p2p.tsx`) — Peer-to-peer trading with escrow
5. **Portfolio** (`app/(tabs)/portfolio.tsx`) — Holdings, history, tax report

### Sub-screens
- `app/coin/[id].tsx` — Coin detail with chart + trade modal
- `app/wallet.tsx` — Wallet management (Funding/Spot/Futures)
- `app/convert.tsx` — Crypto-to-crypto conversion engine
- `app/p2p-trade/[id].tsx` — P2P trade detail with escrow flow + chat

## Key Features
- **Simulated Prices**: 8 cryptocurrencies (BTC, ETH, BNB, SOL, XRP, DOGE, USDT, e₹) with live price updates every 2.5s
- **Indian Tax Compliance**: 30% on profits + 1% TDS on all trades
- **Platform Revenue**: 0.2% trading fee tracked
- **Escrow System**: 6-step escrow flow for P2P trades
- **Digital e-Rupee (CBDC)**: e₹ trading pairs
- **Reputation System**: Trader trust scores and completion rates
- **Wallet Types**: Funding (INR/e₹), Spot (crypto), Futures

## Supported Cryptocurrencies
- Bitcoin (BTC) — ₹58L range
- Ethereum (ETH) — ₹2.6L range
- BNB — ₹37,500 range
- Solana (SOL) — ₹12,800 range
- XRP — ₹48 range
- Dogecoin (DOGE) — ₹13.5 range
- Tether (USDT) — ₹84 (stable)
- Digital e-Rupee (e₹) — ₹1.00 (pegged)

## Workflows
- **Start Backend**: `npm run server:dev` — Express server on port 5000
- **Start Frontend**: `npm run expo:dev` — Expo dev server on port 8081

## Notes
- This is a PROTOTYPE — no real money, no real blockchain, no real banking
- Data persists via AsyncStorage
- Prices update every 2.5 seconds with simulated market movements

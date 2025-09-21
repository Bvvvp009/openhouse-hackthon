# HedgeAgent - One-Click On-Chain Hedging

AI-powered cryptocurrency hedging assistant that helps users protect their crypto portfolios through strategic on-chain hedging.

## Features

- 🤖 **AI Chat Interface** - ChatGPT-style conversation with Perplexity AI
- 💰 **Real-time Price Feeds** - Live ETH/BTC prices via CoinGecko API
- 🛡️ **One-Click Hedging** - Execute hedge positions on GMX v2
- 🔗 **Wallet Integration** - Connect with MetaMask via RainbowKit
- 📊 **Risk Management** - Automated position sizing and leverage

## Quick Start

1. **Install dependencies:**
```bash
npm install
```

2. **Set up environment variables:**
```bash
cp .env.example .env.local
```

3. **Add your API keys to `.env.local`:**
```env
# Required: WalletConnect Project ID (prevents 403 errors)
NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=your_project_id_here

# Optional: Perplexity AI for enhanced responses
PERPLEXITY_API_KEY=your_perplexity_api_key_here

# Optional: Moralis for token balances
NEXT_PUBLIC_MORALIS_API_KEY=your_moralis_api_key_here
```

4. **Get WalletConnect Project ID:**
   - Visit: https://cloud.walletconnect.com/
   - Create free account
   - Create new project
   - Copy Project ID to `.env.local`

5. **Run development server:**
```bash
npm run dev
```

6. **Open:** http://localhost:3000

## API Keys Setup

### Required: WalletConnect Project ID
- **Why:** Prevents 403 errors in console
- **Get:** https://cloud.walletconnect.com/
- **Cost:** Free

### Optional: Perplexity AI
- **Why:** Enhanced AI responses vs rule-based
- **Get:** https://www.perplexity.ai/settings/api
- **Cost:** Pay-per-use

### Optional: Moralis API
- **Why:** Enhanced token balance fetching
- **Get:** https://moralis.io/
- **Cost:** Free tier available

## Usage

1. **Connect Wallet** - Click "Connect Wallet" button
2. **Chat with Agent** - Ask about your holdings or hedging
3. **Toggle AI Mode** - Switch between rule-based and Perplexity AI
4. **Execute Hedges** - Say "hedge 50% at 2x" to open positions

## Example Commands

- "Show my balance"
- "I want to hedge my ETH"
- "How can I protect my portfolio?"
- "hedge 50% at 2x"
- "What's the current ETH price?"

## Tech Stack

- **Frontend:** Next.js 15 + TypeScript + Tailwind CSS
- **Web3:** Wagmi + RainbowKit + Viem
- **AI:** Perplexity API + Rule-based fallback
- **Prices:** CoinGecko + CoinCap APIs
- **Protocols:** GMX v2 (Arbitrum testnet/mainnet)

## Network Support

- **Testnet:** Arbitrum Sepolia (for testing)
- **Mainnet:** Arbitrum One (production)

## Development

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## Troubleshooting

### WalletConnect 403 Errors
- Add valid `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` to `.env.local`
- Get free project ID from https://cloud.walletconnect.com/

### Perplexity API Issues
- Check API key is valid
- Verify account has credits
- App falls back to rule-based responses automatically

### Price Feed Issues
- CoinGecko API is free but has rate limits
- App uses multiple fallback sources
- Check network connectivity

## License

MIT License - see LICENSE file for details.
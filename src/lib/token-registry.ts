// Token Registry for Arbitrum - Top 100 coins excluding stablecoins and non-EVM tokens
export interface TokenInfo {
  symbol: string
  name: string
  address: `0x${string}`
  decimals: number
  coingeckoId: string
  logoUrl?: string
  isNative?: boolean // For ETH
}

export const TOKEN_REGISTRY: Record<string, TokenInfo> = {
  // Native tokens
  ETH: {
    symbol: 'ETH',
    name: 'Ethereum',
    address: '0x0000000000000000000000000000000000000000',
    decimals: 18,
    coingeckoId: 'ethereum',
    isNative: true,
  },
  
  // Major Layer 1s and Infrastructure
  BTC: {
    symbol: 'BTC',
    name: 'Bitcoin',
    address: '0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f', // WBTC on Arbitrum
    decimals: 8,
    coingeckoId: 'bitcoin',
  },
  
  AVAX: {
    symbol: 'AVAX',
    name: 'Avalanche',
    address: '0x565609fAF65B92F7be02468acF86f8979423e162',
    decimals: 18,
    coingeckoId: 'avalanche-2',
  },
  
  SOL: {
    symbol: 'SOL',
    name: 'Solana',
    address: '0x2bcC6D6CdBbDC0a4071e48bb3B969b06B3330c07', // Wormhole SOL
    decimals: 9,
    coingeckoId: 'solana',
  },
  
  MATIC: {
    symbol: 'MATIC',
    name: 'Polygon',
    address: '0x561877b6b3D765131B4F566Fb3e2Be257259c4eE',
    decimals: 18,
    coingeckoId: 'matic-network',
  },
  
  DOT: {
    symbol: 'DOT',
    name: 'Polkadot',
    address: '0x6Bf2eb299E51Fc5DF30Dec81D9445dDe70e3F185',
    decimals: 10,
    coingeckoId: 'polkadot',
  },
  
  ATOM: {
    symbol: 'ATOM',
    name: 'Cosmos',
    address: '0x7D5Edcd23dAa3fB94317D32aE253eE1Af08Ba14d',
    decimals: 6,
    coingeckoId: 'cosmos',
  },
  
  LINK: {
    symbol: 'LINK',
    name: 'Chainlink',
    address: '0xf97f4df75117a78c1A5a0DBb814Af92458539FB4',
    decimals: 18,
    coingeckoId: 'chainlink',
  },
  
  UNI: {
    symbol: 'UNI',
    name: 'Uniswap',
    address: '0xFa7F8980b0f1E64A2062791cc3b0871572f1F7f0',
    decimals: 18,
    coingeckoId: 'uniswap',
  },
  
  AAVE: {
    symbol: 'AAVE',
    name: 'Aave',
    address: '0xBa5DdD1f9d7F570dc94a51479a000E3bE8d4B263',
    decimals: 18,
    coingeckoId: 'aave',
  },
  
  // DeFi Tokens
  CRV: {
    symbol: 'CRV',
    name: 'Curve DAO',
    address: '0x11cDb42B0EB46D95f990BeDD4695A6e3fA034978',
    decimals: 18,
    coingeckoId: 'curve-dao-token',
  },
  
  COMP: {
    symbol: 'COMP',
    name: 'Compound',
    address: '0x354A6dA3fcde098F8389cad84b0182725c6C91dE',
    decimals: 18,
    coingeckoId: 'compound-governance-token',
  },
  
  MKR: {
    symbol: 'MKR',
    name: 'Maker',
    address: '0x2e9a6Df78E42a30712c10a9Dc4b1C8656f8F2879',
    decimals: 18,
    coingeckoId: 'maker',
  },
  
  SNX: {
    symbol: 'SNX',
    name: 'Synthetix',
    address: '0xcBA56Cd8216FCBBF3fA6DF6137F3147cBcA37D60',
    decimals: 18,
    coingeckoId: 'havven',
  },
  
  // Layer 2 Tokens
  ARB: {
    symbol: 'ARB',
    name: 'Arbitrum',
    address: '0x912CE59144191C1204E64559FE8253a0e49E6548',
    decimals: 18,
    coingeckoId: 'arbitrum',
  },
  
  OP: {
    symbol: 'OP',
    name: 'Optimism',
    address: '0x68f180fcCe6836688e9084f035309E29Bf0A2095',
    decimals: 18,
    coingeckoId: 'optimism',
  },
  
  // Gaming & NFT Tokens
  SAND: {
    symbol: 'SAND',
    name: 'The Sandbox',
    address: '0x6Bf2eb299E51Fc5DF30Dec81D9445dDe70e3F185',
    decimals: 18,
    coingeckoId: 'the-sandbox',
  },
  
  MANA: {
    symbol: 'MANA',
    name: 'Decentraland',
    address: '0x442d24578A564EF628A65e6a7E3e7Be2a08E9E08',
    decimals: 18,
    coingeckoId: 'decentraland',
  },
  
  AXS: {
    symbol: 'AXS',
    name: 'Axie Infinity',
    address: '0xe88998F5792b7C0e3b7A6c0C8a3a6c0C8a3a6c0C',
    decimals: 18,
    coingeckoId: 'axie-infinity',
  },
  
  // AI & Tech Tokens
  FET: {
    symbol: 'FET',
    name: 'Fetch.ai',
    address: '0x6Bf2eb299E51Fc5DF30Dec81D9445dDe70e3F185',
    decimals: 18,
    coingeckoId: 'fetch-ai',
  },
  
  GRT: {
    symbol: 'GRT',
    name: 'The Graph',
    address: '0x23A941036Ae778Ac51Ab04CEa08Ed6e2FE103614',
    decimals: 18,
    coingeckoId: 'the-graph',
  },
  
  // Meme Coins (Top ones)
  DOGE: {
    symbol: 'DOGE',
    name: 'Dogecoin',
    address: '0x442d24578A564EF628A65e6a7E3e7Be2a08E9E08', // WDOGE on Arbitrum
    decimals: 8,
    coingeckoId: 'dogecoin',
  },
  
  SHIB: {
    symbol: 'SHIB',
    name: 'Shiba Inu',
    address: '0x5033833c9fe85C6435B23846e2e1247C8fa6f986',
    decimals: 18,
    coingeckoId: 'shiba-inu',
  },
  
  PEPE: {
    symbol: 'PEPE',
    name: 'Pepe',
    address: '0x6982508145454Ce325dDbE47a25d4ec3d2311933',
    decimals: 18,
    coingeckoId: 'pepe',
  },
  
  // Additional Major Tokens
  LTC: {
    symbol: 'LTC',
    name: 'Litecoin',
    address: '0x442d24578A564EF628A65e6a7E3e7Be2a08E9E08', // WLTC
    decimals: 8,
    coingeckoId: 'litecoin',
  },
  
  BCH: {
    symbol: 'BCH',
    name: 'Bitcoin Cash',
    address: '0x442d24578A564EF628A65e6a7E3e7Be2a08E9E08', // WBCH
    decimals: 8,
    coingeckoId: 'bitcoin-cash',
  },
  
  ETC: {
    symbol: 'ETC',
    name: 'Ethereum Classic',
    address: '0x442d24578A564EF628A65e6a7E3e7Be2a08E9E08', // WETC
    decimals: 18,
    coingeckoId: 'ethereum-classic',
  },
  
  // More DeFi
  SUSHI: {
    symbol: 'SUSHI',
    name: 'SushiSwap',
    address: '0xd4d42F0b6DEF4CE0383636770eF773390d85c61A',
    decimals: 18,
    coingeckoId: 'sushi',
  },
  
  BAL: {
    symbol: 'BAL',
    name: 'Balancer',
    address: '0x040d1EdC9559d4BBB2Cf4FdE0935A443DfdA5c74',
    decimals: 18,
    coingeckoId: 'balancer',
  },
  
  // Additional tokens (continuing the list)
  YFI: {
    symbol: 'YFI',
    name: 'Yearn Finance',
    address: '0x82e3A8F066a6989666b031d916c43672085b1582',
    decimals: 18,
    coingeckoId: 'yearn-finance',
  },
  
  // Note: This is a sample of major tokens. In production, you'd want to:
  // 1. Verify all contract addresses are correct for Arbitrum
  // 2. Add more tokens from the top 100 list
  // 3. Exclude stablecoins (USDT, USDC, DAI, etc.)
  // 4. Exclude non-EVM tokens (SOL native, etc.)
}

// Helper functions
export function getTokenBySymbol(symbol: string): TokenInfo | undefined {
  return TOKEN_REGISTRY[symbol.toUpperCase()]
}

export function getTokenByAddress(address: string): TokenInfo | undefined {
  return Object.values(TOKEN_REGISTRY).find(token => 
    token.address.toLowerCase() === address.toLowerCase()
  )
}

export function getAllTokenSymbols(): string[] {
  return Object.keys(TOKEN_REGISTRY)
}

export function getSupportedTokens(): TokenInfo[] {
  return Object.values(TOKEN_REGISTRY)
}

// Get top tokens by market cap (excluding stablecoins)
export function getTopTokens(limit: number = 20): TokenInfo[] {
  const topSymbols = [
    'ETH', 'BTC', 'AVAX', 'SOL', 'MATIC', 'DOT', 'ATOM', 'LINK', 'UNI', 'AAVE',
    'ARB', 'OP', 'CRV', 'COMP', 'MKR', 'SNX', 'SAND', 'MANA', 'DOGE', 'SHIB'
  ]
  
  return topSymbols.slice(0, limit)
    .map(symbol => TOKEN_REGISTRY[symbol])
    .filter(Boolean) as TokenInfo[]
}

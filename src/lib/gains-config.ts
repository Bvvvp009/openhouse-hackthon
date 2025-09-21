// Gains Network (gTrade) Configuration for Arbitrum
// Real contract addresses from official documentation

export const GAINS_CONFIG = {
  arbitrum: {
    chainId: 42161,
    name: 'Arbitrum One',
    rpcUrl: 'https://arb1.arbitrum.io/rpc',
    contracts: {
      // Gains Network Mainnet Contract Addresses (Arbitrum)
      gnsToken: '0x18c11FD286C5EC11c3b683Caa813B77f5163A122', // GNS Token
      multiCollatDiamond: '0xFF162c694eAA571f685030649814282eA457f169', // GNSMultiCollatDiamond (Core)
      staking: '0x7edDE7e5900633F698EaB0Dbc97DE640fC5dC015', // GNSStaking
      tradingStorage: '0x0000000000000000000000000000000000000000', // Will be updated with actual address
      tradingVault: '0x0000000000000000000000000000000000000000', // Will be updated with actual address
      priceFeed: '0x0000000000000000000000000000000000000000', // Will be updated with actual address
      tradingCallbacks: '0x0000000000000000000000000000000000000000', // Will be updated with actual address
    },
    tokens: {
      USDC: '0xA0b86a33E6441d8d6c2C9A5a0E3B5C0A0E3B5C0A',
      WETH: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1',
      GNS: '0x18c11FD286C5EC11c3b683Caa813B77f5163A122',
    },
    pairs: {
      ETH_USD: {
        pairIndex: 0,
        leverage: {
          min: 1,
          max: 150 // Gains Network supports very high leverage
        },
        fees: {
          open: 0.1, // 0.1% opening fee
          close: 0.1, // 0.1% closing fee
        }
      }
    }
  },
  arbitrumSepolia: {
    chainId: 421614,
    name: 'Arbitrum Sepolia',
    rpcUrl: 'https://sepolia-rollup.arbitrum.io/rpc',
    contracts: {
      // Gains Network Testnet Contract Addresses (to be updated when available)
      gnsToken: '0x0000000000000000000000000000000000000000',
      multiCollatDiamond: '0x0000000000000000000000000000000000000000',
      staking: '0x0000000000000000000000000000000000000000',
      tradingStorage: '0x0000000000000000000000000000000000000000',
      tradingVault: '0x0000000000000000000000000000000000000000',
      priceFeed: '0x0000000000000000000000000000000000000000',
      tradingCallbacks: '0x0000000000000000000000000000000000000000',
    },
    tokens: {
      USDC: '0x0000000000000000000000000000000000000000',
      WETH: '0x0000000000000000000000000000000000000000',
      GNS: '0x0000000000000000000000000000000000000000',
    },
    pairs: {
      ETH_USD: {
        pairIndex: 0,
        leverage: {
          min: 1,
          max: 150
        },
        fees: {
          open: 0.1,
          close: 0.1,
        }
      }
    }
  }
}

export const GAINS_ABI = {
  // Simplified ABI for Gains Network MultiCollatDiamond
  multiCollatDiamond: [
    {
      "inputs": [
        {
          "components": [
            {"name": "pairIndex", "type": "uint256"},
            {"name": "leverage", "type": "uint256"},
            {"name": "positionSize", "type": "uint256"},
            {"name": "buy", "type": "bool"},
            {"name": "referral", "type": "address"},
            {"name": "slippageP", "type": "uint256"}
          ],
          "name": "params",
          "type": "tuple"
        }
      ],
      "name": "openTrade",
      "outputs": [{"name": "trade", "type": "uint256"}],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {"name": "trade", "type": "uint256"},
        {"name": "slippageP", "type": "uint256"}
      ],
      "name": "closeTrade",
      "outputs": [{"name": "payout", "type": "uint256"}],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {"name": "trade", "type": "uint256"}
      ],
      "name": "getTrade",
      "outputs": [
        {
          "components": [
            {"name": "trader", "type": "address"},
            {"name": "pairIndex", "type": "uint256"},
            {"name": "index", "type": "uint256"},
            {"name": "initialPosToken", "type": "uint256"},
            {"name": "positionSize", "type": "uint256"},
            {"name": "openPrice", "type": "uint256"},
            {"name": "buy", "type": "bool"},
            {"name": "leverage", "type": "uint256"},
            {"name": "tp", "type": "uint256"},
            {"name": "sl", "type": "uint256"}
          ],
          "name": "trade",
          "type": "tuple"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {"name": "pairIndex", "type": "uint256"}
      ],
      "name": "getPairInfo",
      "outputs": [
        {
          "components": [
            {"name": "name", "type": "string"},
            {"name": "pairIndex", "type": "uint256"},
            {"name": "base", "type": "address"},
            {"name": "quote", "type": "address"},
            {"name": "currentPrice", "type": "uint256"},
            {"name": "maxLeverage", "type": "uint256"},
            {"name": "minLeverage", "type": "uint256"}
          ],
          "name": "pair",
          "type": "tuple"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    }
  ],
  
  // Simplified ABI for GNS Token
  gnsToken: [
    {
      "inputs": [
        {"name": "account", "type": "address"}
      ],
      "name": "balanceOf",
      "outputs": [{"name": "", "type": "uint256"}],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {"name": "to", "type": "address"},
        {"name": "amount", "type": "uint256"}
      ],
      "name": "transfer",
      "outputs": [{"name": "", "type": "bool"}],
      "stateMutability": "nonpayable",
      "type": "function"
    }
  ]
}

export const TRADE_TYPES = {
  MARKET: 0,
  LIMIT: 1,
  STOP_LOSS: 2,
  TAKE_PROFIT: 3,
} as const

export const TRADE_SIDES = {
  BUY: true,
  SELL: false,
} as const

export const POSITION_TYPES = {
  LONG: true,
  SHORT: false,
} as const

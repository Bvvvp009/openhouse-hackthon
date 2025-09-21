// GMX v2 Configuration for Arbitrum Mainnet and Testnet

export const GMX_V2_CONFIG = {
  arbitrum: {
    chainId: 42161,
    name: 'Arbitrum One',
    rpcUrl: 'https://arb1.arbitrum.io/rpc',
    contracts: {
      // GMX v2 Mainnet Contract Addresses (as of 2024)
      orderRouter: '0x7452c558d45f8afC8c83dAe62C3f9A1b19c4f1A5', // OrderRouter
      exchangeRouter: '0x7C68C7866A64FA2160F78EEaE12217FFbf871fa8', // ExchangeRouter
      dataStore: '0xFD70de6b91282D8017aA4E741e9Ae325CAb992d8', // DataStore
      reader: '0x38d91ED96283d62182Fc6d9905E064EA32291298', // Reader
      marketFactory: '0x6Fc9383486c163fA48becdEC79d6058f984f62cA', // MarketFactory
      oracle: '0x38d91ED96283d62182Fc6d9905E064EA32291298', // Oracle
    },
    tokens: {
      USDC: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', // Real USDC on Arbitrum
      WETH: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1',
    }
  },
  arbitrumSepolia: {
    chainId: 421614,
    name: 'Arbitrum Sepolia',
    rpcUrl: 'https://sepolia-rollup.arbitrum.io/rpc',
    contracts: {
      // GMX v2 not deployed on Arbitrum Sepolia testnet
      // Using a simple test contract for MetaMask testing
      orderRouter: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238', // USDC contract for testing
      exchangeRouter: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
      dataStore: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
      reader: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
      marketFactory: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
      oracle: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
    },
    tokens: {
      USDC: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238', // Real USDC on Arbitrum Sepolia
      WETH: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238', // Using USDC for testing
    }
  }
}

export const GMX_V2_ABI = {
  // Simplified ABI for OrderRouter
  orderRouter: [
    {
      "inputs": [
        {
          "components": [
            {"name": "market", "type": "address"},
            {"name": "initialCollateralToken", "type": "address"},
            {"name": "initialCollateralDeltaAmount", "type": "uint256"},
            {"name": "swapPath", "type": "address[]"},
            {"name": "sizeDeltaUsd", "type": "uint256"},
            {"name": "triggerPrice", "type": "uint256"},
            {"name": "acceptablePrice", "type": "uint256"},
            {"name": "executionFee", "type": "uint256"},
            {"name": "callbackGasLimit", "type": "uint256"},
            {"name": "minOutputAmount", "type": "uint256"}
          ],
          "name": "params",
          "type": "tuple"
        }
      ],
      "name": "createOrder",
      "outputs": [{"name": "bytes32", "type": "bytes32"}],
      "stateMutability": "payable",
      "type": "function"
    },
    {
      "inputs": [
        {"name": "orderKey", "type": "bytes32"}
      ],
      "name": "cancelOrder",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {"name": "orderKey", "type": "bytes32"}
      ],
      "name": "executeOrder",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    }
  ],
  
  // Simplified ABI for ExchangeRouter
  exchangeRouter: [
    {
      "inputs": [
        {
          "components": [
            {"name": "receiver", "type": "address"},
            {"name": "callbackContract", "type": "address"},
            {"name": "market", "type": "address"},
            {"name": "initialCollateralToken", "type": "address"},
            {"name": "initialCollateralDeltaAmount", "type": "uint256"},
            {"name": "swapPath", "type": "address[]"},
            {"name": "sizeDeltaUsd", "type": "uint256"},
            {"name": "triggerPrice", "type": "uint256"},
            {"name": "acceptablePrice", "type": "uint256"},
            {"name": "executionFee", "type": "uint256"},
            {"name": "callbackGasLimit", "type": "uint256"},
            {"name": "minOutputAmount", "type": "uint256"}
          ],
          "name": "params",
          "type": "tuple"
        }
      ],
      "name": "createOrder",
      "outputs": [{"name": "bytes32", "type": "bytes32"}],
      "stateMutability": "payable",
      "type": "function"
    }
  ]
}

export const ORDER_TYPES = {
  MARKET_INCREASE: 0,
  MARKET_DECREASE: 1,
  LIMIT_INCREASE: 2,
  LIMIT_DECREASE: 3,
  STOP_LOSS_DECREASE: 4,
  TAKE_PROFIT_DECREASE: 5,
} as const

export const POSITION_TYPES = {
  LONG: 0,
  SHORT: 1,
} as const

export const ORDER_EXECUTION_TYPES = {
  MARKET: 0,
  LIMIT: 1,
  STOP: 2,
  STOP_LIMIT: 3,
} as const

import { arbitrum, arbitrumSepolia } from 'wagmi/chains'

export const SUPPORTED_CHAINS = [arbitrum, arbitrumSepolia]

// GMX v2 Testnet Contracts (Arbitrum Sepolia)
export const GMX_V2_TESTNET = {
  chainId: 421614, // Arbitrum Sepolia
  contracts: {
    positionRouter: '0x195256074192170d1530426a6DF1E69752e4E199',
    router: '0x7F1EAB0d83a9d0b4cFDf77156569AbAbd2B0c844',
    vault: '0x6e5d1B476b43a7b49720Ce5d1cBD793eAAbbE5B7',
    usdc: '0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d', // Test USDC
  }
}

// GMX v2 Mainnet Contracts (Arbitrum One)
export const GMX_V2_MAINNET = {
  chainId: 42161, // Arbitrum One
  contracts: {
    positionRouter: '0xb87a436B93fFE9D75c5cFA7bAcFff96430b09868',
    router: '0xaBBc5F99639c9B6bCb58544ddf04EFA6802F4064',
    vault: '0x489ee077994B6658eAfA855C308275EAd8097C4A',
    usdc: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', // USDC
  }
}

export const getGmxConfig = (chainId: number) => {
  return chainId === 421614 ? GMX_V2_TESTNET : GMX_V2_MAINNET
}

// Chainlink Price Feeds
export const PRICE_FEEDS = {
  421614: { // Arbitrum Sepolia
    ETH: '0x62CAe0FA2da220f43a72FcC1Ef8dcB39d1D6e177',
    BTC: '0x6ce185860a4963106506C203335A2910413708e9',
  },
  42161: { // Arbitrum One
    ETH: '0x639Fe6ab55C921f74e7fac1ee960C0B6293ba612',
    BTC: '0x6ce185860a4963106506C203335A2910413708e9',
  }
}

import { parseEther, formatEther } from 'viem'
import { getGmxConfig } from './config'

// GMX v2 ABI fragments
export const GMX_ABI = {
  vault: [
    'function getMinPrice(address token) view returns (uint256)',
    'function getMaxPrice(address token) view returns (uint256)',
    'function tokenToUsdMin(address token, uint256 tokenAmount) view returns (uint256)',
    'function usdToTokenMax(address token, uint256 usdAmount) view returns (uint256)',
    'function getPositionKey(address account, address collateralToken, address indexToken, bool isLong) view returns (bytes32)',
    'function getPosition(address account, address collateralToken, address indexToken, bool isLong) view returns (tuple(uint256 size, uint256 collateral, uint256 averagePrice, uint256 entryFundingRate, uint256 reserveAmount, int256 realisedPnl, uint256 lastIncreasedTime, uint256 hasProfit, uint256 markPrice))',
  ],
  positionRouter: [
    'function createIncreasePosition(address[] memory _path, address _indexToken, uint256 _amountIn, uint256 _minOut, uint256 _sizeDelta, bool _isLong, uint256 _acceptablePrice, uint256 _executionFee, bytes32 _referralCode, address _callbackTarget) payable',
    'function createDecreasePosition(address[] memory _path, address _indexToken, uint256 _collateralDelta, uint256 _sizeDelta, bool _isLong, address _receiver, uint256 _acceptablePrice, uint256 _minOut, uint256 _executionFee, bool _withdrawETH, address _callbackTarget)',
  ]
} as const

export interface HedgeParams {
  asset: string
  amount: number // USD amount
  leverage: number
  isLong: boolean // false for short (hedge)
}

export interface Position {
  size: bigint
  collateral: bigint
  averagePrice: bigint
  entryFundingRate: bigint
  reserveAmount: bigint
  realisedPnl: bigint
  lastIncreasedTime: bigint
  hasProfit: boolean
  markPrice: bigint
}

export class GmxHedgeAgent {
  private chainId: number

  constructor(chainId: number) {
    this.chainId = chainId
  }

  getConfig() {
    return getGmxConfig(this.chainId)
  }

  // Calculate required collateral for position
  calculateCollateral(params: HedgeParams, price: number): bigint {
    const sizeUSD = BigInt(Math.floor(params.amount * 1e30)) // Convert to wei
    const collateralUSD = sizeUSD / BigInt(params.leverage)
    return collateralUSD
  }

  // Calculate position size in tokens
  calculatePositionSize(params: HedgeParams, price: number): bigint {
    const sizeUSD = BigInt(Math.floor(params.amount * 1e30))
    const tokenPrice = BigInt(Math.floor(price * 1e30))
    return sizeUSD / tokenPrice
  }

  // Get current ETH price (simulated)
  async getCurrentPrice(): Promise<number> {
    // In real implementation, fetch from Chainlink or GMX
    return 4500 // Mock ETH price
  }

  // Simulate opening a hedge position
  async openHedgePosition(params: HedgeParams): Promise<{
    success: boolean
    txHash?: string
    positionSize?: string
    collateral?: string
  }> {
    try {
      const price = await this.getCurrentPrice()
      const collateral = this.calculateCollateral(params, price)
      const positionSize = this.calculatePositionSize(params, price)

      // Simulate transaction
      const txHash = `0x${Math.random().toString(16).substr(2, 64)}`

      return {
        success: true,
        txHash,
        positionSize: formatEther(positionSize),
        collateral: formatEther(collateral)
      }
    } catch (error) {
      console.error('Error opening hedge position:', error)
      return { success: false }
    }
  }

  // Get user's positions
  async getPositions(account: string): Promise<Position[]> {
    // In real implementation, query GMX contracts
    // For now, return mock data
    return []
  }

  // Close a position
  async closePosition(positionKey: string): Promise<{
    success: boolean
    txHash?: string
  }> {
    try {
      // Simulate closing position
      const txHash = `0x${Math.random().toString(16).substr(2, 64)}`
      return { success: true, txHash }
    } catch (error) {
      console.error('Error closing position:', error)
      return { success: false }
    }
  }
}


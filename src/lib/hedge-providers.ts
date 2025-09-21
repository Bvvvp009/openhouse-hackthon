// Unified hedge provider system supporting multiple protocols
import { useGmxHedge } from '../hooks/useGmxHedge'
import { useGainsHedge } from '../hooks/useGainsHedge'
import { tradeRouter, RouteOptimization } from './trade-router'
import { storageManager, StoredTrade } from './storage-manager'

// Union type for hedge execution results
type HedgeExecutionResult = 
  | { success: boolean; orderKey?: string; error?: string }
  | { success: boolean; tradeId?: string; error?: string }
  | { success: boolean; orderId: string; transactionData: unknown; requiresWalletApproval: boolean; contractAddress: string; calldata: string }

export type HedgeProvider = 'gmx' | 'gains' | 'auto'

export interface UnifiedHedgeParams {
  amount: string
  leverage: number
  direction: 'long' | 'short'
  provider?: HedgeProvider
  urgency?: 'low' | 'medium' | 'high'
  maxSlippage?: number
  maxCost?: number
  userAddress?: string
  forceDirectExecution?: boolean
}

export interface UnifiedHedgeResult {
  success: boolean
  provider: HedgeProvider
  orderId?: string
  transactionHash?: string
  error?: string
  routingInfo?: RouteOptimization
  storedTrade?: StoredTrade
  contractAddress?: string
  calldata?: string
  requiresWalletApproval?: boolean
  transactionData?: {
    contractAddress: string
    calldata: string
    value: string
    gasEstimate: string
    abi: unknown
  }
}

export interface HedgeProviderInfo {
  id: HedgeProvider
  name: string
  description: string
  maxLeverage: number
  minAmount: string
  liquidity: string
  fees: string
  supportedAssets: string[]
}

export const HEDGE_PROVIDERS: Record<HedgeProvider, HedgeProviderInfo> = {
  gmx: {
    id: 'gmx',
    name: 'GMX v2',
    description: 'Decentralized perpetual exchange with deep liquidity',
    maxLeverage: 50,
    minAmount: '$5',
    liquidity: '$388.81M TVL',
    fees: 'Low fees with GLP model',
    supportedAssets: ['ETH', 'BTC', 'ARB', 'LINK', 'UNI']
  },
  gains: {
    id: 'gains',
    name: 'Gains Network',
    description: 'High-leverage trading with 150x max leverage',
    maxLeverage: 150,
    minAmount: '$10',
    liquidity: 'High liquidity with GNS token',
    fees: 'Competitive trading fees',
    supportedAssets: ['ETH', 'BTC', 'ARB', 'SOL', 'AVAX', 'MATIC']
  },
  auto: {
    id: 'auto',
    name: 'Auto-Select',
    description: 'Automatically choose best provider based on amount and leverage',
    maxLeverage: 150,
    minAmount: '$5',
    liquidity: 'Best available',
    fees: 'Optimized',
    supportedAssets: ['ETH', 'BTC', 'ARB', 'LINK', 'UNI', 'SOL', 'AVAX', 'MATIC']
  }
}

/**
 * Hook that provides unified hedge execution across multiple providers
 */
export function useUnifiedHedge(network: 'arbitrum' | 'arbitrumSepolia') {
  const gmxHedge = useGmxHedge({ network })
  const gainsHedge = useGainsHedge({ network })

  /**
   * Execute hedge with automatic provider selection and routing optimization
   */
  const executeHedge = async (params: UnifiedHedgeParams): Promise<UnifiedHedgeResult> => {
    // Get optimal routing
    const routingInfo = tradeRouter.findBestRoute({
      amount: params.amount,
      leverage: params.leverage,
      direction: params.direction,
      urgency: params.urgency || 'medium',
      maxSlippage: params.maxSlippage,
      maxCost: params.maxCost
    })

    const selectedProvider = params.provider === 'auto' 
      ? routingInfo.bestRoute.provider 
      : params.provider || routingInfo.bestRoute.provider

    console.log(`🎯 Selected provider: ${selectedProvider}`)
    console.log(`🛣️ Routing reason: ${routingInfo.routingReason}`)

    try {
      let result: HedgeExecutionResult
      
      // Check if we should use MCP server for execution
      const shouldUseMCP = !params.forceDirectExecution && (
        process.env.NODE_ENV === 'development' || 
        params.amount.startsWith('$') || 
        params.leverage > 10
      )
      
      if (shouldUseMCP) {
        console.log('🔄 Using MCP server for hedge execution...')
        
        // Call MCP server to prepare transaction
        try {
          const mcpResponse = await fetch('/api/mcp-execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'execute_hedge',
              params: {
                amount: params.amount,
                leverage: params.leverage,
                direction: params.direction,
                network: network,
                userAddress: params.userAddress || '0x0000000000000000000000000000000000000000'
              }
            })
          })
          
          const mcpData = await mcpResponse.json()
          
          if (mcpData.success) {
            result = {
              success: true,
              orderId: `mcp_${Date.now()}`,
              transactionData: mcpData.transactionData,
              requiresWalletApproval: mcpData.requiresWalletApproval,
              contractAddress: mcpData.transactionData?.contractAddress,
              calldata: mcpData.transactionData?.calldata
            }
          } else {
            throw new Error(mcpData.error || 'MCP execution failed')
          }
        } catch (mcpError) {
          console.warn('MCP execution failed, falling back to direct execution:', mcpError)
          // Fall back to direct execution
          if (selectedProvider === 'gmx') {
            result = await gmxHedge.executeHedge({
              amount: params.amount,
              leverage: params.leverage,
              direction: params.direction
            })
          } else {
            result = await gainsHedge.executeHedge({
              amount: params.amount,
              leverage: params.leverage,
              direction: params.direction
            })
          }
        }
      } else {
        // Direct execution
        if (selectedProvider === 'gmx') {
          result = await gmxHedge.executeHedge({
            amount: params.amount,
            leverage: params.leverage,
            direction: params.direction
          })
        } else {
          result = await gainsHedge.executeHedge({
            amount: params.amount,
            leverage: params.leverage,
            direction: params.direction
          })
        }
      }

      if (result.success) {
        // Store trade in localStorage
        const getOrderId = (r: HedgeExecutionResult): string => {
          if ('orderId' in r) return r.orderId
          if ('orderKey' in r) return r.orderKey || ''
          if ('tradeId' in r) return r.tradeId || ''
          return `trade_${Date.now()}`
        }

        const getTradeId = (r: HedgeExecutionResult): string | undefined => {
          if ('tradeId' in r) return r.tradeId
          if ('orderKey' in r) return r.orderKey
          if ('orderId' in r) return r.orderId
          return undefined
        }

        const storedTrade: StoredTrade = {
          id: getOrderId(result),
          provider: selectedProvider,
          amount: params.amount,
          leverage: params.leverage,
          direction: params.direction,
          status: 'open',
          transactionHash: gmxHedge.hash || gainsHedge.hash,
          orderId: 'orderId' in result ? result.orderId : getTradeId(result),
          tradeId: getTradeId(result),
          openPrice: 3000, // Will be updated with real price
          createdAt: new Date(),
          network: network,
          routingInfo: {
            selectedProvider: selectedProvider,
            routingReason: routingInfo.routingReason,
            estimatedCost: routingInfo.estimatedTotalCost,
            estimatedSlippage: routingInfo.bestRoute.estimatedSlippage
          }
        }

        storageManager.saveTrade(storedTrade)

        return {
          success: true,
          provider: selectedProvider,
          orderId: getOrderId(result),
          transactionHash: gmxHedge.hash || gainsHedge.hash,
          routingInfo,
          storedTrade,
          contractAddress: 'contractAddress' in result ? result.contractAddress : undefined,
          calldata: 'calldata' in result ? result.calldata : undefined,
          requiresWalletApproval: 'requiresWalletApproval' in result ? result.requiresWalletApproval : undefined,
          transactionData: 'transactionData' in result ? result.transactionData as UnifiedHedgeResult['transactionData'] : undefined
        }
      } else {
        return {
          success: false,
          provider: selectedProvider,
          error: 'error' in result ? result.error : 'Execution failed',
          routingInfo
        }
      }
    } catch (error) {
      return {
        success: false,
        provider: selectedProvider,
        error: error instanceof Error ? error.message : 'Unknown error',
        routingInfo
      }
    }
  }

  /**
   * Close a trade
   */
  const closeTrade = async (tradeId: string, provider: HedgeProvider): Promise<{ success: boolean; error?: string }> => {
    try {
      let result
      
      if (provider === 'gmx') {
        result = await gmxHedge.cancelOrder(tradeId)
      } else {
        result = await gainsHedge.closeTrade(tradeId)
      }

      if (result.success) {
        // Update trade status in storage
        const storedTrade = storageManager.getTradeById(tradeId)
        if (storedTrade) {
          // Calculate PnL (simplified - in production, get real close price)
          const closePrice = 3100 // Example close price
          const pnl = storedTrade.direction === 'long' 
            ? (closePrice - storedTrade.openPrice) / storedTrade.openPrice * parseFloat(storedTrade.amount.replace('$', ''))
            : (storedTrade.openPrice - closePrice) / storedTrade.openPrice * parseFloat(storedTrade.amount.replace('$', ''))
          
          storageManager.closeTrade(tradeId, closePrice, pnl)
        }
      }

      return result
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to close trade'
      }
    }
  }

  /**
   * Get stored trades
   */
  const getStoredTrades = (): StoredTrade[] => {
    return storageManager.getTrades()
  }

  /**
   * Get open trades
   */
  const getOpenTrades = (): StoredTrade[] => {
    return storageManager.getOpenTrades()
  }

  /**
   * Get routing recommendations
   */
  const getRoutingRecommendations = (params: UnifiedHedgeParams): string[] => {
    return tradeRouter.getRoutingRecommendations({
      amount: params.amount,
      leverage: params.leverage,
      direction: params.direction,
      urgency: params.urgency || 'medium'
    })
  }

  /**
   * Get provider-specific status
   */
  const getProviderStatus = (provider: HedgeProvider) => {
    switch (provider) {
      case 'gmx':
        return {
          isExecuting: gmxHedge.isExecuting,
          isPending: gmxHedge.isPending,
          isConfirming: gmxHedge.isConfirming,
          isSuccess: gmxHedge.isSuccess,
          hash: gmxHedge.hash,
          error: gmxHedge.error
        }
      case 'gains':
        return {
          isExecuting: gainsHedge.isExecuting,
          isPending: gainsHedge.isPending,
          isConfirming: gainsHedge.isConfirming,
          isSuccess: gainsHedge.isSuccess,
          hash: gainsHedge.hash,
          error: gainsHedge.error
        }
      default:
        return {
          isExecuting: false,
          isPending: false,
          isConfirming: false,
          isSuccess: false,
          hash: undefined,
          error: undefined
        }
    }
  }

  return {
    // Unified execution
    executeHedge,
    closeTrade,
    getStoredTrades,
    getOpenTrades,
    getRoutingRecommendations,
    getProviderStatus,
    
    // Provider info
    providers: HEDGE_PROVIDERS,
    
    // Individual provider hooks (for advanced usage)
    gmx: gmxHedge,
    gains: gainsHedge
  }
}

/**
 * Get recommended provider for given parameters
 */
export function getRecommendedProvider(params: {
  amount: string
  leverage: number
  direction: 'long' | 'short'
}): HedgeProvider {
  const amount = parseFloat(params.amount.replace('$', ''))
  
  // Gains for very high leverage
  if (params.leverage > 50) {
    return 'gains'
  }
  
  // GMX for high leverage or large amounts
  if (params.leverage > 20 || amount >= 100) {
    return 'gmx'
  }
  
  // Gains for smaller amounts and lower leverage
  if (amount < 10 && params.leverage <= 10) {
    return 'gains'
  }
  
  // Default to GMX for medium amounts
  return 'gmx'
}

/**
 * Validate hedge parameters for all providers
 */
export function validateHedgeParams(params: UnifiedHedgeParams): {
  isValid: boolean
  errors: string[]
  recommendations: string[]
} {
  const errors: string[] = []
  const recommendations: string[] = []
  
  const amount = parseFloat(params.amount.replace('$', ''))
  
  // Amount validation
  if (amount < 1) {
    errors.push('Minimum hedge amount is $1')
  }
  
  // Leverage validation
  if (params.leverage < 1 || params.leverage > 150) {
    errors.push('Leverage must be between 1x and 150x')
  }
  
  // Provider-specific recommendations
  if (params.provider === 'gmx' && amount < 5) {
    recommendations.push('Consider using Gains Network for amounts under $5')
  }
  
  if (params.provider === 'gains' && params.leverage > 150) {
    recommendations.push('Gains Network maximum leverage is 150x')
  }
  
  if (params.provider === 'gmx' && params.leverage > 50) {
    recommendations.push('Consider using Gains Network for leverage above 50x')
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    recommendations
  }
}

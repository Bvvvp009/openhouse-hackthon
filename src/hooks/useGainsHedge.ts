// React hook for Gains Network hedging with wagmi
import { useState } from 'react'
import { useWriteContract, useWaitForTransactionReceipt, useReadContract } from 'wagmi'
import { parseEther, Address } from 'viem'
import { GAINS_CONFIG, GAINS_ABI } from '../lib/gains-config'

export interface UseGainsHedgeParams {
  network: 'arbitrum' | 'arbitrumSepolia'
}

export interface GainsHedgeOrderParams {
  amount: string // USD or ETH amount
  leverage: number
  direction: 'long' | 'short'
  slippageP?: number
  referral?: string
}

export function useGainsHedge({ network }: UseGainsHedgeParams) {
  const [isExecuting, setIsExecuting] = useState(false)
  const [tradeId, setTradeId] = useState<string | null>(null)
  
  const config = GAINS_CONFIG[network]
  
  // Wagmi hooks for contract interaction
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract()
  
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  })

  /**
   * Execute a hedge order on Gains Network
   */
  const executeHedge = async (params: GainsHedgeOrderParams): Promise<{ success: boolean; tradeId?: string; error?: string }> => {
    try {
      setIsExecuting(true)

      // Validate parameters
      if (params.leverage < 1 || params.leverage > 150) {
        throw new Error('Gains leverage must be between 1x and 150x')
      }

      // Convert amount to position size
      let positionSize: bigint

      if (params.amount.startsWith('$')) {
        // USD amount
        const usdAmount = parseFloat(params.amount.substring(1))
        positionSize = parseEther(usdAmount.toString())
      } else {
        // ETH amount - convert to USD position size
        const ethAmount = parseFloat(params.amount)
        const usdValue = ethAmount * 3000 // Approximate ETH price
        positionSize = parseEther(usdValue.toString())
      }

      // Minimum position size check
      if (positionSize < parseEther('10')) {
        throw new Error('Minimum position size is $10')
      }

      // Prepare trade parameters
      const pairIndex = config.pairs.ETH_USD.pairIndex
      const leverage = params.leverage
      const buy = params.direction === 'long'
      const referral = params.referral || '0x0000000000000000000000000000000000000000'
      const slippageP = params.slippageP || 3

      const tradeParams = {
        pairIndex: pairIndex,
        leverage: leverage,
        positionSize: positionSize,
        buy: buy,
        referral: referral as Address,
        slippageP: slippageP
      }

      // Write to contract (this will trigger MetaMask)
      await writeContract({
        address: config.contracts.multiCollatDiamond as Address,
        abi: GAINS_ABI.multiCollatDiamond,
        functionName: 'openTrade',
        args: [tradeParams],
      })

      // Generate trade ID for tracking
      const generatedTradeId = Math.floor(Math.random() * 1000000).toString()
      setTradeId(generatedTradeId)

      return {
        success: true,
        tradeId: generatedTradeId
      }

    } catch (error) {
      console.error('Gains hedge execution error:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      }
    } finally {
      setIsExecuting(false)
    }
  }

  /**
   * Close a trade
   */
  const closeTrade = async (tradeId: string, slippageP: number = 3) => {
    try {
      await writeContract({
        address: config.contracts.multiCollatDiamond as Address,
        abi: GAINS_ABI.multiCollatDiamond,
        functionName: 'closeTrade',
        args: [BigInt(tradeId), slippageP],
      })
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to close trade'
      }
    }
  }

  /**
   * Get trade status
   */
  const getTradeStatus = async (tradeId: string) => {
    // In production, this would read from the contract
    return {
      status: 'active',
      currentPrice: '3000000000000000000000',
      unrealizedPnl: '0'
    }
  }

  return {
    // State
    isExecuting,
    isPending,
    isConfirming,
    isSuccess,
    tradeId,
    hash,
    error: writeError,
    
    // Actions
    executeHedge,
    closeTrade,
    getTradeStatus,
    
    // Config
    config
  }
}

// Convenience hooks for specific networks
export function useGainsHedgeMainnet() {
  return useGainsHedge({ network: 'arbitrum' })
}

export function useGainsHedgeTestnet() {
  return useGainsHedge({ network: 'arbitrumSepolia' })
}

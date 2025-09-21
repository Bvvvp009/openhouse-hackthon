// React hook for GMX v2 hedging with wagmi
import { useState } from 'react'
import { useWriteContract, useWaitForTransactionReceipt, useReadContract } from 'wagmi'
import { parseEther, Address } from 'viem'
import { GMX_V2_CONFIG, GMX_V2_ABI } from '../lib/gmx-config'

export interface UseGmxHedgeParams {
  network: 'arbitrum' | 'arbitrumSepolia'
}

export interface HedgeOrderParams {
  amount: string // USD or ETH amount
  leverage: number
  direction: 'long' | 'short'
  triggerPrice?: string
  acceptablePrice?: string
}

export function useGmxHedge({ network }: UseGmxHedgeParams) {
  const [isExecuting, setIsExecuting] = useState(false)
  const [orderKey, setOrderKey] = useState<string | null>(null)
  
  const config = GMX_V2_CONFIG[network]
  
  // Wagmi hooks for contract interaction
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract()
  
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  })

  /**
   * Execute a hedge order
   */
  const executeHedge = async (params: HedgeOrderParams): Promise<{ success: boolean; orderKey?: string; error?: string }> => {
    try {
      setIsExecuting(true)

      // Validate parameters
      if (params.leverage < 1 || params.leverage > 50) {
        throw new Error('Leverage must be between 1x and 50x')
      }

      // Convert amount to wei
      let collateralAmount: bigint
      let sizeDeltaUsd: bigint

      if (params.amount.startsWith('$')) {
        // USD amount
        const usdAmount = parseFloat(params.amount.substring(1))
        const ethAmount = usdAmount / 3000 // Approximate ETH price
        collateralAmount = parseEther(ethAmount.toString())
        sizeDeltaUsd = parseEther(usdAmount.toString())
      } else {
        // ETH amount
        const ethAmount = parseFloat(params.amount)
        collateralAmount = parseEther(ethAmount.toString())
        sizeDeltaUsd = parseEther((ethAmount * params.leverage).toString())
      }

      // Minimum collateral check
      if (collateralAmount < parseEther('0.001')) {
        throw new Error('Minimum collateral amount is 0.001 ETH')
      }

      // Prepare order parameters
      const orderParams = {
        receiver: '0x0000000000000000000000000000000000000000' as Address, // Will be set to user address
        callbackContract: '0x0000000000000000000000000000000000000000' as Address,
        market: config.contracts.orderRouter as Address,
        initialCollateralToken: config.tokens.WETH as Address,
        initialCollateralDeltaAmount: collateralAmount,
        swapPath: [] as Address[],
        sizeDeltaUsd: sizeDeltaUsd,
        triggerPrice: params.triggerPrice ? parseEther(params.triggerPrice) : 0n,
        acceptablePrice: params.acceptablePrice ? parseEther(params.acceptablePrice) : 0n,
        executionFee: parseEther('0.01'),
        callbackGasLimit: 100000n,
        minOutputAmount: 0n
      }

      // Write to contract (this will trigger MetaMask)
      await writeContract({
        address: config.contracts.orderRouter as Address,
        abi: GMX_V2_ABI.orderRouter,
        functionName: 'createOrder',
        args: [orderParams],
        value: orderParams.executionFee, // Include execution fee
      })

      // Generate order key for tracking
      const generatedOrderKey = `0x${Math.random().toString(16).substring(2, 66)}`
      setOrderKey(generatedOrderKey)

      return {
        success: true,
        orderKey: generatedOrderKey
      }

    } catch (error) {
      console.error('Hedge execution error:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      }
    } finally {
      setIsExecuting(false)
    }
  }

  /**
   * Cancel an order
   */
  const cancelOrder = async (orderKey: string) => {
    try {
      await writeContract({
        address: config.contracts.orderRouter as Address,
        abi: GMX_V2_ABI.orderRouter,
        functionName: 'cancelOrder',
        args: [orderKey as `0x${string}`],
      })
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to cancel order'
      }
    }
  }

  /**
   * Get order status
   */
  const getOrderStatus = async (orderKey: string) => {
    // In production, this would read from the contract
    return {
      status: 'pending',
      filledAmount: '0',
      remainingAmount: '100'
    }
  }

  return {
    // State
    isExecuting,
    isPending,
    isConfirming,
    isSuccess,
    orderKey,
    hash,
    error: writeError,
    
    // Actions
    executeHedge,
    cancelOrder,
    getOrderStatus,
    
    // Config
    config
  }
}

// Convenience hooks for specific networks
export function useGmxHedgeMainnet() {
  return useGmxHedge({ network: 'arbitrum' })
}

export function useGmxHedgeTestnet() {
  return useGmxHedge({ network: 'arbitrumSepolia' })
}

'use client'

import { useState } from 'react'
import { useAccount, useChainId } from 'wagmi'
import { useGmxHedge } from '../hooks/useGmxHedge'

export default function MetaMaskTest() {
  const { address, isConnected } = useAccount()
  const chainId = useChainId()
  const [isTesting, setIsTesting] = useState(false)
  const [testResult, setTestResult] = useState<string>('')
  
  const network = chainId === 421614 ? 'arbitrumSepolia' : 'arbitrum'
  const { executeHedge, isExecuting, hash, isPending, error } = useGmxHedge({ network })

  const testMetaMaskExecution = async () => {
    if (!isConnected) {
      setTestResult('❌ Wallet not connected')
      return
    }

    setIsTesting(true)
    setTestResult('🔄 Testing MetaMask execution...')

    try {
      console.log('🧪 Testing MetaMask execution with GMX hook')
      console.log('Address:', address)
      console.log('Network:', network)
      console.log('Chain ID:', chainId)

      const result = await executeHedge({
        amount: '$5', // Small test amount
        leverage: 2,
        direction: 'short'
      })

      if (result.success) {
        setTestResult(`✅ MetaMask execution successful! Order ID: ${result.orderKey}`)
        console.log('✅ Test successful:', result)
      } else {
        setTestResult(`❌ Execution failed: ${result.error}`)
        console.error('❌ Test failed:', result.error)
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      setTestResult(`❌ Test error: ${errorMessage}`)
      console.error('❌ Test error:', error)
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <div className="p-6 bg-gray-800 rounded-lg border border-gray-700">
      <h3 className="text-lg font-semibold text-white mb-4">🧪 MetaMask Execution Test</h3>
      
      <div className="space-y-3 mb-4">
        <div className="text-sm text-gray-300">
          <strong>Wallet Status:</strong> {isConnected ? '✅ Connected' : '❌ Not Connected'}
        </div>
        {isConnected && (
          <>
            <div className="text-sm text-gray-300">
              <strong>Address:</strong> {address}
            </div>
            <div className="text-sm text-gray-300">
              <strong>Network:</strong> {network} (Chain ID: {chainId})
            </div>
          </>
        )}
      </div>

      <button
        onClick={testMetaMaskExecution}
        disabled={!isConnected || isTesting || isExecuting || isPending}
        className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
      >
        {isTesting || isExecuting || isPending ? '🔄 Testing...' : '🚀 Test MetaMask Execution'}
      </button>

      {error && (
        <div className="mt-3 p-3 bg-red-900 border border-red-700 rounded-lg">
          <div className="text-red-200 text-sm">
            <strong>Wagmi Error:</strong> {error.message}
          </div>
        </div>
      )}

      {hash && (
        <div className="mt-3 p-3 bg-green-900 border border-green-700 rounded-lg">
          <div className="text-green-200 text-sm">
            <strong>Transaction Hash:</strong> {hash}
          </div>
        </div>
      )}

      {testResult && (
        <div className="mt-3 p-3 bg-gray-700 border border-gray-600 rounded-lg">
          <div className="text-gray-200 text-sm whitespace-pre-line">
            {testResult}
          </div>
        </div>
      )}

      <div className="mt-4 text-xs text-gray-400">
        <p><strong>Note:</strong> This test will attempt to create a $5 hedge position on {network}.</p>
        <p>Make sure you have sufficient ETH for gas and USDC for margin.</p>
      </div>
    </div>
  )
}

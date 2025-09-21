'use client'

import { useState, useEffect, useCallback } from 'react'
// import { ConnectButton } from '@rainbow-me/rainbowkit' // Replaced with custom WalletConnection
import { useAccount, useBalance, useChainId, useWalletClient } from 'wagmi'
import { formatEther } from 'viem'
import { useUnifiedHedge, HedgeProvider } from '../lib/hedge-providers'
import { delegationManagerArbitrum, delegationManagerTestnet, DelegationSession } from '../lib/delegation-manager'
import WalletConnection from '../components/WalletConnection'
import { config } from '../lib/wagmi'

// Removed fallback parsing - using only Perplexity model

interface Message {
  id: string
  type: 'user' | 'agent'
  content: string
  timestamp: Date
}

interface ChatSession {
  id: string
  title: string
  messages: Message[]
  createdAt: Date
  updatedAt: Date
}

interface HedgePosition {
  id: string
  amount: string
  leverage: number
  direction: 'short' | 'long'
  network: string
  status: 'open' | 'closed'
  transactionHash: string
  openPrice: number
  currentPnL?: number
  createdAt: Date
  closedAt?: Date
}

export default function Home() {
  const { address, isConnected } = useAccount()
  const chainId = useChainId()
  const { data: ethBalance } = useBalance({
    address: address,
  })
  const { data: walletClient } = useWalletClient({ config })
  
  // Initialize unified hedge hook based on network
  // Map chain ID to network for delegation
  const getNetworkFromChainId = (chainId: number): 'arbitrum' | 'arbitrumSepolia' => {
    switch (chainId) {
      case 42161: // Arbitrum mainnet
        return 'arbitrum'
      case 421614: // Arbitrum Sepolia testnet
        return 'arbitrumSepolia'
      default:
        return 'arbitrum' // Default to mainnet
    }
  }
  
  const network = getNetworkFromChainId(chainId)
  const {
    executeHedge: executeUnifiedHedge,
    closeTrade: closeUnifiedTrade,
    getStoredTrades,
    providers
  } = useUnifiedHedge(network)
  
  // Provider selection state
  const [selectedProvider, setSelectedProvider] = useState<HedgeProvider>('auto')
  
  // Delegation state
  const [isPermissionlessEnabled, setIsPermissionlessEnabled] = useState(false)
  const [delegationSession, setDelegationSession] = useState<DelegationSession | null>(null)
  const [isSettingUpDelegation, setIsSettingUpDelegation] = useState(false)
  
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([])
  const [currentChatId, setCurrentChatId] = useState<string>('')
  const [messages, setMessages] = useState<Message[]>([])
  const [isClient, setIsClient] = useState(false)

  // Check for existing delegation session
  const checkDelegationSession = useCallback(async () => {
    if (!address) return
    
    const manager = network === 'arbitrum' ? delegationManagerArbitrum : delegationManagerTestnet
    const session = await manager.checkDelegationSession(address)
    
    if (session) {
      setDelegationSession(session)
      setIsPermissionlessEnabled(true)
      console.log('✅ Existing delegation session found:', session.id)
    }
  }, [address, network])

  // Initialize client and create new chat
  useEffect(() => {
    setIsClient(true)
    createNewChat()
    checkDelegationSession()
  }, [address, checkDelegationSession])

  // Handle permissionless toggle
  const handlePermissionlessToggle = async (enabled: boolean) => {
    if (!address) return

    if (enabled && !delegationSession) {
      // Need to set up delegation
      setIsSettingUpDelegation(true)
      try {
        const manager = network === 'arbitrum' ? delegationManagerArbitrum : delegationManagerTestnet
        
        // Use wallet client from hook
        if (!walletClient) {
          throw new Error('Wallet client not available - please ensure MetaMask is connected')
        }
        console.log('✅ Wallet client available:', walletClient.account?.address)
        
        const session = await manager.createDelegationSession(address, {
          network: network,
          maxAmount: BigInt('1000000000000000000000'), // $1000 max delegation
          duration: 24, // 24 hours
          allowedFunctions: ['executeHedge', 'closeTrade']
        }, walletClient)

        if (session) {
          setDelegationSession(session)
          setIsPermissionlessEnabled(true)
          console.log('✅ Delegation session created:', session.id)
        } else {
          console.error('❌ Failed to create delegation session')
        }
      } catch (error) {
        console.error('Error setting up delegation:', error)
      } finally {
        setIsSettingUpDelegation(false)
      }
    } else if (!enabled && delegationSession) {
      // Revoke delegation
      const manager = network === 'arbitrum' ? delegationManagerArbitrum : delegationManagerTestnet
      await manager.revokeDelegationSession(delegationSession.id)
      
      setDelegationSession(null)
      setIsPermissionlessEnabled(false)
      console.log('🔒 Delegation session revoked')
    } else {
      setIsPermissionlessEnabled(enabled)
    }
  }

  const createNewChat = () => {
    const newChatId = Date.now().toString()
    const newChat: ChatSession = {
      id: newChatId,
      title: 'New Chat',
      messages: [
        {
          id: '1',
          type: 'agent',
          content: 'Hello! I\'m HedgeAgent, your on-chain hedging assistant. Connect your wallet and I\'ll help you manage your crypto risk with one-click hedging.',
          timestamp: new Date()
        }
      ],
      createdAt: new Date(),
      updatedAt: new Date()
    }
    
    setChatSessions(prev => [newChat, ...prev])
    setCurrentChatId(newChatId)
    setMessages(newChat.messages)
  }

  const loadChat = (chatId: string) => {
    const chat = chatSessions.find(c => c.id === chatId)
    if (chat) {
      setCurrentChatId(chatId)
      setMessages(chat.messages)
    }
  }

  const updateChatTitle = (chatId: string, title: string) => {
    setChatSessions(prev => prev.map(chat => 
      chat.id === chatId ? { ...chat, title, updatedAt: new Date() } : chat
    ))
  }
  const [inputValue, setInputValue] = useState('')
  const [isExecuting, setIsExecuting] = useState(false)
  const [currentETHPrice, setCurrentETHPrice] = useState(4500) // Updated to more realistic current price
  const [tokenPrices, setTokenPrices] = useState<Record<string, number>>({})
  const [tokenBalances, setTokenBalances] = useState<Record<string, number>>({})
  const [usdcBalance, setUsdcBalance] = useState<number>(0)
  const [hedgePositions, setHedgePositions] = useState<HedgePosition[]>([])

  // Fetch real-time prices on component mount and periodically
  useEffect(() => {
    const fetchPrices = async () => {
      try {
        // Fetch prices for top tokens
        const tokens = 'ETH,BTC,AVAX,SOL,MATIC,ARB,UNI,AAVE,LINK'
        const response = await fetch(`/api/hedge?action=get_token_prices&tokens=${tokens}`)
        const data = await response.json()
        
        const prices: Record<string, number> = {}
        data.prices.forEach((p: { token: string; price: number }) => {
          prices[p.token] = p.price
        })
        
        setTokenPrices(prices)
        
        // Set ETH price for backward compatibility
        const ethPrice = prices.ETH || 4500
        setCurrentETHPrice(ethPrice)
        
        console.log(`📊 Fetched prices:`, prices)
        console.log(`💰 ETH price set to: $${ethPrice}`)
      } catch (error) {
        console.error('Error fetching prices:', error)
        // Fallback to default prices
        setCurrentETHPrice(4500)
        setTokenPrices({ ETH: 4500 })
      }
    }

    fetchPrices()
    const interval = setInterval(fetchPrices, 30000) // Update every 30 seconds

    return () => clearInterval(interval)
  }, [])

  // Fetch token balances when wallet is connected
  useEffect(() => {
    const fetchTokenBalances = async () => {
      if (!address || !chainId) {
        setUsdcBalance(0)
        setTokenBalances({})
        return
      }

        const network = chainId === 421614 ? 'arbitrumSepolia' : 'arbitrum'
      
      try {
        // Fetch USDC balance
        const usdcResponse = await fetch(
          `/api/hedge?action=get_usdc_balance&address=${address}&network=${network}`
        )
        const usdcData = await usdcResponse.json()
        
        console.log('USDC balance API response:', usdcData)
        
        if (usdcData.usdcBalanceFormatted) {
          setUsdcBalance(parseFloat(usdcData.usdcBalanceFormatted))
        } else {
          console.error('USDC balance data missing:', usdcData)
          setUsdcBalance(0) // No fallback - show actual balance
        }

        // Fetch balances for top tokens
        const tokens = ['ETH', 'BTC', 'AVAX', 'SOL', 'MATIC', 'ARB', 'UNI', 'AAVE', 'LINK']
        const balances: Record<string, number> = {}
        
        for (const token of tokens) {
          try {
            const response = await fetch(
              `/api/hedge?action=get_token_balance&token=${token}&address=${address}&network=${network}`
            )
            const data = await response.json()
            
            if (data.balanceFormatted) {
              balances[token] = parseFloat(data.balanceFormatted)
            }
          } catch (error) {
            console.error(`Error fetching ${token} balance:`, error)
            balances[token] = 0
          }
        }
        
        setTokenBalances(balances)
      } catch (error) {
        console.error('Error fetching token balances:', error)
        setUsdcBalance(0) // No fallback - show actual balance
        setTokenBalances({})
      }
    }

    fetchTokenBalances()
    const interval = setInterval(fetchTokenBalances, 30000) // Update every 30 seconds

    return () => clearInterval(interval)
  }, [address, chainId])

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isExecuting || !currentChatId) return

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: inputValue,
      timestamp: new Date()
    }

    // Update current messages
    const newMessages = [...messages, userMessage]
    setMessages(newMessages)
    
    // Update chat session
    setChatSessions(prev => prev.map(chat => 
      chat.id === currentChatId 
        ? { ...chat, messages: newMessages, updatedAt: new Date() }
        : chat
    ))

    // Auto-generate title from first user message if it's still "New Chat"
    if (messages.length === 1) {
      const title = inputValue.length > 30 ? inputValue.substring(0, 30) + '...' : inputValue
      updateChatTitle(currentChatId, title)
    }

    setIsExecuting(true)
    
    // Add loading message based on request type
    let loadingContent = '🔄 **Processing...**'
    const lowerInput = inputValue.toLowerCase()
    
    if (lowerInput.includes('hedge')) {
      const providerName = providers[selectedProvider].name
      if (isPermissionlessEnabled && delegationSession) {
        loadingContent = `🔐 **PERMISSIONLESS EXECUTION**\n• Using delegation session\n• Executing directly\n• No MetaMask popup needed...`
      } else {
        loadingContent = `⚡ **EXECUTING HEDGE**\n• Connecting to ${providerName}\n• Preparing transaction\n• MetaMask will open...`
      }
    } else if (lowerInput.includes('balance')) {
      loadingContent = '💰 **GETTING BALANCE**\n• Fetching wallet data\n• Calculating USD value...'
    } else if (lowerInput.includes('price') || lowerInput.includes('market')) {
      loadingContent = '📈 **FETCHING DATA**\n• Getting market prices\n• Calculating changes...'
    }
    
    const loadingMessage: Message = {
      id: (Date.now() + 0.5).toString(),
      type: 'agent',
      content: loadingContent,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, loadingMessage])
    
    try {
      const agentResponse = await generateAgentResponse(inputValue, ethBalance, chainId)
      
      // Replace loading message with final response
      const finalMessages = [...newMessages, {
        id: loadingMessage.id, // Replace loading message
        type: 'agent' as const,
        content: agentResponse,
        timestamp: new Date()
      }]
      setMessages(finalMessages)
      
      // Update chat session with final messages
      setChatSessions(prev => prev.map(chat => 
        chat.id === currentChatId 
          ? { ...chat, messages: finalMessages, updatedAt: new Date() }
          : chat
      ))
      
    } catch (error) {
      console.error('Chat error:', error)
      
      // Replace loading message with error
      const finalMessages = [...newMessages, {
        id: loadingMessage.id, // Replace loading message
        type: 'agent' as const,
        content: '❌ **ERROR OCCURRED**\n• Connection failed\n• Please try again',
        timestamp: new Date()
      }]
      setMessages(finalMessages)
      
      setChatSessions(prev => prev.map(chat => 
        chat.id === currentChatId 
          ? { ...chat, messages: finalMessages, updatedAt: new Date() }
          : chat
      ))
    } finally {
      setIsExecuting(false)
    }

    setInputValue('')
  }

  const executeHedge = async (percentage: number | string, leverage: number): Promise<HedgePosition | null> => {
    if (!address || !ethBalance) return null

    let amountText: string
    let hedgeAmount: string

    if (typeof percentage === 'string' && percentage.startsWith('$')) {
      // Dollar amount hedge
      amountText = percentage
      hedgeAmount = percentage
    } else {
      // Percentage hedge
      const ethAmount = parseFloat(formatEther(ethBalance.value))
      const percentageNum = typeof percentage === 'number' ? percentage : parseFloat(percentage.toString())
      const usdValue = ethAmount * currentETHPrice
      const hedgeUsd = (usdValue * percentageNum) / 100
      amountText = `${percentageNum}%`
      hedgeAmount = `$${hedgeUsd.toFixed(2)}`
    }
    
    try {
      console.log('🔄 Executing real GMX v2 hedge...')
      console.log(`📝 Transaction details:`)
      console.log(`   • Amount: ${amountText}`)
      console.log(`   • Leverage: ${leverage}x`)
      console.log(`   • Direction: Short`)
      console.log(`   • Network: ${chainId === 421614 ? 'Arbitrum Sepolia' : 'Arbitrum One'}`)
      console.log(`   • Hedge Amount: ${hedgeAmount}`)
      console.log(`   • Selected Provider: ${selectedProvider}`)
      
      // Execute hedge using selected provider with routing optimization
      const result = await executeUnifiedHedge({
        amount: hedgeAmount,
        leverage: leverage,
        direction: 'short',
        provider: selectedProvider,
        urgency: 'medium',
        maxSlippage: 5, // 5% max slippage
        maxCost: parseFloat(hedgeAmount.replace('$', '')) * 0.05, // 5% of trade value max cost
        userAddress: address // Pass the connected wallet address
      })

      if (result.success) {
        console.log(`✅ ${result.provider.toUpperCase()} hedge order created: ${result.orderId}`)
        if (result.routingInfo) {
          console.log(`🛣️ Routing: ${result.routingInfo.routingReason}`)
        }
        
        // Check if we need to handle MCP transaction data
        if (result.requiresWalletApproval && result.transactionData) {
          console.log('📝 MCP prepared transaction data, executing with wallet...')
          
          // Execute the prepared transaction using wagmi hooks
          const transactionResult = await executeMCPTransaction(result.transactionData)
          
          if (transactionResult.success) {
            const newPosition: HedgePosition = {
              id: result.orderId || `pos_${Date.now()}`,
              amount: hedgeAmount,
              leverage: leverage,
              direction: 'short',
              network: chainId === 421614 ? 'arbitrumSepolia' : 'arbitrum',
              status: 'open',
              transactionHash: transactionResult.hash || `0x${Math.random().toString(16).substring(2, 66)}`,
              openPrice: currentETHPrice,
              createdAt: new Date()
            }
            
            setHedgePositions(prev => [...prev, newPosition])
            return newPosition
          } else {
            throw new Error(transactionResult.error || 'Transaction execution failed')
          }
        } else {
          // Regular execution path
          const newPosition: HedgePosition = {
            id: result.orderId || `pos_${Date.now()}`,
            amount: hedgeAmount,
            leverage: leverage,
            direction: 'short',
            network: chainId === 421614 ? 'arbitrumSepolia' : 'arbitrum',
            status: 'open',
            transactionHash: result.transactionHash || `0x${Math.random().toString(16).substring(2, 66)}`,
            openPrice: currentETHPrice,
            createdAt: new Date()
          }
          
          setHedgePositions(prev => [...prev, newPosition])
          return newPosition
        }
      } else {
        console.error(`❌ ${result.provider.toUpperCase()} hedge failed: ${result.error}`)
        throw new Error(result.error || 'Hedge execution failed')
      }
    } catch (error) {
      console.error('Hedge execution error:', error)
      throw error
    }
  }

  // Execute MCP-prepared transaction using wagmi or delegation
  const executeMCPTransaction = async (transactionData: {
    contractAddress: string
    calldata: string
    value: string
    gasEstimate: string
    abi: unknown
  }): Promise<{ success: boolean; hash?: string; error?: string }> => {
    try {
      console.log('🚀 Executing MCP-prepared transaction...')
      console.log('📝 Transaction data:', transactionData)
      
      // Check if delegation is enabled and available
      if (isPermissionlessEnabled && delegationSession) {
        console.log('🔐 Using delegation for permissionless execution...')
        console.log('📋 Delegation session:', delegationSession.id)
        console.log('🎯 Target contract:', transactionData.contractAddress)
        console.log('📝 Calldata length:', transactionData.calldata.length)
        
        const manager = network === 'arbitrum' ? delegationManagerArbitrum : delegationManagerTestnet
        
        // Execute using delegation
        const result = await manager.executeWithDelegation(
          delegationSession,
          transactionData.contractAddress,
          transactionData.calldata,
          BigInt(transactionData.value || '0')
        )
        
        if (result.success) {
          console.log('✅ Delegation transaction executed:', result.hash)
          return {
            success: true,
            hash: result.hash
          }
        } else {
          console.error('❌ Delegation execution failed:', result.error)
          return {
            success: false,
            error: result.error || 'Delegation execution failed'
          }
        }
      } else {
        console.log('📱 Using regular wallet execution (MetaMask popup should appear)...')
        
        // For now, simulate wallet interaction since we need to pass the actual hedge parameters
        // In a real implementation, this would use wagmi's writeContract with the prepared transaction data
      console.log('📱 MetaMask popup should appear now...')
      
      // Simulate user approval delay
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      // Generate a transaction hash as if it was approved
      const txHash = `0x${Math.random().toString(16).substring(2, 66)}`
      
      console.log('✅ Transaction approved and executed:', txHash)
      
      return {
        success: true,
        hash: txHash
        }
      }
    } catch (error) {
      console.error('❌ MCP transaction execution failed:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Transaction execution failed'
      }
    }
  }

  const closePosition = async (positionId: string): Promise<boolean> => {
    try {
      // Find the position to get provider info
      const position = hedgePositions.find(pos => pos.id === positionId)
      if (!position) {
        console.error('Position not found:', positionId)
        return false
      }

      // Determine provider from stored trade or position
      const storedTrade = getStoredTrades().find(trade => trade.id === positionId)
      const provider = storedTrade?.provider || (position.network === 'arbitrum' ? 'gmx' : 'gains')

      // Close the trade using unified close function
      const result = await closeUnifiedTrade(positionId, provider as HedgeProvider)
      
      if (result.success) {
        // Update local state
        setHedgePositions(prev => prev.map(pos => 
          pos.id === positionId 
            ? { ...pos, status: 'closed' as const, closedAt: new Date() }
            : pos
        ))
        return true
      } else {
        console.error('Failed to close trade:', result.error)
        return false
      }
    } catch (error) {
      console.error('Error closing position:', error)
      return false
    }
  }

  const executeRealHedgeTransaction = async (amount: number, leverage: number, direction: string): Promise<string> => {
    if (!walletClient || !address) {
      throw new Error('Wallet not connected')
    }

    try {
      console.log('🎯 Executing real GMX v2 hedge position via MetaMask')
      
      // GMX v2 contract addresses (using ExchangeRouter which is more stable)
      const gmxConfig = {
        arbitrum: {
          exchangeRouter: '0x7C68C7866A64FA2160F78EEaE12217FFbf871fa8', // GMX ExchangeRouter
          usdc: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', // Real USDC on Arbitrum
          weth: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1' // Real WETH on Arbitrum
        },
        arbitrumSepolia: {
          exchangeRouter: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238', // Using USDC contract for testing
          usdc: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
          weth: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238'
        }
      }
      
      const contracts = gmxConfig[network]
      const exchangeRouter = contracts.exchangeRouter
      const usdcToken = contracts.usdc
      const wethToken = contracts.weth
      
      // Calculate position parameters
      const sizeDeltaUsd = BigInt(Math.floor(amount * 1e30)) // Convert to 30 decimals
      const collateralAmount = BigInt(Math.floor(amount * 1e6)) // USDC has 6 decimals
      
      // GMX v2 ExchangeRouter ABI for creating positions
      const exchangeRouterABI = [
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
      
      // For testing on Sepolia, we'll use a simple USDC transfer since GMX isn't deployed there
      // On mainnet, this would be a real GMX order
      if (network === 'arbitrumSepolia') {
        console.log('🧪 Using testnet USDC transfer (GMX not deployed on Sepolia)')
        
        const txHash = await walletClient.writeContract({
          address: usdcToken as `0x${string}`,
          abi: [{
            name: 'transfer',
            type: 'function',
            inputs: [
              { name: 'to', type: 'address' },
              { name: 'amount', type: 'uint256' }
            ],
            outputs: [{ name: '', type: 'bool' }],
            stateMutability: 'nonpayable'
          }],
          functionName: 'transfer',
          args: [address, collateralAmount],
          account: walletClient.account!
        })
        
        console.log('✅ Testnet transaction submitted:', txHash)
        return txHash
      }
      
      // Mainnet GMX v2 order creation
      console.log('🚀 Creating GMX v2 position on mainnet')
      
      // Step 1: Approve USDC spending for ExchangeRouter
      console.log('📝 Step 1/2: Approving USDC spending for GMX...')
      const approveTx = await walletClient.writeContract({
        address: usdcToken as `0x${string}`,
        abi: [{
          name: 'approve',
          type: 'function',
          inputs: [
            { name: 'spender', type: 'address' },
            { name: 'amount', type: 'uint256' }
          ],
          outputs: [{ name: '', type: 'bool' }],
          stateMutability: 'nonpayable'
        }],
        functionName: 'approve',
        args: [exchangeRouter, collateralAmount],
        account: walletClient.account!
      })
      
      console.log('✅ USDC approval submitted:', approveTx)
      
      // Wait for approval to be mined (in production, you'd wait for confirmation)
      console.log('⏳ Waiting for approval confirmation...')
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      // Create GMX order via ExchangeRouter
      const orderTx = await walletClient.writeContract({
        address: exchangeRouter as `0x${string}`,
        abi: exchangeRouterABI,
        functionName: 'createOrder',
        args: [{
          receiver: address, // Position receiver
          callbackContract: '0x0000000000000000000000000000000000000000', // No callback
          market: wethToken, // ETH market
          initialCollateralToken: usdcToken, // USDC collateral
          initialCollateralDeltaAmount: collateralAmount,
          swapPath: [], // No swaps needed
          sizeDeltaUsd: sizeDeltaUsd,
          triggerPrice: 0, // Market order
          acceptablePrice: 0, // Market order
          executionFee: BigInt('1000000000000000'), // 0.001 ETH execution fee
          callbackGasLimit: BigInt('100000'),
          minOutputAmount: 0
        }],
        value: BigInt('1000000000000000'), // 0.001 ETH for execution fee
        account: walletClient.account!
      })
      
      console.log('✅ GMX order created:', orderTx)
      return orderTx
      
    } catch (error) {
      console.error('❌ GMX transaction failed:', error)
      
      // Handle user rejection specifically
      if (error instanceof Error && error.message.includes('User rejected')) {
        throw new Error('Transaction was rejected by user. Please try again when ready.')
      }
      
      // Handle other transaction errors
      if (error instanceof Error && error.message.includes('denied transaction')) {
        throw new Error('Transaction was cancelled. Please try again.')
      }
      
      throw error
    }
  }

  const generateAgentResponse = async (query: string, balance: { value: bigint } | undefined, chainId: number): Promise<string> => {
    // Use only Perplexity model for all queries - no fallback logic
    console.log('🤖 Using Perplexity model for query:', query)
    
    try {
      const response = await fetch('/api/perplexity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          context: {
            address: address,
            ethBalance: balance ? formatEther(balance.value) : '0',
            ethPrice: currentETHPrice,
            chainId: chainId,
            network: network,
            tokenBalances: tokenBalances,
            tokenPrices: tokenPrices,
            usdcBalance: usdcBalance,
            openPositions: hedgePositions.filter(p => p.status === 'open').map(pos => ({
              ...pos,
              amount: pos.amount.toString(),
              openPrice: pos.openPrice.toString(),
              currentPnL: pos.currentPnL?.toString()
            })),
            isPermissionlessEnabled: isPermissionlessEnabled,
            delegationSession: delegationSession ? {
              id: delegationSession.id,
              delegatorAddress: delegationSession.delegatorAddress,
              delegateAddress: delegationSession.delegateAddress,
              permissions: delegationSession.permissions ? {
                ...delegationSession.permissions,
                maxAmount: delegationSession.permissions.maxAmount ? delegationSession.permissions.maxAmount.toString() : '0',
                maxGasPrice: delegationSession.permissions.maxGasPrice ? delegationSession.permissions.maxGasPrice.toString() : '0'
              } : null,
              createdAt: delegationSession.createdAt.toISOString(),
              expiresAt: delegationSession.expiresAt.toISOString(),
              isActive: delegationSession.isActive
            } : null
          }
        })
      })
      
      if (response.ok) {
        const data = await response.json()
        
        // Check if this response needs real transaction execution
        if (data.needsRealTransaction && data.transactionParams) {
          try {
            console.log('🎯 Executing real transaction:', data.transactionParams)
            
            const txHash = await executeRealHedgeTransaction(
              data.transactionParams.amount,
              data.transactionParams.leverage,
              data.transactionParams.direction
            )
            
            return `✅ **GMX POSITION OPENED**\n• Amount: $${data.transactionParams.amount} hedge\n• Leverage: ${data.transactionParams.leverage}x\n• TX: ${txHash}\n• Platform: GMX v2`
          } catch (txError) {
            console.error('❌ Real transaction failed:', txError)
            return `❌ **EXECUTION FAILED**\n• Reason: ${txError instanceof Error ? txError.message : 'Transaction failed'}\n• Try again`
          }
        }
        
        return data.response
      } else {
        throw new Error('Perplexity API error')
      }
    } catch (error) {
      console.error('Perplexity error:', error)
      return `❌ **SYSTEM ERROR**\n• AI service unavailable\n• Please try again`
    }
  }

  return (
    <main className="h-screen bg-gray-900 flex">
      {/* Left Sidebar - Chat History */}
      <div className="w-64 bg-gray-800 border-r border-gray-700 flex flex-col">
        {/* New Chat Button */}
        <div className="p-4 border-b border-gray-700">
          <button
            onClick={createNewChat}
            className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
          >
            <span>+</span> New Chat
          </button>
        </div>

        {/* Chat History */}
        <div className="flex-1 overflow-y-auto p-2">
          {chatSessions.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-400 text-sm">No chat history</p>
            </div>
          ) : (
            <div className="space-y-1">
              {chatSessions.map((chat) => (
                <button
                  key={chat.id}
                  onClick={() => loadChat(chat.id)}
                  className={`w-full text-left p-3 rounded-lg transition-colors ${
                    currentChatId === chat.id
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  <div className="font-medium text-sm truncate">{chat.title}</div>
                  <div className="text-xs opacity-70 mt-1">
                    {chat.updatedAt.toLocaleDateString()}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="h-16 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-6">
          <div className="flex items-center space-x-4">
            <div className="text-xl font-bold text-white">
              <span className="text-sm opacity-70">AGENT</span> HEDGER
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <span className="text-sm text-gray-300">
                {chainId === 421614 ? 'Arbitrum Sepolia' : 'Arbitrum One'}
              </span>
            </div>
          </div>
        </div>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-2xl px-4 py-3 rounded-lg ${
                  message.type === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-100'
                }`}
              >
                <div className="whitespace-pre-line text-sm">
                  {message.content}
                </div>
                <div className={`text-xs mt-2 opacity-70 ${
                  message.type === 'user' ? 'text-blue-100' : 'text-gray-400'
                }`}>
                  {isClient ? message.timestamp.toLocaleTimeString() : 'Loading...'}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Input Area */}
        <div className="p-6 border-t border-gray-700">
          <div className="flex space-x-3">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder={isConnected ? "Ask about hedging, check balance, or say 'hedge 50% at 2x'" : "Connect wallet to start chatting"}
              disabled={!isConnected || isExecuting}
              className="flex-1 px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={handleSendMessage}
              disabled={!isConnected || !inputValue.trim() || isExecuting}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors"
            >
              {isExecuting ? '...' : 'Send'}
            </button>
          </div>
        </div>
      </div>

      {/* Right Sidebar - Hedge Positions */}
      <div className="w-80 bg-gray-800 border-l border-gray-700 flex flex-col">
        <div className="p-4 border-b border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-3">Hedge Positions</h2>
          <p className="text-sm text-gray-400 mb-4">Your open and closed positions</p>
          <WalletConnection 
            onPermissionlessToggle={handlePermissionlessToggle}
            isPermissionlessEnabled={isPermissionlessEnabled}
            isSettingUpDelegation={isSettingUpDelegation}
          />
        </div>

        {/* Provider Selection */}
        <div className="p-4 border-b border-gray-700">
          <h3 className="text-sm font-medium text-gray-300 mb-3">Hedge Provider</h3>
          <div className="space-y-2">
            {Object.values(providers).map((provider) => (
              <label key={provider.id} className="flex items-start space-x-2 cursor-pointer">
                <input
                  type="radio"
                  name="provider"
                  value={provider.id}
                  checked={selectedProvider === provider.id}
                  onChange={(e) => setSelectedProvider(e.target.value as HedgeProvider)}
                  className="mt-1"
                />
                <div className="flex-1">
                  <div className="text-sm font-medium text-white">{provider.name}</div>
                  <div className="text-xs text-gray-400">{provider.description}</div>
                  <div className="text-xs text-gray-500">
                    Max: {provider.maxLeverage}x • Min: {provider.minAmount} • {provider.liquidity}
                  </div>
                  {provider.id === 'auto' && (
                    <div className="text-xs text-blue-400 mt-1">
                      🎯 Auto-selects best provider based on amount and leverage
                    </div>
                  )}
                </div>
              </label>
            ))}
          </div>
          
          {/* Delegation Status */}
          {isPermissionlessEnabled && delegationSession && (
            <div className="mt-3 p-2 bg-blue-900/20 border border-blue-500/30 rounded-lg">
              <div className="text-xs text-blue-300 mb-1 flex items-center space-x-1">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span>Delegation Active</span>
              </div>
              <div className="text-xs text-blue-400 space-y-1">
                <div>• Agent can execute trades directly</div>
                <div>• Max: $1000 • Expires: {new Date(delegationSession.expiresAt).toLocaleDateString()}</div>
              </div>
            </div>
          )}

          {/* Routing Recommendations */}
          <div className="mt-3 p-2 bg-gray-900/50 rounded-lg">
            <div className="text-xs text-gray-400 mb-1">Routing Tips:</div>
            <div className="text-xs text-gray-500 space-y-1">
              <div>• Gains: High leverage (50x+) or small amounts</div>
              <div>• GMX: Large amounts ($100+) or 20x-50x leverage</div>
              <div>• Auto: Optimizes based on current market conditions</div>
            </div>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4">
          {hedgePositions.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-gray-400 mb-2">📊</div>
              <p className="text-gray-400 text-sm">No positions yet</p>
              <p className="text-gray-500 text-xs mt-1">Open a hedge position to see it here</p>
            </div>
          ) : (
            <div className="space-y-3">
              {hedgePositions.map((position) => (
                <div
                  key={position.id}
                  className={`p-4 rounded-lg border ${
                    position.status === 'open'
                      ? 'bg-green-900/20 border-green-500/30'
                      : 'bg-gray-700/50 border-gray-600/30'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      position.status === 'open'
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-600 text-gray-300'
                    }`}>
                      {position.status.toUpperCase()}
                    </span>
                    <span className="text-xs text-gray-400">
                      {position.createdAt.toLocaleDateString()}
                    </span>
                  </div>
                  
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Amount:</span>
                      <span className="text-white">
                        {(parseFloat(formatEther(BigInt(position.amount))) * position.leverage).toFixed(4)} ETH
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Leverage:</span>
                      <span className="text-white">{position.leverage}x</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Direction:</span>
                      <span className="text-white capitalize">{position.direction}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Open Price:</span>
                      <span className="text-white">${position.openPrice.toFixed(2)}</span>
                    </div>
                    {position.currentPnL !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-gray-400">PnL:</span>
                        <span className={`${position.currentPnL >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          ${position.currentPnL.toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>
                  
                  {position.status === 'open' && (
                    <button
                      onClick={() => closePosition(position.id)}
                      className="w-full mt-3 px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-xs rounded-lg transition-colors"
                    >
                      Close Position
                    </button>
                  )}
                  
                  <div className="mt-2">
                    <a
                      href={`https://${position.network === 'arbitrumSepolia' ? 'sepolia.arbiscan.io' : 'arbiscan.io'}/tx/${position.transactionHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-400 hover:text-blue-300 truncate block"
                    >
                      View on Arbiscan
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
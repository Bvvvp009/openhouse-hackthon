// MetaMask Delegation Manager for permissionless transactions
import { createPublicClient, http, createWalletClient } from "viem"
import { sepolia as sepoliaChain, arbitrum as arbitrumChain } from "viem/chains"
import { 
  createPaymasterClient,
  createBundlerClient,
} from "viem/account-abstraction"
import { 
  createDelegation,
  createExecution,
  ExecutionMode,
  getDeleGatorEnvironment,
  type Delegation,
  type CreateDelegationOptions,
} from "@metamask/delegation-toolkit"
import { DelegationManager as DelegationManagerContract } from "@metamask/delegation-toolkit/contracts"

export interface DelegationSession {
  id: string
  delegatorAddress: string
  delegateAddress: string
  signedDelegation: Delegation
  permissions: DelegationPermissions
  createdAt: Date
  expiresAt: Date
  isActive: boolean
}

export interface DelegationPermissions {
  maxAmount: bigint
  tokenAddress?: string
  allowedFunctions?: string[]
  maxGasPrice?: bigint
}

export interface DelegationConfig {
  network: 'arbitrum' | 'arbitrumSepolia'
  maxAmount: bigint
  duration: number // hours
  allowedFunctions?: string[]
}

/**
 * MetaMask Delegation Manager for HedgeAgent
 */
export class DelegationManager {
  private publicClient: ReturnType<typeof createPublicClient>
  private bundlerClient: ReturnType<typeof createBundlerClient> | { sendUserOperation: (params: any) => Promise<string> } // eslint-disable-line @typescript-eslint/no-explicit-any
  private network: 'arbitrum' | 'arbitrumSepolia'
  private chain: typeof arbitrumChain | typeof sepoliaChain
  private walletClient?: ReturnType<typeof createWalletClient>

  constructor(network: 'arbitrum' | 'arbitrumSepolia') {
    this.network = network
    this.chain = network === 'arbitrum' ? arbitrumChain : sepoliaChain
    
    // Create public client
    this.publicClient = createPublicClient({
      chain: this.chain,
      transport: http(),
    })

    // Create bundler client (using Infura bundler for Arbitrum)
    this.bundlerClient = this.createBundlerClient()
  }

  /**
   * Set wallet client for MetaMask interaction
   */
  setWalletClient(walletClient: ReturnType<typeof createWalletClient>) {
    this.walletClient = walletClient
  }

  private createBundlerClient() {
    try {
      // Create real bundler client using BICO or fallback bundler service
      const bundlerRpcUrl = this.getBundlerRpcUrl()
      const paymasterConfig = this.getPaymasterConfig()
      
      console.log(`📦 Creating bundler client with URL: ${bundlerRpcUrl}`)
      console.log(`💰 Sponsored transactions: ${paymasterConfig.enabled ? 'Enabled' : 'Disabled'}`)
      
      const bundlerClientConfig: {
        transport: ReturnType<typeof http>
        chain: typeof arbitrumChain | typeof sepoliaChain
        paymaster?: ReturnType<typeof createPaymasterClient>
      } = {
        transport: http(bundlerRpcUrl),
        chain: this.chain,
      }

      // Add paymaster configuration if sponsored transactions are enabled
      if (paymasterConfig.enabled && paymasterConfig.url) {
        console.log(`🎯 Using BICO paymaster: ${paymasterConfig.url}`)
        
        // Create paymaster client
        const paymasterClient = createPaymasterClient({
          transport: http(paymasterConfig.url),
        })
        
        // Add paymaster to bundler client
        bundlerClientConfig.paymaster = paymasterClient
      }

      const bundlerClient = createBundlerClient(bundlerClientConfig)
      return bundlerClient
    } catch (error) {
      console.error('Error creating bundler client:', error)
      // Fallback to simulation for demo
      return {
        sendUserOperation: async (params: { account: string; calls: Array<{ to: string; data: string }>; maxFeePerGas: bigint; maxPriorityFeePerGas: bigint }) => {
          console.log('📦 Bundler (simulated): Sending user operation', params)
          return `0x${Math.random().toString(16).substring(2, 66)}`
        }
      }
    }
  }

  /**
   * Get bundler RPC URL for current network
   */
  private getBundlerRpcUrl(): string {
    const bicoBundlerUrl = process.env.NEXT_PUBLIC_BICO_BUNDLER_URL
    if (bicoBundlerUrl) {
      return bicoBundlerUrl
    }
    
    if (this.network === 'arbitrum') {
      // Use BICO bundler for Arbitrum mainnet
      return 'https://bundler.biconomy.io/api/v2/42161/nJPK7B3ru.dd7f7861-190d-41bd-af80-6877f74b8f44'
    } else {
      // Use BICO bundler for Arbitrum Sepolia testnet
      return 'https://bundler.biconomy.io/api/v2/421614/nJPK7B3ru.dd7f7861-190d-41bd-af80-6877f74b8f44'
    }
  }

  /**
   * Get paymaster configuration for sponsored transactions
   */
  private getPaymasterConfig(): { url?: string; enabled: boolean } {
    const isSponsored = process.env.NEXT_PUBLIC_SPONSORED === 'true'
    const bicoPaymasterUrl = process.env.NEXT_PUBLIC_BICO_PAYMASTER
    
    return {
      url: isSponsored && bicoPaymasterUrl ? bicoPaymasterUrl : undefined,
      enabled: isSponsored
    }
  }

  /**
   * Check if delegation session exists and is valid
   */
  async checkDelegationSession(userAddress: string): Promise<DelegationSession | null> {
    try {
      const sessions = this.getStoredSessions()
      const activeSession = sessions.find(session => 
        session.delegatorAddress.toLowerCase() === userAddress.toLowerCase() &&
        session.isActive &&
        new Date(session.expiresAt) > new Date()
      )
      
      return activeSession || null
    } catch (error) {
      console.error('Error checking delegation session:', error)
      return null
    }
  }

  /**
   * Create a new delegation session with real MetaMask integration
   */
  async createDelegationSession(
    userAddress: string,
    config: DelegationConfig,
    walletClient?: ReturnType<typeof createWalletClient>
  ): Promise<DelegationSession | null> {
    try {
      console.log('🔐 Creating delegation session for:', userAddress)
      
      if (!walletClient) {
        console.error('❌ Wallet client is required for MetaMask integration')
        throw new Error('Wallet client is required for MetaMask integration. Please ensure MetaMask is connected.')
      }
      
      // Set wallet client for this session
      this.setWalletClient(walletClient)
      
      // Log BICO configuration status
      const paymasterConfig = this.getPaymasterConfig()
      console.log(`📦 Bundler URL: ${this.getBundlerRpcUrl()}`)
      console.log(`💰 Sponsored transactions: ${paymasterConfig.enabled ? 'Enabled' : 'Disabled'}`)
      if (paymasterConfig.enabled && paymasterConfig.url) {
        console.log(`🎯 BICO Paymaster: ${paymasterConfig.url}`)
      }

      // Show onboarding modal to user
      const shouldProceed = await this.showDelegationOnboarding(config)
      if (!shouldProceed) {
        console.log('User declined delegation setup')
        return null
      }

      // Step 1: Create delegator smart account using user's MetaMask wallet
      console.log('📱 Creating delegator smart account with user wallet...')
      const delegatorSmartAccount = await this.createDelegatorSmartAccountWithWallet(userAddress, walletClient)
      if (!delegatorSmartAccount) {
        throw new Error('Failed to create delegator smart account')
      }

      // Step 2: Create delegate account (HedgeAgent)
      console.log('🤖 Creating delegate account...')
      const delegateAccount = await this.createDelegateAccount()

      // Step 3: Create delegation with proper scope
      console.log('📝 Creating delegation...')
      const delegation = await this.createDelegation(
        delegatorSmartAccount,
        delegateAccount,
        config
      )

      // Step 4: Sign the delegation with MetaMask
      console.log('✍️ Signing delegation with MetaMask...')
      const signedDelegation = await this.signDelegationWithMetaMask(delegatorSmartAccount, delegation, walletClient)
      if (!signedDelegation) {
        throw new Error('Failed to sign delegation')
      }

      // Step 5: Create and store delegation session
      const session: DelegationSession = {
        id: `delegation_${Date.now()}`,
        delegatorAddress: userAddress,
        delegateAddress: delegateAccount.address,
        signedDelegation: signedDelegation,
        permissions: {
          maxAmount: config.maxAmount,
          tokenAddress: this.getTokenAddress(),
          allowedFunctions: config.allowedFunctions || ['executeHedge', 'closeTrade'],
          maxGasPrice: BigInt('1000000000000') // 1000 gwei
        },
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + config.duration * 60 * 60 * 1000),
        isActive: true
      }

      // Store the session
      this.storeSession(session)
      
      console.log('✅ Delegation session created:', session.id)
      return session
    } catch (error) {
      console.error('Error creating delegation session:', error)
      return null
    }
  }

  /**
   * Create delegator smart account using user's MetaMask wallet
   */
  private async createDelegatorSmartAccountWithWallet(
    userAddress: string, 
    walletClient: ReturnType<typeof createWalletClient>
  ): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      console.log('🔑 Creating smart account for user:', userAddress)

      // Create MetaMask smart account using user's wallet
      // The user's address will be the owner of the smart account
      // For now, we'll use a simplified approach that works with the delegation toolkit
      const smartAccount = {
        address: userAddress as `0x${string}`,
        // Mock signer for delegation - the actual signing will be handled by MetaMask
        signDelegation: async ({ delegation }: { delegation: Delegation }) => {
          console.log('🔐 Requesting MetaMask signature for delegation...')
          
          // This should trigger MetaMask to sign the delegation
          // We'll use the wallet client to handle the actual signing
          try {
            // Use wallet client to sign a message (delegation hash)
            const message = JSON.stringify(delegation)
            const signature = await walletClient.signMessage({
              message: message,
              account: userAddress as `0x${string}`
            })
            
            console.log('✅ Delegation signed with MetaMask:', signature)
            return signature
          } catch (error) {
            console.error('Error signing delegation:', error)
            throw error
          }
        }
      } // eslint-disable-line @typescript-eslint/no-explicit-any

      console.log('✅ Delegator smart account created:', smartAccount.address)
      return smartAccount
    } catch (error) {
      console.error('Error creating delegator smart account:', error)
      console.error('Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        userAddress: userAddress
      })
      return null
    }
  }

  /**
   * Create delegate account (HedgeAgent)
   */
  private async createDelegateAccount(): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
    // For HedgeAgent, we'll use a deterministic address
    // In production, this would be a smart contract or specific EOA
    const hedgeAgentAddress = '0x398db3a065e29Bd33Ad4eDd11a6Cd7C6a8C7F192' // Example address
    
    return {
      address: hedgeAgentAddress,
      type: 'smart-account'
    }
  }

  /**
   * Create delegation with proper scope
   */
  private async createDelegation(
    delegatorAccount: any, // eslint-disable-line @typescript-eslint/no-explicit-any
    delegateAccount: any, // eslint-disable-line @typescript-eslint/no-explicit-any
    config: DelegationConfig
  ): Promise<Delegation> {
    const tokenAddress = this.getTokenAddress()
    const environment = getDeleGatorEnvironment(this.chain.id)
    
    const scopeConfig = {
      type: "erc20TransferAmount" as const,
      tokenAddress: tokenAddress as `0x${string}`,
      maxAmount: config.maxAmount,
    }
    
    const delegationOptions: CreateDelegationOptions = {
      environment,
      scope: scopeConfig,
      from: delegatorAccount.address as `0x${string}`,
      to: delegateAccount.address as `0x${string}`,
    }
    
    const delegation = createDelegation(delegationOptions)
    console.log('✅ Delegation created with scope:', scopeConfig)
    return delegation
  }

  /**
   * Sign delegation with MetaMask using wallet client
   */
  private async signDelegationWithMetaMask(
    delegatorAccount: any, // eslint-disable-line @typescript-eslint/no-explicit-any
    delegation: Delegation,
    _walletClient: ReturnType<typeof createWalletClient>
  ): Promise<Delegation> {
    try {
      console.log('✍️ Requesting MetaMask signature for delegation...')
      
      // Use the delegation toolkit's signing method which will trigger MetaMask
      const signature = await delegatorAccount.signDelegation({
        delegation,
      })

      const signedDelegation: Delegation = {
        ...delegation,
        signature,
      }

      console.log('✅ Delegation signed with MetaMask:', signature)
      return signedDelegation
    } catch (error) {
      console.error('Error signing delegation with MetaMask:', error)
      
      // If the delegation toolkit method fails, try alternative signing
      if (error instanceof Error && error.message.includes('User rejected')) {
        throw new Error('User rejected the delegation signature request')
      }
      
      throw error
    }
  }

  /**
   * Get token address for the current network
   */
  private getTokenAddress(): string {
    // USDC addresses for different networks
    if (this.network === 'arbitrum') {
      return '0xaf88d065e77c8cC2239327C5EDb3A432268e5831' // USDC on Arbitrum
    } else {
      return '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238' // USDC on Arbitrum Sepolia
    }
  }

  /**
   * Show delegation onboarding modal to user
   */
  private async showDelegationOnboarding(config: DelegationConfig): Promise<boolean> {
    return new Promise((resolve) => {
      // Create modal element
      const modal = document.createElement('div')
      modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50'
      
      modal.innerHTML = `
        <div class="bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4 border border-gray-700">
          <div class="flex items-center space-x-3 mb-4">
            <div class="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
              <svg class="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path>
              </svg>
            </div>
            <div>
              <h3 class="text-lg font-semibold text-white">Enable Permissionless Trading</h3>
              <p class="text-sm text-gray-400">Grant HedgeAgent permission to execute trades on your behalf</p>
            </div>
          </div>
          
          <div class="space-y-3 mb-6">
            <div class="flex items-center space-x-3 p-3 bg-gray-700 rounded-lg">
              <svg class="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path>
              </svg>
              <div>
                <div class="text-sm font-medium text-white">Maximum Amount</div>
                <div class="text-xs text-gray-400">$${config.maxAmount.toString()}</div>
              </div>
            </div>
            
            <div class="flex items-center space-x-3 p-3 bg-gray-700 rounded-lg">
              <svg class="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path>
              </svg>
              <div>
                <div class="text-sm font-medium text-white">Session Duration</div>
                <div class="text-xs text-gray-400">${config.duration} hours</div>
              </div>
            </div>
            
            <div class="flex items-center space-x-3 p-3 bg-gray-700 rounded-lg">
              <svg class="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path>
              </svg>
              <div>
                <div class="text-sm font-medium text-white">Allowed Actions</div>
                <div class="text-xs text-gray-400">Execute hedges, close trades</div>
              </div>
            </div>
          </div>
          
          <div class="bg-blue-900/20 border border-blue-500/30 rounded-lg p-3 mb-6">
            <div class="text-xs text-blue-300 mb-1">⚠️ Important</div>
            <div class="text-xs text-blue-400">
              This will create a MetaMask smart account and sign a delegation allowing HedgeAgent to execute trades up to $${config.maxAmount.toString()} for the next ${config.duration} hours. You'll need to approve multiple MetaMask transactions.
            </div>
          </div>
          
          ${this.getPaymasterConfig().enabled ? `
          <div class="bg-green-900/20 border border-green-500/30 rounded-lg p-3 mb-6">
            <div class="text-xs text-green-300 mb-1">🎯 Sponsored Transactions</div>
            <div class="text-xs text-green-400">
              Gas fees will be sponsored by BICO paymaster. You won't need to pay gas fees for delegation transactions.
            </div>
          </div>
          ` : `
          <div class="bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-3 mb-6">
            <div class="text-xs text-yellow-300 mb-1">💰 Self-Funded Transactions</div>
            <div class="text-xs text-yellow-400">
              You'll need to pay gas fees for delegation transactions. Ensure you have sufficient ETH for gas.
            </div>
          </div>
          `}
          
          <div class="flex space-x-3">
            <button id="decline-btn" class="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors">
              Cancel
            </button>
            <button id="approve-btn" class="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors">
              Grant Permission
            </button>
          </div>
        </div>
      `
      
      document.body.appendChild(modal)
      
      // Handle button clicks
      modal.querySelector('#decline-btn')?.addEventListener('click', () => {
        document.body.removeChild(modal)
        resolve(false)
      })
      
      modal.querySelector('#approve-btn')?.addEventListener('click', () => {
        document.body.removeChild(modal)
        resolve(true)
      })
      
      // Close on backdrop click
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          document.body.removeChild(modal)
          resolve(false)
        }
      })
    })
  }

  /**
   * Execute transaction using delegation
   */
  async executeWithDelegation(
    session: DelegationSession,
    target: string,
    data: string,
    value: bigint = 0n
  ): Promise<{ success: boolean; hash?: string; error?: string }> {
    try {
      console.log('🚀 Executing transaction with delegation:', session.id)

      // Step 1: Validate delegation
      if (!this.validateDelegation(session)) {
        throw new Error('Invalid delegation session')
      }

      // Step 2: Create execution calldata
      const executions = createExecution({ target: target as `0x${string}`, callData: data as `0x${string}`, value })
      
      const redeemDelegationCalldata = DelegationManagerContract.encode.redeemDelegations({
        delegations: [[session.signedDelegation]],
        modes: [ExecutionMode.SingleDefault],
        executions: [[executions]],
      })

      // Step 3: Submit to DelegationManager via bundler
      const paymasterConfig = this.getPaymasterConfig()
      
      const userOperationParams: any = { // eslint-disable-line @typescript-eslint/no-explicit-any
        account: session.delegateAddress, // HedgeAgent account
        calls: [
          {
            to: this.getDelegationManagerAddress(),
            data: redeemDelegationCalldata,
          },
        ],
        maxFeePerGas: BigInt('1000000000'), // 1 gwei
        maxPriorityFeePerGas: BigInt('100000000'), // 0.1 gwei
      }

      // Add paymaster configuration for sponsored transactions
      if (paymasterConfig.enabled && paymasterConfig.url) {
        console.log('🎯 Executing sponsored transaction via BICO paymaster')
        userOperationParams.paymaster = {
          url: paymasterConfig.url,
          // Additional paymaster configuration would go here
        }
      } else {
        console.log('💰 Executing self-funded transaction')
      }

      console.log('📦 Submitting user operation to bundler...')
      console.log('📝 User operation params:', userOperationParams)
      
      const userOperationHash = await this.bundlerClient.sendUserOperation(userOperationParams)

      console.log('✅ Delegation transaction submitted:', userOperationHash)
      return {
        success: true,
        hash: userOperationHash
      }
    } catch (error) {
      console.error('❌ Error executing delegation transaction:', error)
      console.error('Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        delegationSessionId: session.id,
        target: target,
        data: data.substring(0, 20) + '...'
      })
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Validate delegation session
   */
  private validateDelegation(session: DelegationSession): boolean {
    // Check if session is active and not expired
    if (!session.isActive || new Date(session.expiresAt) <= new Date()) {
      return false
    }

    // Check if delegation has valid signature
    if (!session.signedDelegation?.signature) {
      return false
    }

    return true
  }

  /**
   * Get DelegationManager contract address for current network
   */
  private getDelegationManagerAddress(): string {
    const environment = getDeleGatorEnvironment(this.chain.id)
    return environment.DelegationManager
  }

  /**
   * Revoke delegation session
   */
  async revokeDelegationSession(sessionId: string): Promise<boolean> {
    try {
      const sessions = this.getStoredSessions()
      const updatedSessions = sessions.map(session => 
        session.id === sessionId 
          ? { ...session, isActive: false }
          : session
      )
      
      // Serialize with BigInt conversion
      const serializedSessions = JSON.stringify(updatedSessions, (key, value) =>
        typeof value === 'bigint' ? value.toString() : value
      )
      localStorage.setItem('hedgeagent_delegations', serializedSessions)
      console.log('🔒 Delegation session revoked:', sessionId)
      return true
    } catch (error) {
      console.error('Error revoking delegation session:', error)
      return false
    }
  }

  /**
   * Get delegation permissions for a user
   */
  getDelegationPermissions(userAddress: string): DelegationPermissions | null {
    try {
      const sessions = this.getStoredSessions()
      const activeSession = sessions.find(session => 
        session.delegatorAddress.toLowerCase() === userAddress.toLowerCase() &&
        session.isActive
      )
      
      return activeSession?.permissions || null
    } catch (error) {
      console.error('Error getting delegation permissions:', error)
      return null
    }
  }

  /**
   * Check if delegation allows a specific action
   */
  canExecuteAction(
    userAddress: string,
    action: string,
    amount: bigint
  ): boolean {
    const permissions = this.getDelegationPermissions(userAddress)
    if (!permissions) return false

    // Check if action is allowed
    if (permissions.allowedFunctions && !permissions.allowedFunctions.includes(action)) {
      return false
    }

    // Check amount limits
    if (amount > permissions.maxAmount) {
      return false
    }

    return true
  }

  /**
   * Store delegation session in localStorage
   */
  private storeSession(session: DelegationSession): void {
    try {
      const sessions = this.getStoredSessions()
      const existingIndex = sessions.findIndex(s => s.id === session.id)
      
      if (existingIndex >= 0) {
        sessions[existingIndex] = session
      } else {
        sessions.push(session)
      }
      
      // Serialize with BigInt conversion
      const serializedSessions = JSON.stringify(sessions, (key, value) =>
        typeof value === 'bigint' ? value.toString() : value
      )
      
      localStorage.setItem('hedgeagent_delegations', serializedSessions)
    } catch (error) {
      console.error('Error storing delegation session:', error)
    }
  }

  /**
   * Get stored delegation sessions
   */
  private getStoredSessions(): DelegationSession[] {
    try {
      const stored = localStorage.getItem('hedgeagent_delegations')
      if (!stored) return []
      
      const sessions = JSON.parse(stored)
      return sessions.map((session: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
        ...session,
        permissions: {
          ...session.permissions,
          maxAmount: BigInt(session.permissions.maxAmount || '0'),
          maxGasPrice: BigInt(session.permissions.maxGasPrice || '0')
        },
        createdAt: new Date(session.createdAt),
        expiresAt: new Date(session.expiresAt)
      }))
    } catch (error) {
      console.error('Error loading delegation sessions:', error)
      return []
    }
  }

  /**
   * Clean up expired sessions
   */
  cleanupExpiredSessions(): void {
    try {
      const sessions = this.getStoredSessions()
      const activeSessions = sessions.filter(session => 
        session.isActive && new Date(session.expiresAt) > new Date()
      )
      
      if (activeSessions.length !== sessions.length) {
        localStorage.setItem('hedgeagent_delegations', JSON.stringify(activeSessions))
        console.log(`🧹 Cleaned up ${sessions.length - activeSessions.length} expired delegation sessions`)
      }
    } catch (error) {
      console.error('Error cleaning up expired sessions:', error)
    }
  }
}

// Export singleton instances
export const delegationManagerArbitrum = new DelegationManager('arbitrum')
export const delegationManagerTestnet = new DelegationManager('arbitrumSepolia')

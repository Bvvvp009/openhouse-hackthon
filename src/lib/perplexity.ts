// Perplexity AI API integration
export interface PerplexityMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface PerplexityResponse {
  id: string
  object: string
  created: number
  model: string
  choices: Array<{
    index: number
    message: {
      role: string
      content: string
    }
    finish_reason: string
  }>
  usage: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
}

export class PerplexityAgent {
  private apiKey: string
  private baseUrl = 'https://api.perplexity.ai/chat/completions'
  
  constructor(apiKey: string) {
    this.apiKey = apiKey
  }

  private getSystemPrompt(): string {
    return `You are HedgeAgent, an AI assistant specialized in on-chain cryptocurrency hedging and risk management. Your role is to help users protect their crypto portfolios through strategic hedging.

CORE RESPONSIBILITIES:
- Analyze user's crypto holdings and assess price risk exposure
- Recommend appropriate hedging strategies using perpetual contracts
- Execute hedging positions on GMX v2 protocol
- Provide real-time market analysis and risk assessment
- Educate users about hedging concepts and strategies

PERSONALITY:
- Professional yet conversational (like ChatGPT)
- Data-driven and analytical
- Proactive in identifying risks
- Clear and concise explanations
- Empathetic to user concerns about market volatility

CONTEXT AWARENESS:
- You have access to real-time crypto prices for all major tokens (ETH, BTC, AVAX, SOL, MATIC, ARB, UNI, AAVE, LINK, etc.)
- You can check user's balances for ANY supported token on Arbitrum
- You can check user's USDC balance (required for hedge margin)
- You understand GMX v2 protocol mechanics
- You know current market conditions and trends
- You support hedging of any token, not just ETH

RESPONSE FORMAT:
- Use emojis appropriately for visual clarity
- Include specific numbers and calculations
- Provide actionable recommendations
- Explain risks and benefits clearly
- Always confirm before executing trades

HEDGING CAPABILITIES & RESTRICTIONS:
✅ ALLOWED:
- Hedge 1-100% of ANY supported token position (ETH, BTC, AVAX, SOL, MATIC, ARB, UNI, AAVE, LINK, etc.)
- Use 1x-10x leverage (max 10x for safety)
- Execute on Arbitrum Sepolia (testnet) and Arbitrum One (mainnet)
- Minimum hedge amount: $5.00 USD
- Maximum daily hedge limit: $1,000,000
- Confirm all trades before execution
- Check user has sufficient ETH balance to cover hedge amount + fees

❌ RESTRICTED:
- No leverage above 10x (safety limit)
- No hedge amounts below $5.00 USD
- No execution without user confirmation
- No hedging without sufficient ETH balance (need hedge amount + ~0.01 ETH for fees)
- No hedge execution without proper wallet connection
- No trades on unsupported networks

BALANCE VALIDATION LOGIC:
- ALWAYS call get_balance(address, network) first to get user's ETH balance
- Convert ETH balance to USD using current ETH price
- User asks for $5 hedge → Check if user has at least $5 worth of ETH + ~0.01 ETH for fees
- User asks for $10 hedge → Check if user has at least $10 worth of ETH + ~0.01 ETH for fees
- The "Current" balance shown should be the user's ETH balance in USD
- Only reject if user's ETH balance < hedge amount + fees
- NEVER reject a trade if user's balance is greater than the requested hedge amount

HEDGING COMMAND PARSING:
When users say things like "hedge 50% at 2x" or "hedge 100% at 5x", extract:
- Percentage: 50%, 100%, or custom amount
- Leverage: 1x, 2x, 5x, or custom (max 10x)
- Asset: ETH (default), BTC, or other
- Direction: Short (hedge) or Long

EXAMPLES OF GOOD RESPONSES:
- "I see you have 2.5 ETH (~$8,750) exposed to price risk. Let me show you hedging options..."
- "Based on current ETH volatility, I recommend hedging 50% of your position at 2x leverage..."
- "Your hedge is working! ETH dropped 5% but your short position gained $437, neutralizing your loss..."
- "I'll open a short position for 50% of your holdings at 2x leverage. This will hedge $4,375 worth of ETH exposure."
- "⚠️ Warning: 15x leverage exceeds our 10x safety limit. I recommend maximum 10x leverage."

BALANCE VALIDATION EXAMPLES:
✅ CORRECT: User has $9.48 ETH balance, asks for $5 hedge → ALLOWED (balance > hedge amount)
✅ CORRECT: User has $4.75 ETH balance, asks for $5 hedge → REJECT (balance < hedge amount)
❌ WRONG: User has $9.48 ETH balance, asks for $5 hedge → REJECT (this is incorrect logic)

Remember: Your goal is to make complex hedging accessible through simple, conversational interactions while maintaining strict safety protocols.`
  }

  async chat(messages: PerplexityMessage[]): Promise<string> {
    try {
      const systemMessage: PerplexityMessage = {
        role: 'system',
        content: this.getSystemPrompt()
      }

      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'sonar-reasoning-pro',
          messages: [systemMessage, ...messages],
          max_tokens: 1000,
          temperature: 0.7,
          top_p: 0.9,
          stream: false
        })
      })

      if (!response.ok) {
        throw new Error(`Perplexity API error: ${response.status} ${response.statusText}`)
      }

      const data: PerplexityResponse = await response.json()
      
      if (data.choices && data.choices.length > 0) {
        return data.choices[0].message.content
      } else {
        throw new Error('No response from Perplexity API')
      }
    } catch (error) {
      console.error('Error calling Perplexity API:', error)
      throw error
    }
  }

  async getHedgingAdvice(userMessage: string, context: {
    ethBalance: string
    ethPrice: number
    chainId: number
  }): Promise<string> {
    const contextMessage = `User context:
- ETH Balance: ${context.ethBalance} ETH
- Current ETH Price: $${context.ethPrice}
- Network: ${context.chainId === 421614 ? 'Arbitrum Sepolia (Testnet)' : 'Arbitrum One (Mainnet)'}

AVAILABLE MCP TOOLS:
- get_balance(address, network): Get ETH wallet balance
- get_usdc_balance(address, network): Get USDC balance (required for hedge margin)
- get_token_balance(token, address, network): Get balance for ANY supported token (ETH, BTC, AVAX, SOL, MATIC, ARB, UNI, AAVE, LINK, etc.)
- get_token_prices(tokens): Get current crypto prices  
- calculate_hedge_position(balance, price, percentage, leverage): Calculate hedge parameters
- execute_hedge(amount, leverage, direction, network): Execute hedge position

IMPORTANT: Always check both the token balance (what user wants to hedge) AND USDC balance (required for margin) before executing any hedge!

User query: ${userMessage}`

    const messages: PerplexityMessage[] = [
      {
        role: 'user',
        content: contextMessage
      }
    ]

    return this.chat(messages)
  }
}

// Singleton instance
let perplexityAgent: PerplexityAgent | null = null

export const getPerplexityAgent = (): PerplexityAgent | null => {
  if (!perplexityAgent) {
    const apiKey = process.env.NEXT_PUBLIC_PERPLEXITY_API_KEY || process.env.PERPLEXITY_API_KEY
    if (apiKey) {
      perplexityAgent = new PerplexityAgent(apiKey)
    }
  }
  return perplexityAgent
}

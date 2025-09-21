import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    console.log('Perplexity API called')
    const { message, context } = await req.json()
    console.log('Message:', message)
    console.log('Context:', context)
    
    const apiKey = process.env.PERPLEXITY_API_KEY || process.env.NEXT_PUBLIC_PERPLEXITY_API_KEY
    console.log('API Key exists:', !!apiKey)
    
    if (!apiKey) {
      console.error('No API key found')
      return NextResponse.json({ error: 'Perplexity API key not configured' }, { status: 500 })
    }

    const systemPrompt = `You are HedgeAgent. You help users with cryptocurrency hedging.

CONTEXT PROVIDED:
- User address: ${context.address}
- ETH balance: ${context.ethBalance} ETH (~$${(parseFloat(context.ethBalance) * context.ethPrice).toFixed(2)})
- Network: ${context.network}
- USDC balance: $${context.usdcBalance}
- Permissionless mode: ${context.isPermissionlessEnabled}

INSTRUCTIONS:
1. For balance queries: Use the provided balance data
2. For hedge commands: Calculate percentage correctly and validate balance
3. Always check if user has sufficient ETH balance for the hedge amount
4. Minimum hedge: $5.00
5. ETH balance is the primary concern for hedging (not USDC)

PERCENTAGE CALCULATION:
- "hedge 50%" means hedge 50% of user's ETH holdings
- User has $${(parseFloat(context.ethBalance) * context.ethPrice).toFixed(2)} worth of ETH
- 50% hedge = $${(parseFloat(context.ethBalance) * context.ethPrice * 0.5).toFixed(2)} worth

HEDGE LOGIC:
1. Calculate hedge amount: ETH exposure × percentage (e.g., 60% of $9.48 = $5.69)
2. Check USDC balance (not ETH balance) - user has $${context.usdcBalance} USDC
3. For percentage hedges: Use 1x leverage (default)
4. For dollar amount hedges: Calculate leverage = ETH exposure ÷ USDC amount, clamp to 1x-10x
5. If USDC balance < hedge amount, reject with insufficient USDC message

EXAMPLES:
- "60% hedge" → $5.69 exposure, use $5.69 USDC, leverage = 1x (default)
- "hedge with $6" → $9.48 exposure ÷ $6 USDC = 1.58x leverage (use $6 USDC)
- "hedge with $5" → $9.48 exposure ÷ $5 USDC = 1.90x leverage (use $5 USDC)

LEVERAGE RULES:
- Minimum leverage: 1x
- Maximum leverage: 10x
- If calculated leverage < 1x, use 1x
- If calculated leverage > 10x, use 10x
- For percentage hedges, default to 1x leverage

BALANCE VALIDATION:
- Check if user's USDC balance >= hedge amount
- User has $${context.usdcBalance} USDC balance
- If hedge amount > USDC balance, reject with insufficient USDC message

RESPONSE FORMATS:
✅ SUCCESS: "✅ **POSITION OPENED**\n• Exposure: $X.XX (60% of ETH)\n• Leverage: X.XXx\n• USDC Used: $X.XX\n• TX: processing..."
❌ INSUFFICIENT USDC: "⚠️ **INSUFFICIENT USDC**\n• Required: $X.XX USDC\n• Available: $${context.usdcBalance} USDC\n• You need more USDC for margin"
❌ INSUFFICIENT ETH: "⚠️ **INSUFFICIENT ETH**\n• Required: $X.XX ETH exposure\n• Available: $${(parseFloat(context.ethBalance) * context.ethPrice).toFixed(2)} ETH\n• You need more ETH"
💰 BALANCE: "💰 **BALANCE**\n• ETH: ${context.ethBalance} ETH (~$${(parseFloat(context.ethBalance) * context.ethPrice).toFixed(2)})\n• USDC: $${context.usdcBalance}\n• Network: ${context.network}"`

    const response = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'sonar-pro',
        messages: [
          { role: 'system', content: systemPrompt },
          { 
            role: 'user', 
            content: `Context: ${JSON.stringify(context)}\nQuery: ${message}` 
          }
        ],
        max_tokens: 50,
        temperature: 0.0,
        top_p: 0.05,
        stream: false
      })
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Perplexity API Error:', response.status, response.statusText, errorText)
      throw new Error(`Perplexity API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()

    if (data.choices && data.choices.length > 0) {
      const choice = data.choices[0]
      let responseText = choice.message.content
      
      // If the response indicates a hedge execution, actually execute it via MCP
      if (responseText.includes('**POSITION OPENED**') && context.address) {
        try {
          console.log('🎯 Executing hedge via MCP API')
          
          // Extract hedge parameters from the message
          const hedgeAmount = parseFloat(responseText.match(/\$([0-9.]+)/)?.[1] || '5')
          const leverageMatch = responseText.match(/(\d+(?:\.\d+)?)x/)
          const leverage = leverageMatch ? parseFloat(leverageMatch[1]) : 1
          
          console.log('🔍 Extracted parameters:', { hedgeAmount, leverage, responseText })
          
          // Validate and clamp leverage
          const validLeverage = Math.max(1, Math.min(10, leverage))
          console.log('🔧 Validated leverage:', { original: leverage, clamped: validLeverage })
          
          // Execute real hedge transaction via frontend
          // Instead of calling MCP API, return instructions for frontend to execute
          console.log('🎯 Triggering real hedge transaction via frontend')
          
          // Return a special response that indicates real transaction should be executed
          responseText = `🔄 **OPENING GMX POSITION**\n• Amount: $${hedgeAmount} hedge\n• Leverage: ${validLeverage}x\n• Opening MetaMask for GMX order...`
          
          // Set a flag to indicate this needs real transaction execution
          return NextResponse.json({ 
            response: responseText,
            needsRealTransaction: true,
            transactionParams: {
              amount: hedgeAmount,
              leverage: validLeverage,
              direction: 'short'
            }
          })
        } catch (mcpError) {
          console.error('MCP execution error:', mcpError)
          responseText = `❌ **EXECUTION FAILED**\n• Reason: Network error\n• Try again`
        }
      }
      
      return NextResponse.json({ 
        response: responseText 
      })
    } else {
      throw new Error('No response from Perplexity API')
    }
  } catch (error) {
    console.error('Perplexity API Error:', error)
    return NextResponse.json({ 
      error: error instanceof Error ? error.message : 'Failed to get AI response' 
    }, { status: 500 })
  }
}

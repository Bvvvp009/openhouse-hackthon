import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, params } = body

    if (!action) {
      return NextResponse.json({ error: 'Action is required' }, { status: 400 })
    }

    console.log(`🔄 Direct API: ${action} with params:`, params)
    
    if (action === 'execute_hedge') {
      console.log('🔍 Hedge execution params:', {
        amount: params.amount,
        leverage: params.leverage,
        leverageType: typeof params.leverage,
        direction: params.direction,
        network: params.network,
        userAddress: params.userAddress
      })
    }

    let result

    switch (action) {
      case 'execute_hedge':
        // Call hedge execution directly via the hedge API route
        const hedgeResponse = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/hedge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'execute_hedge',
            amount: params.amount,
            leverage: params.leverage,
            direction: params.direction,
            network: params.network,
            userAddress: params.userAddress
          })
        })
        
        const hedgeData = await hedgeResponse.json()
        
        if (hedgeData.status === 'executed') {
          result = {
            success: true,
            transactionHash: hedgeData.transactionHash,
            amount: params.amount,
            leverage: params.leverage,
            direction: params.direction,
            network: params.network
          }
        } else {
          result = {
            success: false,
            error: hedgeData.error || 'Hedge execution failed'
          }
        }
        break
      
      case 'get_balance':
        // Call balance API directly
        const balanceResponse = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/hedge?action=get_balance&address=${params.address}&network=${params.network}`)
        const balanceData = await balanceResponse.json()
        result = balanceData
        break
      
      case 'get_token_prices':
        // Call token prices API directly
        const pricesResponse = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/hedge?action=get_token_prices&tokens=${params.tokens.join(',')}`)
        const pricesData = await pricesResponse.json()
        result = pricesData
        break
      
      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 })
    }

    if (!result.success) {
      return NextResponse.json({ 
        success: false, 
        error: result.error || 'Unknown error' 
      }, { status: 500 })
    }
    
    return NextResponse.json({
      success: true,
      ...result
    })

  } catch (error) {
    console.error('Direct API error:', error)
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }, { status: 500 })
  }
}

// Hedge command parser for extracting parameters from user chat
export interface HedgeCommand {
  percentage: number // 0.5 for 50%, 1.0 for 100%
  leverage: number // 1, 2, 5, or custom
  asset: string // 'ETH', 'BTC', etc.
  direction: 'short' | 'long' // 'short' for hedging
  amount?: number // Custom USD amount if specified
}

export class HedgeParser {
  static parseHedgeCommand(message: string): HedgeCommand | null {
    const lowerMessage = message.toLowerCase()
    
    // Check if it's a hedge command
    if (!lowerMessage.includes('hedge')) {
      return null
    }

    // Extract percentage
    let percentage = 1.0 // Default to 100%
    if (lowerMessage.includes('50%')) {
      percentage = 0.5
    } else if (lowerMessage.includes('100%')) {
      percentage = 1.0
    } else if (lowerMessage.includes('25%')) {
      percentage = 0.25
    } else if (lowerMessage.includes('75%')) {
      percentage = 0.75
    } else {
      // Look for custom percentage
      const percentageMatch = lowerMessage.match(/(\d+)%/);
      if (percentageMatch) {
        percentage = parseInt(percentageMatch[1]) / 100
      }
    }

    // Extract leverage
    let leverage = 1 // Default to 1x
    if (lowerMessage.includes('2x')) {
      leverage = 2
    } else if (lowerMessage.includes('5x')) {
      leverage = 5
    } else if (lowerMessage.includes('10x')) {
      leverage = 10
    } else {
      // Look for custom leverage
      const leverageMatch = lowerMessage.match(/(\d+)x/);
      if (leverageMatch) {
        leverage = parseInt(leverageMatch[1])
      }
    }

    // Extract asset
    let asset = 'ETH' // Default to ETH
    if (lowerMessage.includes('btc') || lowerMessage.includes('bitcoin')) {
      asset = 'BTC'
    } else if (lowerMessage.includes('eth') || lowerMessage.includes('ethereum')) {
      asset = 'ETH'
    }

    // Extract custom amount (USD)
    let amount: number | undefined
    const amountMatch = lowerMessage.match(/\$(\d+(?:\.\d+)?)/);
    if (amountMatch) {
      amount = parseFloat(amountMatch[1])
    }

    return {
      percentage,
      leverage,
      asset,
      direction: 'short', // Hedging is always short
      amount
    }
  }

  static formatHedgeCommand(command: HedgeCommand): string {
    const percentageText = `${Math.round(command.percentage * 100)}%`
    const leverageText = `${command.leverage}x`
    
    if (command.amount) {
      return `Hedge $${command.amount} worth of ${command.asset} at ${leverageText} leverage`
    } else {
      return `Hedge ${percentageText} of ${command.asset} holdings at ${leverageText} leverage`
    }
  }

  static validateHedgeCommand(command: HedgeCommand, userBalance: number, assetPrice: number): {
    valid: boolean
    error?: string
    estimatedCollateral: number
  } {
    // Validate leverage
    if (command.leverage < 1 || command.leverage > 10) {
      return {
        valid: false,
        error: 'Leverage must be between 1x and 10x',
        estimatedCollateral: 0
      }
    }

    // Calculate position size
    const positionSize = command.amount 
      ? command.amount 
      : userBalance * assetPrice * command.percentage

    // Calculate required collateral
    const estimatedCollateral = positionSize / command.leverage

    // Validate collateral is reasonable
    if (estimatedCollateral < 5) {
      return {
        valid: false,
        error: 'Position size too small (minimum $5 collateral required)',
        estimatedCollateral
      }
    }

    if (estimatedCollateral > 100000) {
      return {
        valid: false,
        error: 'Position size too large (maximum $100,000 collateral)',
        estimatedCollateral
      }
    }

    return {
      valid: true,
      estimatedCollateral
    }
  }
}


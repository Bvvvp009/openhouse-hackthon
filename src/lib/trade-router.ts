// Trade routing optimization system for best execution across providers
import { GAINS_CONFIG } from './gains-config'
import { GMX_V2_CONFIG } from './gmx-config'

export interface TradeRoute {
  provider: 'gmx' | 'gains'
  route: string
  estimatedCost: number
  estimatedSlippage: number
  estimatedGas: string
  executionTime: number
  score: number
}

export interface RoutingParams {
  amount: string
  leverage: number
  direction: 'long' | 'short'
  urgency: 'low' | 'medium' | 'high'
  maxSlippage?: number
  maxCost?: number
}

export interface RouteOptimization {
  bestRoute: TradeRoute
  alternativeRoutes: TradeRoute[]
  routingReason: string
  estimatedTotalCost: number
}

/**
 * Trade router for optimizing execution across GMX and Gains Network
 */
export class TradeRouter {
  private gmxConfig = GMX_V2_CONFIG.arbitrum
  private gainsConfig = GAINS_CONFIG.arbitrum

  /**
   * Find the best trade route based on parameters
   */
  findBestRoute(params: RoutingParams): RouteOptimization {
    const routes = this.generateAllRoutes(params)
    const bestRoute = this.selectBestRoute(routes, params)
    const alternativeRoutes = routes
      .filter(route => route.provider !== bestRoute.provider)
      .sort((a, b) => b.score - a.score)

    return {
      bestRoute,
      alternativeRoutes,
      routingReason: this.getRoutingReason(bestRoute, params),
      estimatedTotalCost: bestRoute.estimatedCost
    }
  }

  /**
   * Generate all possible trade routes
   */
  private generateAllRoutes(params: RoutingParams): TradeRoute[] {
    const routes: TradeRoute[] = []

    // GMX Route
    routes.push(this.createGMXRoute(params))
    
    // Gains Network Route
    routes.push(this.createGainsRoute(params))

    return routes
  }

  /**
   * Create GMX v2 route
   */
  private createGMXRoute(params: RoutingParams): TradeRoute {
    const amount = parseFloat(params.amount.replace('$', ''))
    
    // GMX-specific calculations
    const baseCost = amount * 0.001 // 0.1% base fee
    const executionFee = 0.01 // 0.01 ETH execution fee
    const gasEstimate = '500000'
    const slippage = this.calculateGMXSlippage(amount, params.leverage)
    const executionTime = this.calculateGMXExecutionTime(params.urgency)
    
    const totalCost = baseCost + (executionFee * 3000) // Convert ETH to USD
    const score = this.calculateScore(totalCost, slippage, executionTime, params)

    return {
      provider: 'gmx',
      route: `GMX v2 → ETH/USD → ${params.leverage}x leverage`,
      estimatedCost: totalCost,
      estimatedSlippage: slippage,
      estimatedGas: gasEstimate,
      executionTime: executionTime,
      score: score
    }
  }

  /**
   * Create Gains Network route
   */
  private createGainsRoute(params: RoutingParams): TradeRoute {
    const amount = parseFloat(params.amount.replace('$', ''))
    
    // Gains-specific calculations
    const baseCost = amount * 0.002 // 0.2% base fee (higher than GMX)
    const gasEstimate = '400000'
    const slippage = this.calculateGainsSlippage(amount, params.leverage)
    const executionTime = this.calculateGainsExecutionTime(params.urgency)
    
    const totalCost = baseCost
    const score = this.calculateScore(totalCost, slippage, executionTime, params)

    return {
      provider: 'gains',
      route: `Gains Network → ETH/USD → ${params.leverage}x leverage`,
      estimatedCost: totalCost,
      estimatedSlippage: slippage,
      estimatedGas: gasEstimate,
      executionTime: executionTime,
      score: score
    }
  }

  /**
   * Calculate GMX slippage based on amount and leverage
   */
  private calculateGMXSlippage(amount: number, leverage: number): number {
    // GMX has low slippage due to GLP model
    const baseSlippage = 0.05 // 0.05% base slippage
    const leverageMultiplier = Math.min(leverage / 10, 2) // Max 2x multiplier
    const amountMultiplier = Math.min(amount / 10000, 1.5) // Max 1.5x for large amounts
    
    return baseSlippage * leverageMultiplier * amountMultiplier
  }

  /**
   * Calculate Gains slippage based on amount and leverage
   */
  private calculateGainsSlippage(amount: number, leverage: number): number {
    // Gains may have slightly higher slippage
    const baseSlippage = 0.08 // 0.08% base slippage
    const leverageMultiplier = Math.min(leverage / 20, 3) // Higher leverage tolerance
    const amountMultiplier = Math.min(amount / 5000, 2) // Different scaling
    
    return baseSlippage * leverageMultiplier * amountMultiplier
  }

  /**
   * Calculate GMX execution time
   */
  private calculateGMXExecutionTime(urgency: 'low' | 'medium' | 'high'): number {
    const baseTime = 30000 // 30 seconds base
    const urgencyMultiplier = urgency === 'high' ? 0.5 : urgency === 'medium' ? 1 : 1.5
    
    return baseTime * urgencyMultiplier
  }

  /**
   * Calculate Gains execution time
   */
  private calculateGainsExecutionTime(urgency: 'low' | 'medium' | 'high'): number {
    const baseTime = 25000 // 25 seconds base (slightly faster)
    const urgencyMultiplier = urgency === 'high' ? 0.5 : urgency === 'medium' ? 1 : 1.5
    
    return baseTime * urgencyMultiplier
  }

  /**
   * Calculate route score (higher is better)
   */
  private calculateScore(cost: number, slippage: number, executionTime: number, params: RoutingParams): number {
    // Cost score (lower cost = higher score)
    const costScore = Math.max(0, 100 - (cost / parseFloat(params.amount.replace('$', '')) * 10000))
    
    // Slippage score (lower slippage = higher score)
    const slippageScore = Math.max(0, 100 - (slippage * 1000))
    
    // Execution time score (faster = higher score)
    const timeScore = Math.max(0, 100 - (executionTime / 1000))
    
    // Leverage bonus for high leverage trades
    const leverageBonus = params.leverage > 50 ? 20 : params.leverage > 20 ? 10 : 0
    
    // Amount bonus for larger trades
    const amount = parseFloat(params.amount.replace('$', ''))
    const amountBonus = amount > 1000 ? 15 : amount > 100 ? 10 : 5
    
    return costScore * 0.4 + slippageScore * 0.3 + timeScore * 0.2 + leverageBonus + amountBonus
  }

  /**
   * Select the best route based on scores and constraints
   */
  private selectBestRoute(routes: TradeRoute[], params: RoutingParams): TradeRoute {
    let validRoutes = routes

    // Apply constraints
    if (params.maxSlippage) {
      validRoutes = validRoutes.filter(route => route.estimatedSlippage <= params.maxSlippage!)
    }

    if (params.maxCost) {
      validRoutes = validRoutes.filter(route => route.estimatedCost <= params.maxCost!)
    }

    // If no valid routes, return the highest scoring one
    if (validRoutes.length === 0) {
      return routes.sort((a, b) => b.score - a.score)[0]
    }

    // Return the highest scoring valid route
    return validRoutes.sort((a, b) => b.score - a.score)[0]
  }

  /**
   * Get human-readable routing reason
   */
  private getRoutingReason(route: TradeRoute, params: RoutingParams): string {
    const reasons: string[] = []

    if (route.provider === 'gmx') {
      reasons.push('Low fees with GLP model')
      if (params.leverage <= 50) {
        reasons.push('Optimal leverage range')
      }
      if (parseFloat(params.amount.replace('$', '')) >= 100) {
        reasons.push('Better for large amounts')
      }
    } else {
      reasons.push('High leverage support (up to 150x)')
      if (params.leverage > 50) {
        reasons.push('Best for high leverage trades')
      }
      reasons.push('Faster execution')
    }

    reasons.push(`Lowest cost: $${route.estimatedCost.toFixed(2)}`)
    reasons.push(`Minimal slippage: ${route.estimatedSlippage.toFixed(3)}%`)

    return reasons.join(' • ')
  }

  /**
   * Get routing recommendations for a trade
   */
  getRoutingRecommendations(params: RoutingParams): string[] {
    const recommendations: string[] = []
    const amount = parseFloat(params.amount.replace('$', ''))

    if (params.leverage > 50) {
      recommendations.push('🎯 Use Gains Network for leverage above 50x')
    } else if (params.leverage > 20) {
      recommendations.push('⚡ GMX v2 optimal for 20x-50x leverage')
    }

    if (amount < 10) {
      recommendations.push('💰 Gains Network better for amounts under $10')
    } else if (amount >= 100) {
      recommendations.push('🏦 GMX v2 better for large amounts ($100+)')
    }

    if (params.urgency === 'high') {
      recommendations.push('🚀 Gains Network offers faster execution')
    }

    return recommendations
  }
}

// Export singleton instance
export const tradeRouter = new TradeRouter()

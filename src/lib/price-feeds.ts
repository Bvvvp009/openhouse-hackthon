// Free price feed APIs
export interface TokenPrice {
  symbol: string
  price: number
  change24h: number
  timestamp: number
}

export interface TokenBalance {
  symbol: string
  balance: string
  balanceFormatted: string
  price: number
  valueUSD: number
}

// CoinGecko Free API (no key required)
export class CoinGeckoAPI {
  private baseUrl = 'https://api.coingecko.com/api/v3'
  
  async getTokenPrices(symbols: string[]): Promise<TokenPrice[]> {
    try {
      const ids = symbols.map(s => this.getCoinGeckoId(s)).filter(Boolean)
      const response = await fetch(
        `${this.baseUrl}/simple/price?ids=${ids.join(',')}&vs_currencies=usd&include_24hr_change=true`
      )
      
      if (!response.ok) throw new Error('Failed to fetch prices')
      
      const data = await response.json()
      
      return symbols.map(symbol => {
        const id = this.getCoinGeckoId(symbol)
        const priceData = data[id]
        
        return {
          symbol,
          price: priceData?.usd || 0,
          change24h: priceData?.usd_24h_change || 0,
          timestamp: Date.now()
        }
      })
    } catch (error) {
      console.error('Error fetching prices from CoinGecko:', error)
      return symbols.map(symbol => ({
        symbol,
        price: this.getFallbackPrice(symbol),
        change24h: 0,
        timestamp: Date.now()
      }))
    }
  }
  
  private getCoinGeckoId(symbol: string): string {
    const mapping: Record<string, string> = {
      'ETH': 'ethereum',
      'BTC': 'bitcoin',
      'USDC': 'usd-coin',
      'USDT': 'tether',
      'ARB': 'arbitrum'
    }
    return mapping[symbol.toUpperCase()] || symbol.toLowerCase()
  }
  
  private getFallbackPrice(symbol: string): number {
    const fallbackPrices: Record<string, number> = {
      'ETH': 4500,
      'BTC': 45000,
      'USDC': 1,
      'USDT': 1,
      'ARB': 1.2
    }
    return fallbackPrices[symbol.toUpperCase()] || 0
  }
}

// Moralis Free API (requires free API key)
export class MoralisAPI {
  private baseUrl = 'https://moralis.io/api'
  private apiKey: string
  
  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.NEXT_PUBLIC_MORALIS_API_KEY || ''
  }
  
  async getTokenBalances(address: string, chain: string = 'arbitrum'): Promise<TokenBalance[]> {
    if (!this.apiKey) {
      console.warn('Moralis API key not provided, using fallback data')
      return this.getFallbackBalances()
    }
    
    try {
      const response = await fetch(
        `${this.baseUrl}/v2/${address}/erc20?chain=${chain}`,
        {
          headers: {
            'X-API-Key': this.apiKey
          }
        }
      )
      
      if (!response.ok) throw new Error('Failed to fetch token balances')
      
      const data = await response.json()
      
      return data.result.map((token: { symbol: string; balance: string; decimals: number; usd_price?: string; usd_value?: string }) => ({
        symbol: token.symbol,
        balance: token.balance,
        balanceFormatted: (parseFloat(token.balance) / Math.pow(10, token.decimals)).toFixed(6),
        price: parseFloat(token.usd_price || '0'),
        valueUSD: parseFloat(token.usd_value || '0')
      }))
    } catch (error) {
      console.error('Error fetching balances from Moralis:', error)
      return this.getFallbackBalances()
    }
  }
  
  private getFallbackBalances(): TokenBalance[] {
    return [
      {
        symbol: 'ETH',
        balance: '1000000000000000000', // 1 ETH in wei
        balanceFormatted: '1.000000',
        price: 4500,
        valueUSD: 4500
      }
    ]
  }
}

// CoinCap Free API (no key required)
export class CoinCapAPI {
  private baseUrl = 'https://api.coincap.io/v2'
  
  async getTokenPrice(symbol: string): Promise<number> {
    try {
      const response = await fetch(`${this.baseUrl}/assets/${symbol.toLowerCase()}`)
      
      if (!response.ok) throw new Error('Failed to fetch price')
      
      const data = await response.json()
      return parseFloat(data.data.priceUsd)
    } catch (error) {
      console.error('Error fetching price from CoinCap:', error)
      return this.getFallbackPrice(symbol)
    }
  }
  
  private getFallbackPrice(symbol: string): number {
    const fallbackPrices: Record<string, number> = {
      'ETH': 4500,
      'BTC': 45000,
      'USDC': 1,
      'USDT': 1,
      'ARB': 1.2
    }
    return fallbackPrices[symbol.toUpperCase()] || 0
  }
}

// Main price service that combines multiple APIs
export class PriceService {
  private coinGecko = new CoinGeckoAPI()
  private moralis = new MoralisAPI()
  private coinCap = new CoinCapAPI()
  
  async getTokenPrices(symbols: string[]): Promise<TokenPrice[]> {
    // Try CoinGecko first (most reliable free API)
    const prices = await this.coinGecko.getTokenPrices(symbols)
    
    // If any prices are missing, try CoinCap as backup
    const missingSymbols = prices.filter(p => p.price === 0).map(p => p.symbol)
    if (missingSymbols.length > 0) {
      for (const symbol of missingSymbols) {
        const price = await this.coinCap.getTokenPrice(symbol)
        const index = prices.findIndex(p => p.symbol === symbol)
        if (index !== -1) {
          prices[index].price = price
        }
      }
    }
    
    return prices
  }
  
  async getTokenBalances(address: string, chain: string = 'arbitrum'): Promise<TokenBalance[]> {
    return this.moralis.getTokenBalances(address, chain)
  }
  
  async getETHPrice(): Promise<number> {
    const prices = await this.getTokenPrices(['ETH'])
    return prices[0]?.price || 3500
  }
  
  async getBTCPrice(): Promise<number> {
    const prices = await this.getTokenPrices(['BTC'])
    return prices[0]?.price || 45000
  }
}

// Export singleton instance
export const priceService = new PriceService()

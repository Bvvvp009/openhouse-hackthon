// Enhanced storage management for trades and chats
export interface StoredTrade {
  id: string
  provider: 'gmx' | 'gains'
  amount: string
  leverage: number
  direction: 'long' | 'short'
  status: 'open' | 'closed' | 'pending'
  transactionHash?: string
  orderId?: string
  tradeId?: string
  openPrice: number
  closePrice?: number
  pnl?: number
  createdAt: Date
  closedAt?: Date
  network: 'arbitrum' | 'arbitrumSepolia'
  routingInfo?: {
    selectedProvider: string
    routingReason: string
    estimatedCost: number
    estimatedSlippage: number
  }
}

export interface StoredChat {
  id: string
  title: string
  messages: Array<{
    id: string
    type: 'user' | 'agent'
    content: string
    timestamp: Date
    relatedTradeId?: string
  }>
  createdAt: Date
  updatedAt: Date
}

export interface StorageStats {
  totalTrades: number
  openTrades: number
  closedTrades: number
  totalPnL: number
  winRate: number
  averageTradeSize: number
  topProvider: 'gmx' | 'gains'
}

/**
 * Enhanced storage manager with proper serialization and error handling
 */
export class StorageManager {
  private readonly TRADES_KEY = 'hedgeagent_trades'
  private readonly CHATS_KEY = 'hedgeagent_chats'
  private readonly STATS_KEY = 'hedgeagent_stats'

  /**
   * Save a trade to localStorage
   */
  saveTrade(trade: StoredTrade): boolean {
    try {
      const trades = this.getTrades()
      const existingIndex = trades.findIndex(t => t.id === trade.id)
      
      if (existingIndex >= 0) {
        trades[existingIndex] = trade
      } else {
        trades.push(trade)
      }
      
      localStorage.setItem(this.TRADES_KEY, JSON.stringify(trades))
      this.updateStats()
      return true
    } catch (error) {
      console.error('Failed to save trade:', error)
      return false
    }
  }

  /**
   * Get all trades from localStorage
   */
  getTrades(): StoredTrade[] {
    try {
      const stored = localStorage.getItem(this.TRADES_KEY)
      if (!stored) return []
      
      const trades = JSON.parse(stored)
      // Convert date strings back to Date objects
      return trades.map((trade: any) => ({
        ...trade,
        createdAt: new Date(trade.createdAt),
        closedAt: trade.closedAt ? new Date(trade.closedAt) : undefined
      }))
    } catch (error) {
      console.error('Failed to load trades:', error)
      return []
    }
  }

  /**
   * Get trade by ID
   */
  getTradeById(id: string): StoredTrade | null {
    const trades = this.getTrades()
    return trades.find(trade => trade.id === id) || null
  }

  /**
   * Get open trades
   */
  getOpenTrades(): StoredTrade[] {
    const trades = this.getTrades()
    return trades.filter(trade => trade.status === 'open')
  }

  /**
   * Close a trade
   */
  closeTrade(id: string, closePrice: number, pnl: number): boolean {
    try {
      const trades = this.getTrades()
      const tradeIndex = trades.findIndex(t => t.id === id)
      
      if (tradeIndex >= 0) {
        trades[tradeIndex] = {
          ...trades[tradeIndex],
          status: 'closed',
          closePrice,
          pnl,
          closedAt: new Date()
        }
        
        localStorage.setItem(this.TRADES_KEY, JSON.stringify(trades))
        this.updateStats()
        return true
      }
      
      return false
    } catch (error) {
      console.error('Failed to close trade:', error)
      return false
    }
  }

  /**
   * Save a chat session
   */
  saveChat(chat: StoredChat): boolean {
    try {
      const chats = this.getChats()
      const existingIndex = chats.findIndex(c => c.id === chat.id)
      
      if (existingIndex >= 0) {
        chats[existingIndex] = chat
      } else {
        chats.push(chat)
      }
      
      localStorage.setItem(this.CHATS_KEY, JSON.stringify(chats))
      return true
    } catch (error) {
      console.error('Failed to save chat:', error)
      return false
    }
  }

  /**
   * Get all chats from localStorage
   */
  getChats(): StoredChat[] {
    try {
      const stored = localStorage.getItem(this.CHATS_KEY)
      if (!stored) return []
      
      const chats = JSON.parse(stored)
      // Convert date strings back to Date objects
      return chats.map((chat: any) => ({
        ...chat,
        createdAt: new Date(chat.createdAt),
        updatedAt: new Date(chat.updatedAt),
        messages: chat.messages.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp)
        }))
      }))
    } catch (error) {
      console.error('Failed to load chats:', error)
      return []
    }
  }

  /**
   * Get chat by ID
   */
  getChatById(id: string): StoredChat | null {
    const chats = this.getChats()
    return chats.find(chat => chat.id === id) || null
  }

  /**
   * Delete a chat
   */
  deleteChat(id: string): boolean {
    try {
      const chats = this.getChats()
      const filteredChats = chats.filter(chat => chat.id !== id)
      localStorage.setItem(this.CHATS_KEY, JSON.stringify(filteredChats))
      return true
    } catch (error) {
      console.error('Failed to delete chat:', error)
      return false
    }
  }

  /**
   * Update storage statistics
   */
  private updateStats(): void {
    try {
      const trades = this.getTrades()
      const stats = this.calculateStats(trades)
      localStorage.setItem(this.STATS_KEY, JSON.stringify(stats))
    } catch (error) {
      console.error('Failed to update stats:', error)
    }
  }

  /**
   * Calculate storage statistics
   */
  private calculateStats(trades: StoredTrade[]): StorageStats {
    const totalTrades = trades.length
    const openTrades = trades.filter(t => t.status === 'open').length
    const closedTrades = trades.filter(t => t.status === 'closed').length
    
    const closedTradesWithPnL = trades.filter(t => t.status === 'closed' && t.pnl !== undefined)
    const totalPnL = closedTradesWithPnL.reduce((sum, t) => sum + (t.pnl || 0), 0)
    
    const winningTrades = closedTradesWithPnL.filter(t => (t.pnl || 0) > 0).length
    const winRate = closedTradesWithPnL.length > 0 ? (winningTrades / closedTradesWithPnL.length) * 100 : 0
    
    const totalTradeValue = trades.reduce((sum, t) => {
      const amount = parseFloat(t.amount.replace('$', ''))
      return sum + amount
    }, 0)
    const averageTradeSize = totalTrades > 0 ? totalTradeValue / totalTrades : 0
    
    // Count provider usage
    const gmxTrades = trades.filter(t => t.provider === 'gmx').length
    const gainsTrades = trades.filter(t => t.provider === 'gains').length
    const topProvider = gmxTrades >= gainsTrades ? 'gmx' : 'gains'
    
    return {
      totalTrades,
      openTrades,
      closedTrades,
      totalPnL,
      winRate,
      averageTradeSize,
      topProvider
    }
  }

  /**
   * Get storage statistics
   */
  getStats(): StorageStats {
    try {
      const stored = localStorage.getItem(this.STATS_KEY)
      if (!stored) {
        // Calculate initial stats
        const trades = this.getTrades()
        return this.calculateStats(trades)
      }
      
      return JSON.parse(stored)
    } catch (error) {
      console.error('Failed to load stats:', error)
      return {
        totalTrades: 0,
        openTrades: 0,
        closedTrades: 0,
        totalPnL: 0,
        winRate: 0,
        averageTradeSize: 0,
        topProvider: 'gmx'
      }
    }
  }

  /**
   * Clear all data (for testing/reset)
   */
  clearAllData(): boolean {
    try {
      localStorage.removeItem(this.TRADES_KEY)
      localStorage.removeItem(this.CHATS_KEY)
      localStorage.removeItem(this.STATS_KEY)
      return true
    } catch (error) {
      console.error('Failed to clear data:', error)
      return false
    }
  }

  /**
   * Export data for backup
   */
  exportData(): string {
    try {
      const data = {
        trades: this.getTrades(),
        chats: this.getChats(),
        stats: this.getStats(),
        exportedAt: new Date().toISOString()
      }
      return JSON.stringify(data, null, 2)
    } catch (error) {
      console.error('Failed to export data:', error)
      return '{}'
    }
  }

  /**
   * Import data from backup
   */
  importData(jsonData: string): boolean {
    try {
      const data = JSON.parse(jsonData)
      
      if (data.trades) {
        localStorage.setItem(this.TRADES_KEY, JSON.stringify(data.trades))
      }
      
      if (data.chats) {
        localStorage.setItem(this.CHATS_KEY, JSON.stringify(data.chats))
      }
      
      if (data.stats) {
        localStorage.setItem(this.STATS_KEY, JSON.stringify(data.stats))
      }
      
      return true
    } catch (error) {
      console.error('Failed to import data:', error)
      return false
    }
  }
}

// Export singleton instance
export const storageManager = new StorageManager()

// MCP Client for HedgeAgent - Connects to MCP server
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: any;
}

export interface MCPResult {
  content: Array<{
    type: string;
    text: string;
  }>;
  isError?: boolean;
}

class MCPClient {
  private client: Client | null = null;
  private isConnected = false;

  async connect(): Promise<void> {
    if (this.isConnected) return;

    try {
      this.client = new Client(
        {
          name: 'hedgeagent-web',
          version: '1.0.0',
        },
        {
          capabilities: {},
        }
      );

      const transport = new StdioClientTransport({
        command: 'node',
        args: ['mcp-server.js'],
      });

      await this.client.connect(transport);
      
      // Test the connection by listing tools
      try {
        const response = await this.client.request({
          method: 'tools/list',
          params: {},
        });
        console.log('✅ MCP Client connected and verified with', response.tools?.length || 0, 'tools');
      } catch (testError) {
        console.error('❌ MCP connection test failed:', testError);
        throw new Error('MCP server connection test failed');
      }
      
      this.isConnected = true;
    } catch (error) {
      console.error('❌ MCP Client connection failed:', error);
      this.isConnected = false;
      throw error;
    }
  }

  async listTools(): Promise<MCPTool[]> {
    if (!this.client || !this.isConnected) {
      throw new Error('MCP Client not connected');
    }

    const response = await this.client.request({
      method: 'tools/list',
      params: {},
    });

    return response.tools;
  }

  async callTool(name: string, args: any): Promise<MCPResult> {
    if (!this.client || !this.isConnected) {
      throw new Error('MCP Client not connected');
    }

    const response = await this.client.request({
      method: 'tools/call',
      params: {
        name,
        arguments: args,
      },
    });

    return response;
  }

  // Convenience methods for common operations
  async getBalance(address: string, network = 'arbitrum') {
    return this.callTool('get_balance', { address, network });
  }

  async getTokenPrices(tokens = ['ETH']) {
    return this.callTool('get_token_prices', { tokens });
  }

  async calculateHedgePosition(balance: string, ethPrice: number, hedgePercentage = 50, leverage = 2) {
    return this.callTool('calculate_hedge_position', {
      balance,
      eth_price: ethPrice,
      hedge_percentage: hedgePercentage,
      leverage,
    });
  }

  async executeHedge(amount: string, leverage: number, direction = 'short', network = 'arbitrumSepolia') {
    return this.callTool('execute_hedge', {
      amount,
      leverage,
      direction,
      network,
    });
  }

  disconnect(): void {
    if (this.client) {
      this.client.close();
      this.client = null;
      this.isConnected = false;
    }
  }
}

// Singleton instance
let mcpClient: MCPClient | null = null;

export const getMCPClient = (): MCPClient => {
  if (!mcpClient) {
    mcpClient = new MCPClient();
  }
  return mcpClient;
};

export default MCPClient;


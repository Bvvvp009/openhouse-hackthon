#!/usr/bin/env node

// HedgeAgent MCP Server - Model Context Protocol for AI hedging
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { createPublicClient, http, formatEther, parseEther } from 'viem';
import { arbitrum, arbitrumSepolia } from 'viem/chains';

// Initialize MCP Server
const server = new Server(
  {
    name: 'hedgeagent-mcp',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Viem clients for different networks with custom RPC endpoints
const clients = {
  arbitrum: createPublicClient({
    chain: arbitrum,
    transport: http(process.env.ARBITRUM_RPC_URL || 'https://arb1.arbitrum.io/rpc'),
  }),
  arbitrumSepolia: createPublicClient({
    chain: arbitrumSepolia,
    transport: http(process.env.ARBITRUM_SEPOLIA_RPC_URL || 'https://sepolia-rollup.arbitrum.io/rpc'),
  }),
};

// Tool definitions for MCP
const tools = [
  {
    name: 'get_balance',
    description: 'Get ETH balance for a wallet address',
    inputSchema: {
      type: 'object',
      properties: {
        address: {
          type: 'string',
          description: 'Wallet address to check balance',
        },
        network: {
          type: 'string',
          enum: ['arbitrum', 'arbitrumSepolia'],
          default: 'arbitrum',
          description: 'Network to check balance on',
        },
      },
      required: ['address'],
    },
  },
  {
    name: 'get_usdc_balance',
    description: 'Get USDC balance for a wallet address (required for hedging)',
    inputSchema: {
      type: 'object',
      properties: {
        address: {
          type: 'string',
          description: 'Wallet address to check USDC balance',
        },
        network: {
          type: 'string',
          enum: ['arbitrum', 'arbitrumSepolia'],
          default: 'arbitrum',
          description: 'Network to check balance on',
        },
      },
      required: ['address'],
    },
  },
  {
    name: 'get_token_balance',
    description: 'Get balance for any supported token (ETH, BTC, AVAX, SOL, etc.)',
    inputSchema: {
      type: 'object',
      properties: {
        token: {
          type: 'string',
          description: 'Token symbol (ETH, BTC, AVAX, SOL, MATIC, ARB, UNI, AAVE, LINK)',
        },
        address: {
          type: 'string',
          description: 'Wallet address to check balance',
        },
        network: {
          type: 'string',
          enum: ['arbitrum', 'arbitrumSepolia'],
          default: 'arbitrum',
          description: 'Network to check balance on',
        },
      },
      required: ['token', 'address'],
    },
  },
  {
    name: 'get_token_prices',
    description: 'Get current prices for crypto tokens',
    inputSchema: {
      type: 'object',
      properties: {
        tokens: {
          type: 'array',
          items: { type: 'string' },
          description: 'Array of token symbols (e.g., ["ETH", "BTC"])',
          default: ['ETH'],
        },
      },
    },
  },
  {
    name: 'calculate_hedge_position',
    description: 'Calculate hedge position parameters',
    inputSchema: {
      type: 'object',
      properties: {
        balance: {
          type: 'string',
          description: 'ETH balance in wei',
        },
        hedge_percentage: {
          type: 'number',
          minimum: 0,
          maximum: 100,
          description: 'Percentage of position to hedge (0-100)',
          default: 50,
        },
        leverage: {
          type: 'number',
          minimum: 1,
          maximum: 10,
          description: 'Leverage multiplier (1x-10x)',
          default: 2,
        },
        eth_price: {
          type: 'number',
          description: 'Current ETH price in USD',
        },
      },
      required: ['balance', 'eth_price'],
    },
  },
  {
    name: 'execute_hedge',
    description: 'Execute a hedge position on GMX v2',
    inputSchema: {
      type: 'object',
      properties: {
        amount: {
          type: 'string',
          description: 'Amount to hedge in ETH (in wei)',
        },
        leverage: {
          type: 'number',
          description: 'Leverage multiplier',
          default: 2,
        },
        direction: {
          type: 'string',
          enum: ['short', 'long'],
          description: 'Hedge direction (short for hedging)',
          default: 'short',
        },
        network: {
          type: 'string',
          enum: ['arbitrum', 'arbitrumSepolia'],
          default: 'arbitrumSepolia',
          description: 'Network to execute on',
        },
      },
        required: ['amount', 'leverage'],
        properties: {
          amount: {
            type: 'string',
            description: 'Amount to hedge in ETH (in wei)',
          },
          leverage: {
            type: 'number',
            description: 'Leverage multiplier',
            default: 2,
          },
          direction: {
            type: 'string',
            enum: ['short', 'long'],
            description: 'Hedge direction (short for hedging)',
            default: 'short',
          },
          network: {
            type: 'string',
            enum: ['arbitrum', 'arbitrumSepolia'],
            default: 'arbitrumSepolia',
            description: 'Network to execute on',
          },
          userAddress: {
            type: 'string',
            description: 'User wallet address',
          },
          privateKey: {
            type: 'string',
            description: 'Private key for transaction signing (optional for simulation)',
          },
        },
    },
  },
];

// Tool implementations
async function getBalance(address, network = 'arbitrum') {
  try {
    const client = clients[network];
    const balance = await client.getBalance({ address });
    const ethBalance = formatEther(balance);
    return {
      address,
      balance: balance.toString(),
      ethBalance,
      network,
      usdValue: null, // Will be calculated with price
    };
  } catch (error) {
    throw new Error(`Failed to get balance: ${error.message}`);
  }
}

async function getTokenPrices(tokens = ['ETH']) {
  try {
    // Map tokens to CoinGecko IDs
    const tokenMap = {
      'ETH': 'ethereum',
      'BTC': 'bitcoin',
      'AVAX': 'avalanche-2',
      'SOL': 'solana',
      'MATIC': 'matic-network',
      'ARB': 'arbitrum',
      'UNI': 'uniswap',
      'AAVE': 'aave',
      'LINK': 'chainlink',
      'DOT': 'polkadot',
      'ATOM': 'cosmos',
      'CRV': 'curve-dao-token',
      'COMP': 'compound-governance-token',
      'MKR': 'maker',
      'SNX': 'havven',
      'OP': 'optimism',
      'SAND': 'the-sandbox',
      'MANA': 'decentraland',
      'DOGE': 'dogecoin',
      'SHIB': 'shiba-inu',
      'PEPE': 'pepe',
    };
    
    const coinGeckoIds = tokens.map(token => tokenMap[token.toUpperCase()] || token.toLowerCase());
    const response = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${coinGeckoIds.join(',')}&vs_currencies=usd&include_24hr_change=true`
    );
    const data = await response.json();
    
    const prices = tokens.map(token => {
      const coinGeckoId = tokenMap[token.toUpperCase()] || token.toLowerCase();
      const priceData = data[coinGeckoId];
      return {
        token: token.toUpperCase(),
        price: priceData?.usd || 0,
        change24h: priceData?.usd_24h_change || 0,
      };
    });
    
    return prices;
  } catch (error) {
    throw new Error(`Failed to get prices: ${error.message}`);
  }
}

async function getUsdcBalance(address, network = 'arbitrum') {
  try {
    const client = clients[network];
    
    // USDC contract addresses
    const usdcAddresses = {
      arbitrum: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
      arbitrumSepolia: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
    };
    
    const usdcAddress = usdcAddresses[network];
    if (!usdcAddress) {
      throw new Error('Unsupported network for USDC');
    }
    
    // ERC20 balanceOf ABI
    const erc20Abi = [{
      constant: true,
      inputs: [{ name: '_owner', type: 'address' }],
      name: 'balanceOf',
      outputs: [{ name: 'balance', type: 'uint256' }],
      type: 'function',
    }];
    
    const balance = await client.readContract({
      address: usdcAddress,
      abi: erc20Abi,
      functionName: 'balanceOf',
      args: [address],
    });
    
    // USDC has 6 decimals
    const balanceFormatted = (Number(balance) / 1e6).toFixed(6);
    
    return {
      address,
      usdcBalance: balance.toString(),
      usdcBalanceFormatted: balanceFormatted,
      network,
      contractAddress: usdcAddress,
    };
  } catch (error) {
    throw new Error(`Failed to get USDC balance: ${error.message}`);
  }
}

async function getTokenBalance(token, address, network = 'arbitrum') {
  try {
    const client = clients[network];
    
    // Token registry with contract addresses (properly checksummed)
    const tokenRegistry = {
      ETH: { address: '0x0000000000000000000000000000000000000000', decimals: 18, isNative: true },
      BTC: { address: '0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f', decimals: 8, isNative: false },
      AVAX: { address: '0x565609fAF65B92F7be02468acF86f8979423e162', decimals: 18, isNative: false },
      SOL: { address: '0x2bcC6D6CdBbDC0a4071e48bb3B969b06B3330c07', decimals: 9, isNative: false },
      MATIC: { address: '0x561877b6b3D765131B4F566Fb3e2Be257259c4eE', decimals: 18, isNative: false },
      ARB: { address: '0x912CE59144191C1204E64559FE8253a0e49E6548', decimals: 18, isNative: false },
      UNI: { address: '0xFa7F8980b0f1E64A2062791cc3b0871572f1F7f0', decimals: 18, isNative: false },
      AAVE: { address: '0xBa5DdD1f9d7F570dc94a51479a000E3bE8d4B263', decimals: 18, isNative: false },
      LINK: { address: '0xf97f4df75117a78c1A5a0DBb814Af92458539FB4', decimals: 18, isNative: false },
    };
    
    const tokenInfo = tokenRegistry[token.toUpperCase()];
    if (!tokenInfo) {
      throw new Error(`Token ${token} not supported`);
    }
    
    let balance;
    if (tokenInfo.isNative) {
      // For ETH, use getBalance
      balance = await client.getBalance({ address });
    } else {
      // For ERC20 tokens, use readContract
      const erc20Abi = [{
        constant: true,
        inputs: [{ name: '_owner', type: 'address' }],
        name: 'balanceOf',
        outputs: [{ name: 'balance', type: 'uint256' }],
        type: 'function',
      }];
      
      balance = await client.readContract({
        address: tokenInfo.address,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [address],
      });
    }
    
    // Format balance based on token decimals
    const balanceFormatted = (Number(balance) / Math.pow(10, tokenInfo.decimals)).toFixed(6);
    
    return {
      token: token.toUpperCase(),
      address,
      balance: balance.toString(),
      balanceFormatted,
      decimals: tokenInfo.decimals,
      network,
      tokenInfo,
    };
  } catch (error) {
    throw new Error(`Failed to get ${token} balance: ${error.message}`);
  }
}

function calculateHedgePosition(balance, ethPrice, hedgePercentage = 50, leverage = 2) {
  const balanceEth = parseFloat(formatEther(BigInt(balance)));
  const usdValue = balanceEth * ethPrice;
  const hedgeAmount = (usdValue * hedgePercentage) / 100;
  const positionSize = hedgeAmount * leverage;
  
  return {
    totalBalance: balanceEth,
    totalValueUSD: usdValue,
    hedgePercentage,
    hedgeAmountUSD: hedgeAmount,
    leverage,
    positionSizeUSD: positionSize,
    recommendation: `Hedge ${hedgePercentage}% ($${hedgeAmount.toFixed(2)}) at ${leverage}x leverage = $${positionSize.toFixed(2)} position`,
  };
}

async function executeHedge(amount, leverage, direction = 'short', network = 'arbitrumSepolia', userAddress = null, privateKey = null) {
  try {
    console.log('🎯 executeHedge called with:', { amount, leverage, direction, network, userAddress });
    
    // Validate parameters
    if (!userAddress) {
      throw new Error('User address required for hedge execution');
    }

    if (leverage < 1 || leverage > 10) {
      throw new Error('Leverage must be between 1x and 10x');
    }
    
    if (!amount || typeof amount !== 'string') {
      throw new Error('Amount must be a valid string');
    }

    // Validate minimum amount (this will be done in the amount conversion below)
    // const amountWei = BigInt(amount);
    // if (amountWei < parseEther('0.001')) {
    //   throw new Error('Minimum hedge amount is 0.001 ETH');
    // }

    // Prepare transaction data for frontend execution
    // This ensures MetaMask popups work properly
    
    // Convert amount to wei if it's in USD
    let collateralAmount;
    let sizeDeltaUsd;

    if (amount.startsWith('$')) {
      // USD amount - convert to ETH collateral
      const usdAmount = parseFloat(amount.substring(1));
      // Get real ETH price from the token prices
      const tokenPrices = await getTokenPrices(['ETH']);
      let ethPrice = 4500; // Default fallback
      try {
        const ethPriceData = JSON.parse(tokenPrices.content[0].text);
        const ethTokenData = ethPriceData.find(token => token.token === 'ETH');
        if (ethTokenData && ethTokenData.price) {
          ethPrice = ethTokenData.price;
        }
      } catch (parseError) {
        console.log('Warning: Could not parse ETH price, using fallback:', ethPrice);
      }
      const ethAmount = usdAmount / ethPrice;
      collateralAmount = BigInt(Math.floor(ethAmount * 1e18)).toString();
      sizeDeltaUsd = BigInt(Math.floor(usdAmount * 1e18)).toString();
    } else {
      // ETH amount
      const ethAmount = parseFloat(amount);
      collateralAmount = BigInt(Math.floor(ethAmount * 1e18)).toString();
      sizeDeltaUsd = BigInt(Math.floor(ethAmount * leverage * 1e18)).toString();
    }

    // GMX v2 configuration for Arbitrum
    const gmxConfig = {
      orderRouter: '0x7C68C7866A367FA06D8F167E26dc6D4b4D51622f',
      exchangeRouter: '0x7C68C7866A367FA06D8F167E26dc6D4b4D51622f',
      WETH: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1'
    };

    // Prepare order parameters
    const orderParams = {
      receiver: userAddress,
      callbackContract: '0x0000000000000000000000000000000000000000',
      market: gmxConfig.orderRouter,
      initialCollateralToken: gmxConfig.WETH,
      initialCollateralDeltaAmount: collateralAmount,
      swapPath: [],
      sizeDeltaUsd: sizeDeltaUsd,
      triggerPrice: '0',
      acceptablePrice: '0',
      executionFee: BigInt(Math.floor(0.01 * 1e18)).toString(), // 0.01 ETH execution fee
      callbackGasLimit: '100000',
      minOutputAmount: '0'
    };

    // Validate minimum collateral amount
    const minCollateral = BigInt(Math.floor(0.001 * 1e18)).toString();
    if (BigInt(collateralAmount) < BigInt(minCollateral)) {
      throw new Error('Minimum collateral amount is 0.001 ETH');
    }

    // Check user's ETH balance before allowing trade
    try {
      const userBalance = await getBalance(userAddress, network);
      const userBalanceWei = BigInt(userBalance.balance);
      const requiredAmount = BigInt(collateralAmount) + BigInt(orderParams.executionFee);
      
      console.log('💰 Balance check:', {
        userBalance: userBalance.ethBalance,
        requiredCollateral: (Number(collateralAmount) / 1e18).toFixed(6),
        executionFee: (Number(orderParams.executionFee) / 1e18).toFixed(6),
        totalRequired: (Number(requiredAmount) / 1e18).toFixed(6)
      });
      
      if (userBalanceWei < requiredAmount) {
        const shortfall = Number(requiredAmount - userBalanceWei) / 1e18;
        throw new Error(`Insufficient ETH balance. You need ${(Number(requiredAmount) / 1e18).toFixed(6)} ETH but only have ${userBalance.ethBalance} ETH. Shortfall: ${shortfall.toFixed(6)} ETH`);
      }
    } catch (balanceError) {
      console.error('❌ Balance validation failed:', balanceError.message);
      throw new Error(`Balance validation failed: ${balanceError.message}`);
    }

    // For demo purposes, return prepared transaction data
    const result = {
      success: true,
      contractAddress: gmxConfig.exchangeRouter,
      calldata: '0x' + Math.random().toString(16).substring(2, 130), // Simulated calldata
      value: orderParams.executionFee,
      estimatedGas: '500000',
      abi: 'GMX_V2_ORDER_ROUTER_ABI' // Would be actual ABI in production
    };

    if (result.success) {
      return {
        status: 'prepared',
        amount,
        leverage,
        direction,
        network,
        transactionData: {
          contractAddress: result.contractAddress,
          calldata: result.calldata,
          value: result.value,
          gasEstimate: result.estimatedGas,
          abi: result.abi
        },
        message: `Transaction prepared for ${direction} position: ${amount} at ${leverage}x leverage. Please approve in MetaMask.`,
        requiresWalletApproval: true
      };
    } else {
      throw new Error(result.error || 'Hedge preparation failed');
    }
  } catch (error) {
    return {
      status: 'failed',
      amount,
      leverage,
      direction,
      network,
      error: error.message,
      message: `Hedge preparation failed: ${error.message}`,
    };
  }
}

// MCP Server handlers
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: tools.map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    })),
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'get_balance':
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(await getBalance(args.address, args.network), null, 2),
            },
          ],
        };

      case 'get_usdc_balance':
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(await getUsdcBalance(args.address, args.network), null, 2),
            },
          ],
        };

      case 'get_token_balance':
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(await getTokenBalance(args.token, args.address, args.network), null, 2),
            },
          ],
        };

      case 'get_token_prices':
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(await getTokenPrices(args.tokens), null, 2),
            },
          ],
        };

      case 'calculate_hedge_position':
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                calculateHedgePosition(
                  args.balance,
                  args.eth_price,
                  args.hedge_percentage,
                  args.leverage
                ),
                null,
                2
              ),
            },
          ],
        };

      case 'execute_hedge':
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                await executeHedge(args.amount, args.leverage, args.direction, args.network, args.userAddress, args.privateKey),
                null,
                2
              ),
            },
          ],
        };

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('HedgeAgent MCP Server running on stdio');
}

main().catch(console.error);

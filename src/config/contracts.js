// Contract addresses dan network configuration
// Import environment variables

export const CONTRACTS = {
  WETH: import.meta.env.VITE_WETH_ADDRESS || '0xfFf9976782d46CC6b0cFE8d4dAD6D0Bada1da1d7',
  USDC: import.meta.env.VITE_USDC_ADDRESS || '0x6d4540988640e4da289b712481531c34ff6fac27',
  DAI: import.meta.env.VITE_DAI_ADDRESS || '0x68194a729c2450ad26072b3d33adcd3a002c6d60',
  UNISWAP_V3_ROUTER: import.meta.env.VITE_UNISWAP_V3_ROUTER || '0x68b3465833fb72B5A828cCEEfB94B6CeE6F03CcE',
  UNISWAP_V3_QUOTER: import.meta.env.VITE_UNISWAP_V3_QUOTER || '0xED1f8e4f70356f4b518e54de25b814b42EdEFf21',
};

export const NETWORK_CONFIG = {
  chainId: parseInt(import.meta.env.VITE_CHAIN_ID || '11155111'),
  defaultChain: import.meta.env.VITE_DEFAULT_CHAIN || 'sepolia',
  rpcUrls: {
    sepolia: import.meta.env.VITE_SEPOLIA_RPC_URL || 'https://sepolia.infura.io/v3/YOUR_KEY',
    mainnet: import.meta.env.VITE_MAINNET_RPC_URL || 'https://mainnet.infura.io/v3/YOUR_KEY',
  },
};

export const CHAIN_NAMES = {
  11155111: 'Sepolia',
  1: 'Ethereum',
  137: 'Polygon',
  10: 'Optimism',
  42161: 'Arbitrum',
  8453: 'Base',
};

// Helper function untuk format address
export const formatAddress = (address) => {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
};

// Helper function untuk check jika berada di Sepolia
export const isSepolia = (chainId) => chainId === 11155111;

import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { sepolia, mainnet, polygon, optimism, arbitrum, base } from 'wagmi/chains';

export const config = getDefaultConfig({
  appName: 'kucingswap',
  projectId: import.meta.env.VITE_WALLET_CONNECT_PROJECT_ID || 'test-project-id', // Get this from https://cloud.walletconnect.com
  chains: [sepolia, mainnet, polygon, optimism, arbitrum, base],
  ssr: false,
});

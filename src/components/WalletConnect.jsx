import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount, useNetwork } from 'wagmi';

export function WalletConnect() {
  const { address, isConnected } = useAccount();
  const { chain } = useNetwork();

  return (
    <div>
      <ConnectButton 
        chainStatus="icon"
        accountStatus="avatar"
        showBalance={{
          smallScreen: false,
          largeScreen: true,
        }}
      />
      
      {isConnected && (
        <div className="mt-4 p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/50">
          <p className="text-sm text-slate-700 dark:text-blue-300">
            Connected: {address?.slice(0, 6)}...{address?.slice(-4)}
          </p>
          {chain && (
            <p className="text-sm text-slate-600 dark:text-blue-400">
              Network: {chain.name}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

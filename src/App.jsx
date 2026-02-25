import React, { useState, useEffect } from 'react';
import { ArrowDown, Settings, Wallet, ChevronDown, Info, Plus, X, ArrowLeft, Droplets, Sun, Moon } from 'lucide-react';
import { useAccount, useChainId, usePublicClient, useWalletClient } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { CONTRACTS, NETWORK_CONFIG, CHAIN_NAMES, formatAddress, isSepolia } from './config/contracts.js';

// ==========================================
// ENVIRONMENT VARIABLES (Sepolia Testnet)
// ==========================================
const ENV = {
  ROUTER_ADDRESS: CONTRACTS.UNISWAP_V3_ROUTER,
  QUOTER_ADDRESS: CONTRACTS.UNISWAP_V3_QUOTER,
  WETH_ADDRESS: CONTRACTS.WETH,
  USDC_ADDRESS: CONTRACTS.USDC,
  DAI_ADDRESS: CONTRACTS.DAI,
  CHAIN_ID: NETWORK_CONFIG.chainId
};

// ==========================================
// ABIs
// ==========================================
const ERC20_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)"
];

const ROUTER_ABI = [
  "function getAmountsOut(uint amountIn, address[] memory path) public view returns (uint[] memory amounts)",
  "function swapExactTokensForTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)",
  "function addLiquidity(address tokenA, address tokenB, uint amountADesired, uint amountBDesired, uint amountAMin, uint amountBMin, address to, uint deadline) external returns (uint amountA, uint amountB, uint liquidity)"
];

// ==========================================
// TOKENS DATA
// ==========================================
const TOKENS = [
  { symbol: 'WETH', name: 'Wrapped Ethereum', address: '0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14', decimals: 18 },
  { symbol: 'USDC', name: 'USD Coin', address: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238', decimals: 6 },
  { symbol: 'KUCING', name: 'Kucing Token', address: '0xYourKucingTokenAddressHere', decimals: 18 }
];

export default function App() {
  // Wagmi hooks for wallet connection
  const { address: walletAddress, isConnected: walletConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();

  // Theme State
  const [isDark, setIsDark] = useState(true);

  // Web3 States - now managed by wagmi
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  
  // Swap States
  const [tokenIn, setTokenIn] = useState(TOKENS[0]);
  const [tokenOut, setTokenOut] = useState(TOKENS[2]);
  const [amountIn, setAmountIn] = useState('');
  const [amountOut, setAmountOut] = useState('');
  
  const [balanceIn, setBalanceIn] = useState('0.0');
  const [balanceOut, setBalanceOut] = useState('0.0');
  
  const [isSwapping, setIsSwapping] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [needsApproval, setNeedsApproval] = useState(false);

  // General Settings
  const [activeTab, setActiveTab] = useState('swap'); 
  const [showSettings, setShowSettings] = useState(false);
  const [slippage, setSlippage] = useState('0.5');
  const [customSlippage, setCustomSlippage] = useState('');
  
  // Pool States
  const [poolView, setPoolView] = useState('list'); 
  const [lpTokenA, setLpTokenA] = useState(TOKENS[0]);
  const [lpTokenB, setLpTokenB] = useState(TOKENS[2]);
  const [lpAmountA, setLpAmountA] = useState('');
  const [lpAmountB, setLpAmountB] = useState('');
  const [isAddingLP, setIsAddingLP] = useState(false);
  const [needsApprovalA, setNeedsApprovalA] = useState(false);
  const [needsApprovalB, setNeedsApprovalB] = useState(false);

  // ==========================================
  // WEB3 & CONTRACT LOGIC
  // ==========================================
  // Provider and signer setup effect
  useEffect(() => {
    if (!window.ethers) {
      const script = document.createElement('script');
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/ethers/5.7.2/ethers.umd.min.js";
      script.async = true;
      document.head.appendChild(script);
    }

    if (walletConnected && window.ethereum) {
      const ethers = window.ethers;
      if (ethers) {
        const web3Provider = new ethers.providers.Web3Provider(window.ethereum);
        const web3Signer = web3Provider.getSigner();
        setProvider(web3Provider);
        setSigner(web3Signer);
      }
    }
  }, [walletConnected, walletAddress]);

  const fetchBalances = async () => {
    const ethers = window.ethers;
    if (!signer || !walletAddress || !ethers) return;
    try {
      const contractIn = new ethers.Contract(tokenIn.address, ERC20_ABI, signer);
      const contractOut = new ethers.Contract(tokenOut.address, ERC20_ABI, signer);
      const balIn = await contractIn.balanceOf(walletAddress);
      const balOut = await contractOut.balanceOf(walletAddress);
      setBalanceIn(ethers.utils.formatUnits(balIn, tokenIn.decimals));
      setBalanceOut(ethers.utils.formatUnits(balOut, tokenOut.decimals));
    } catch (error) { console.error("Error fetching balances", error); }
  };

  const checkAllowance = async (token, amount, setNeedsApproveFunc) => {
    const ethers = window.ethers;
    if (!signer || !walletAddress || !amount || amount <= 0 || !ethers) return;
    try {
      const contract = new ethers.Contract(token.address, ERC20_ABI, signer);
      const allowance = await contract.allowance(walletAddress, ENV.ROUTER_ADDRESS);
      const amountParsed = ethers.utils.parseUnits(amount.toString(), token.decimals);
      setNeedsApproveFunc(allowance.lt(amountParsed));
    } catch (error) { console.error("Error checking allowance", error); }
  };

  const handleApprove = async (token, amount, setIsApproveLoading, setNeedsApproveFunc) => {
    const ethers = window.ethers;
    if (!signer || !ethers) return;
    try {
      setIsApproveLoading(true);
      const contract = new ethers.Contract(token.address, ERC20_ABI, signer);
      const amountParsed = ethers.utils.parseUnits(amount.toString(), token.decimals);
      const tx = await contract.approve(ENV.ROUTER_ADDRESS, amountParsed);
      await tx.wait(); 
      setNeedsApproveFunc(false);
    } catch (error) {
      console.error("Approval failed", error);
      alert("Approval failed or rejected.");
    } finally { setIsApproveLoading(false); }
  };

  const getQuoteFromRouter = async (amount) => {
    const ethers = window.ethers;
    if (!provider || !amount || isNaN(amount) || !ethers) return '';
    try {
      const router = new ethers.Contract(ENV.ROUTER_ADDRESS, ROUTER_ABI, provider);
      const amountParsed = ethers.utils.parseUnits(amount.toString(), tokenIn.decimals);
      const amountsOut = await router.getAmountsOut(amountParsed, [tokenIn.address, tokenOut.address]);
      return ethers.utils.formatUnits(amountsOut[1], tokenOut.decimals);
    } catch (error) { return ''; }
  };

  const executeSwap = async () => {
    const ethers = window.ethers;
    if (!signer || !ethers) return;
    try {
      setIsSwapping(true);
      const router = new ethers.Contract(ENV.ROUTER_ADDRESS, ROUTER_ABI, signer);
      const amountInParsed = ethers.utils.parseUnits(amountIn.toString(), tokenIn.decimals);
      const currentSlippage = slippage === 'custom' ? (customSlippage || 0) : (slippage === 'Auto' ? 0.5 : parseFloat(slippage));
      const amountOutParsed = ethers.utils.parseUnits(amountOut.toString(), tokenOut.decimals);
      const amountOutMin = amountOutParsed.mul(Math.floor((100 - currentSlippage) * 100)).div(10000);

      const tx = await router.swapExactTokensForTokens(
        amountInParsed, amountOutMin, [tokenIn.address, tokenOut.address], walletAddress, Math.floor(Date.now() / 1000) + 60 * 20
      );
      await tx.wait();
      alert(`Swap successful! Hash: ${tx.hash}`);
      setAmountIn(''); setAmountOut(''); fetchBalances();
    } catch (error) {
      console.error("Swap failed", error); alert("Swap failed.");
    } finally { setIsSwapping(false); }
  };

  const handleAddLiquidity = async () => {
    const ethers = window.ethers;
    if (!signer || !ethers) return;
    try {
      setIsAddingLP(true);
      const router = new ethers.Contract(ENV.ROUTER_ADDRESS, ROUTER_ABI, signer);
      const amountAParsed = ethers.utils.parseUnits(lpAmountA.toString(), lpTokenA.decimals);
      const amountBParsed = ethers.utils.parseUnits(lpAmountB.toString(), lpTokenB.decimals);

      const tx = await router.addLiquidity(
        lpTokenA.address, lpTokenB.address, amountAParsed, amountBParsed, 0, 0, walletAddress, Math.floor(Date.now() / 1000) + 60 * 20
      );
      await tx.wait();
      alert(`Liquidity added successfully! Hash: ${tx.hash}`);
      setLpAmountA(''); setLpAmountB(''); setPoolView('list');
    } catch (error) {
      console.error("Add liquidity failed", error); alert("Add liquidity failed.");
    } finally { setIsAddingLP(false); }
  };

  // ==========================================
  // EFFECTS & UI HANDLERS
  // ==========================================
  useEffect(() => { if (walletConnected) fetchBalances(); }, [walletConnected, tokenIn, tokenOut, signer]);
  useEffect(() => { if (amountIn > 0) checkAllowance(tokenIn, amountIn, setNeedsApproval); }, [amountIn, tokenIn, walletConnected]);
  useEffect(() => {
    if (lpAmountA > 0) checkAllowance(lpTokenA, lpAmountA, setNeedsApprovalA);
    if (lpAmountB > 0) checkAllowance(lpTokenB, lpAmountB, setNeedsApprovalB);
  }, [lpAmountA, lpAmountB, lpTokenA, lpTokenB]);

  const handleAmountInChange = async (e) => {
    const val = e.target.value;
    setAmountIn(val);
    if (val > 0) { const quote = await getQuoteFromRouter(val); setAmountOut(quote); } 
    else { setAmountOut(''); }
  };

  const handleSwitchTokens = () => {
    setTokenIn(tokenOut); setTokenOut(tokenIn);
    setAmountIn(''); setAmountOut('');
  };

  const switchTab = (tab) => { setActiveTab(tab); if (tab === 'pool') setPoolView('list'); };
  const formatAddress = (address) => address ? `${address.substring(0, 6)}...${address.substring(address.length - 4)}` : '';

  // ==========================================
  // RENDER WITH DYNAMIC THEME CLASSES
  // ==========================================
  return (
    <div className={`min-h-screen font-sans relative overflow-hidden transition-colors duration-300 ${isDark ? 'bg-[#0B1426] text-slate-50 selection:bg-blue-500/30' : 'bg-[#FAFAFA] text-slate-800 selection:bg-pink-500/30'}`}>
      
      {/* Ambient Background Glow */}
      <div className={`absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none transition-colors duration-700 ${isDark ? 'bg-blue-600/10' : 'bg-pink-400/20'}`}></div>
      <div className={`absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none transition-colors duration-700 ${isDark ? 'bg-indigo-600/10' : 'bg-emerald-400/20'}`}></div>

      {/* Navigation */}
      <nav className={`flex items-center justify-between px-6 py-4 border-b backdrop-blur-md sticky top-0 z-50 transition-colors ${isDark ? 'border-blue-900/40 bg-[#0B1426]/80' : 'border-pink-200 bg-white/80'}`}>
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${isDark ? 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-[0_0_15px_rgba(59,130,246,0.3)]' : 'bg-gradient-to-br from-pink-500 to-emerald-500 shadow-[0_0_15px_rgba(236,72,153,0.3)]'}`}>
            <span className="font-bold text-white text-lg">k</span>
          </div>
          <span className={`text-xl font-bold tracking-tight bg-clip-text text-transparent transition-all ${isDark ? 'bg-gradient-to-r from-blue-100 to-blue-400' : 'bg-gradient-to-r from-pink-600 to-emerald-600'}`}>
            kucingSWAP
          </span>
        </div>
        
        <div className="flex items-center gap-3">
          {/* Network Indicator */}
          <div className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full border shadow-inner transition-colors ${isDark ? 'bg-[#121D36]/80 border-blue-800/50' : 'bg-white border-pink-200'}`}>
            <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"></div>
            <span className={`text-sm font-medium ${isDark ? 'text-blue-200' : 'text-slate-600'}`}>Sepolia</span>
          </div>

          {/* Theme Toggle Button */}
          <button 
            onClick={() => setIsDark(!isDark)}
            className={`p-2.5 rounded-full transition-all duration-300 border ${isDark ? 'bg-[#121D36]/80 text-blue-300 hover:bg-[#121D36] border-blue-800/50 shadow-[0_0_10px_rgba(59,130,246,0.1)]' : 'bg-white text-pink-500 hover:bg-pink-50 border-pink-200 shadow-sm'}`}
            title="Toggle Theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Rainbow Kit Wallet Connect Button */}
          <div className={`rounded-full transition-all duration-300 ${isDark ? '' : ''}`}>
            <ConnectButton 
              chainStatus="icon"
              accountStatus="avatar"
              showBalance={{
                smallScreen: false,
                largeScreen: true,
              }}
            />
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 mt-12 sm:mt-24 relative z-10">
        
        {/* Main Card Container */}
        <div className={`w-full max-w-[480px] border rounded-3xl p-4 backdrop-blur-xl relative overflow-hidden transition-colors ${isDark ? 'bg-[#121D36]/80 border-blue-800/40 shadow-[0_0_40px_rgba(37,99,235,0.1)]' : 'bg-white/90 border-pink-100 shadow-[0_0_40px_rgba(236,72,153,0.15)]'}`}>
          
          {/* Settings Overlay Modal */}
          {showSettings && (
            <div className={`absolute inset-0 backdrop-blur-2xl z-50 p-6 border flex flex-col transition-all ${isDark ? 'bg-[#121D36]/95 border-blue-500/20' : 'bg-white/95 border-pink-200'}`}>
              <div className="flex justify-between items-center mb-6">
                <h3 className={`font-semibold text-lg ${isDark ? 'text-blue-50' : 'text-slate-800'}`}>Transaction Settings</h3>
                <button onClick={() => setShowSettings(false)} className={`p-1.5 rounded-full transition-colors ${isDark ? 'text-blue-400/70 hover:text-blue-200 bg-blue-900/30 hover:bg-blue-800/50' : 'text-slate-400 hover:text-pink-600 bg-slate-100 hover:bg-pink-100'}`}>
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mb-4">
                <label className={`text-sm mb-3 block ${isDark ? 'text-blue-300/70' : 'text-slate-500'}`}>Slippage Tolerance</label>
                <div className="flex gap-2">
                  {['Auto', '0.1', '0.5', '1.0'].map(val => (
                    <button 
                      key={val}
                      onClick={() => { setSlippage(val); setCustomSlippage(''); }}
                      className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                        slippage === val 
                          ? (isDark ? 'bg-blue-600 text-white shadow-[0_0_10px_rgba(37,99,235,0.3)]' : 'bg-pink-500 text-white shadow-[0_0_10px_rgba(236,72,153,0.3)]')
                          : (isDark ? 'bg-[#0B1426] text-blue-400 border border-blue-800/50 hover:border-blue-500/50' : 'bg-slate-50 text-slate-600 border border-slate-200 hover:border-pink-300 hover:text-pink-600')
                      }`}
                    >
                      {val === 'Auto' ? 'Auto' : `${val}%`}
                    </button>
                  ))}
                  <div className={`flex-1 flex items-center border rounded-xl px-3 transition-colors ${
                    isDark 
                      ? (slippage === 'custom' ? 'bg-[#0B1426] border-blue-500 shadow-[0_0_10px_rgba(37,99,235,0.3)]' : 'bg-[#0B1426] border-blue-800/50 focus-within:border-blue-500/50')
                      : (slippage === 'custom' ? 'bg-slate-50 border-pink-500 shadow-[0_0_10px_rgba(236,72,153,0.2)]' : 'bg-slate-50 border-slate-200 focus-within:border-pink-400')
                  }`}>
                    <input 
                      type="number" 
                      placeholder="Custom" 
                      value={customSlippage}
                      onChange={(e) => { setCustomSlippage(e.target.value); setSlippage('custom'); }}
                      className={`w-full bg-transparent text-sm outline-none text-right ${isDark ? 'text-blue-50' : 'text-slate-800'}`}
                    />
                    <span className={`ml-1 ${isDark ? 'text-blue-500' : 'text-pink-500'}`}>%</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Header / Tabs */}
          <div className="flex items-center justify-between mb-4 px-2">
            <div className="flex gap-4">
              <button 
                onClick={() => switchTab('swap')}
                className={`text-lg font-semibold transition-all ${activeTab === 'swap' ? (isDark ? 'text-blue-50 drop-shadow-[0_0_8px_rgba(96,165,250,0.6)]' : 'text-pink-600 drop-shadow-[0_0_8px_rgba(236,72,153,0.3)]') : (isDark ? 'text-blue-300/50 hover:text-blue-200/80' : 'text-slate-400 hover:text-pink-500')}`}
              >
                Swap
              </button>
              <button 
                onClick={() => switchTab('pool')}
                className={`text-lg font-semibold transition-all ${activeTab === 'pool' ? (isDark ? 'text-blue-50 drop-shadow-[0_0_8px_rgba(96,165,250,0.6)]' : 'text-pink-600 drop-shadow-[0_0_8px_rgba(236,72,153,0.3)]') : (isDark ? 'text-blue-300/50 hover:text-blue-200/80' : 'text-slate-400 hover:text-pink-500')}`}
              >
                Pool
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-medium px-2 py-1 rounded-lg border ${isDark ? 'text-blue-400/60 bg-blue-900/20 border-blue-800/30' : 'text-pink-600/70 bg-pink-50 border-pink-200'}`}>
                Slip: {slippage === 'custom' ? (customSlippage || '0') : (slippage === 'Auto' ? 'Auto' : slippage)}%
              </span>
              <button 
                onClick={() => setShowSettings(true)}
                className={`p-2 rounded-full transition-colors ${isDark ? 'text-blue-400/70 hover:text-blue-200 hover:bg-blue-900/30' : 'text-slate-400 hover:text-pink-600 hover:bg-pink-50'}`}
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </div>

          {activeTab === 'swap' ? (
            // =========================
            // SWAP VIEW
            // =========================
            <>
              {/* Input Token Section */}
              <div className={`rounded-2xl p-4 border transition-colors shadow-inner ${isDark ? 'bg-[#0B1426] border-blue-900/40 hover:border-blue-700/50' : 'bg-slate-50 border-pink-100 hover:border-pink-300'}`}>
                <div className="flex justify-between mb-2">
                  <span className={`text-sm ${isDark ? 'text-blue-300/70' : 'text-slate-500'}`}>You pay</span>
                  {walletConnected && (
                    <span className={`text-sm ${isDark ? 'text-blue-300/70' : 'text-slate-500'}`}>
                      Balance: <span className={`${isDark ? 'text-blue-200' : 'text-slate-700 font-medium'}`}>{parseFloat(balanceIn).toFixed(4)}</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-4">
                  <input
                    type="number"
                    placeholder="0.0"
                    value={amountIn}
                    onChange={handleAmountInChange}
                    className={`w-full bg-transparent text-3xl font-medium outline-none focus:ring-0 appearance-none ${isDark ? 'text-blue-50 placeholder-blue-900/60' : 'text-slate-800 placeholder-slate-300'}`}
                  />
                  <button className={`flex items-center gap-2 px-3 py-1.5 rounded-full font-medium transition-colors border ${isDark ? 'bg-[#1A2642] hover:bg-[#233256] border-blue-800/40 text-blue-100 shadow-[0_0_10px_rgba(0,0,0,0.2)]' : 'bg-white hover:bg-pink-50 border-pink-200 text-slate-700 shadow-sm'}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs border ${isDark ? 'bg-blue-900/60 text-blue-200 border-blue-700/50' : 'bg-emerald-50 text-emerald-600 border-emerald-200'}`}>
                      {tokenIn.symbol.charAt(0)}
                    </span>
                    {tokenIn.symbol}
                    <ChevronDown className={`w-4 h-4 ${isDark ? 'text-blue-400/70' : 'text-slate-400'}`} />
                  </button>
                </div>
              </div>

              {/* Swap Direction Button */}
              <div className="relative h-2 flex items-center justify-center my-1 z-10">
                <button 
                  onClick={handleSwitchTokens}
                  className={`absolute border-4 p-1.5 rounded-xl transition-all ${isDark ? 'bg-[#0B1426] border-[#121D36] text-blue-400 hover:bg-blue-900/40 hover:border-blue-800/50 hover:text-blue-200 shadow-[0_0_15px_rgba(37,99,235,0.2)]' : 'bg-white border-[#FAFAFA] text-pink-500 hover:bg-pink-50 hover:border-pink-50 hover:text-pink-600 shadow-sm'}`}
                >
                  <ArrowDown className="w-5 h-5" />
                </button>
              </div>

              {/* Output Token Section */}
              <div className={`rounded-2xl p-4 border transition-colors shadow-inner ${isDark ? 'bg-[#0B1426] border-blue-900/40 hover:border-blue-700/50' : 'bg-slate-50 border-pink-100 hover:border-pink-300'}`}>
                <div className="flex justify-between mb-2">
                  <span className={`text-sm ${isDark ? 'text-blue-300/70' : 'text-slate-500'}`}>You receive</span>
                  {walletConnected && (
                    <span className={`text-sm ${isDark ? 'text-blue-300/70' : 'text-slate-500'}`}>
                      Balance: <span className={`${isDark ? 'text-blue-200' : 'text-slate-700 font-medium'}`}>{parseFloat(balanceOut).toFixed(4)}</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-4">
                  <input
                    type="number"
                    placeholder="0.0"
                    value={amountOut}
                    readOnly
                    className={`w-full bg-transparent text-3xl font-medium outline-none focus:ring-0 appearance-none ${isDark ? 'text-blue-50 placeholder-blue-900/60' : 'text-slate-800 placeholder-slate-300'}`}
                  />
                  <button className={`flex items-center gap-2 px-3 py-1.5 rounded-full font-medium transition-colors border ${isDark ? 'bg-[#1A2642] hover:bg-[#233256] border-blue-800/40 text-blue-100 shadow-[0_0_10px_rgba(0,0,0,0.2)]' : 'bg-white hover:bg-pink-50 border-pink-200 text-slate-700 shadow-sm'}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs border ${isDark ? 'bg-blue-900/60 text-blue-200 border-blue-700/50' : 'bg-emerald-50 text-emerald-600 border-emerald-200'}`}>
                      {tokenOut.symbol.charAt(0)}
                    </span>
                    {tokenOut.symbol}
                    <ChevronDown className={`w-4 h-4 ${isDark ? 'text-blue-400/70' : 'text-slate-400'}`} />
                  </button>
                </div>
              </div>

              {/* Swap/Approve Action Button */}
              {!walletConnected ? (
                <div className={`w-full mt-4 py-4 rounded-2xl font-bold text-lg text-center ${isDark ? 'bg-blue-600/20 text-blue-300 border border-blue-600/50' : 'bg-pink-100 text-pink-600 border border-pink-300'}`}>
                  Connect wallet to swap
                </div>
              ) : needsApproval ? (
                <button 
                  onClick={() => handleApprove(tokenIn, amountIn, setIsApproving, setNeedsApproval)}
                  disabled={isApproving}
                  className={`w-full mt-4 py-4 rounded-2xl font-bold text-lg transition-all duration-300 border ${
                    isApproving
                      ? (isDark ? 'bg-blue-900/40 text-blue-200/70 border-blue-800/30 cursor-wait' : 'bg-emerald-100 text-emerald-600/70 border-emerald-200 cursor-wait')
                      : (isDark ? 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-500/20 shadow-[0_0_20px_rgba(99,102,241,0.3)]' : 'bg-emerald-500 hover:bg-emerald-400 text-white border-emerald-400/20 shadow-[0_0_20px_rgba(16,185,129,0.3)]')
                  }`}
                >
                  {isApproving ? 'Approving...' : `Approve ${tokenIn.symbol}`}
                </button>
              ) : (
                <button 
                  onClick={executeSwap}
                  disabled={!amountIn || isSwapping}
                  className={`w-full mt-4 py-4 rounded-2xl font-bold text-lg transition-all duration-300 border ${
                    !amountIn 
                      ? (isDark ? 'bg-[#0B1426] text-blue-700/50 border-blue-900/30 cursor-not-allowed shadow-none' : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed shadow-none') 
                      : isSwapping
                        ? (isDark ? 'bg-blue-900/40 text-blue-200/70 border-blue-800/30 cursor-wait shadow-[0_0_15px_rgba(37,99,235,0.1)]' : 'bg-pink-100 text-pink-500/70 border-pink-200 cursor-wait')
                        : (isDark ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white border-blue-500/20 shadow-[0_0_20px_rgba(59,130,246,0.25)]' : 'bg-gradient-to-r from-pink-500 to-emerald-500 hover:from-pink-400 hover:to-emerald-400 text-white border-pink-300/20 shadow-[0_0_20px_rgba(236,72,153,0.3)]')
                  }`}
                >
                  {isSwapping ? 'Swapping...' : !amountIn ? 'Enter an amount' : 'Swap'}
                </button>
              )}
            </>
          ) : (
            // =========================
            // POOL VIEW (LIST OR ADD LP)
            // =========================
            poolView === 'list' ? (
              // --- LIQUIDITY LIST ---
              <div className="flex flex-col gap-4">
                <div className={`rounded-2xl p-4 border shadow-inner ${isDark ? 'bg-[#0B1426] border-blue-900/40' : 'bg-slate-50 border-pink-100'}`}>
                  <div className="flex justify-between items-center mb-4">
                    <span className={`text-sm font-medium ${isDark ? 'text-blue-300/80' : 'text-slate-700'}`}>Your Liquidity</span>
                    <button className={`p-1.5 rounded-lg transition-colors border ${isDark ? 'bg-[#121D36] border-blue-800/40 text-blue-400/80 hover:bg-blue-900/40 hover:text-blue-300' : 'bg-white border-pink-200 text-pink-500 hover:bg-pink-50 hover:text-pink-600'}`}>
                       <Droplets className="w-4 h-4" />
                    </button>
                  </div>

                  {walletConnected ? (
                    <div className="py-8 flex flex-col items-center justify-center text-center">
                      <Droplets className={`w-10 h-10 mb-3 ${isDark ? 'text-blue-900/50' : 'text-slate-300'}`} />
                      <p className={`text-sm ${isDark ? 'text-blue-400/60' : 'text-slate-500'}`}>No liquidity found.</p>
                      <span className={`text-xs mt-1 ${isDark ? 'text-blue-500/50' : 'text-slate-400'}`}>To view positions, indexer is required</span>
                    </div>
                  ) : (
                    <div className="py-8 flex flex-col items-center justify-center text-center">
                      <Droplets className={`w-10 h-10 mb-3 ${isDark ? 'text-blue-900/50' : 'text-slate-300'}`} />
                      <p className={`text-sm ${isDark ? 'text-blue-400/60' : 'text-slate-500'}`}>Connect a wallet to view your liquidity.</p>
                    </div>
                  )}
                </div>

                <button 
                  onClick={() => setPoolView('add')}
                  className={`w-full py-4 rounded-2xl font-bold text-lg transition-all duration-300 border flex justify-center items-center gap-2 ${isDark ? 'bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.05)]' : 'bg-pink-50 hover:bg-pink-100 text-pink-600 border-pink-200 shadow-sm'}`}
                >
                  <Plus className="w-5 h-5" /> Add Liquidity
                </button>
              </div>
            ) : (
              // --- ADD LIQUIDITY FORM ---
              <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                <div className="flex items-center gap-3 mb-4 px-2">
                  <button 
                    onClick={() => setPoolView('list')}
                    className={`p-1.5 rounded-xl transition-colors border ${isDark ? 'text-blue-400 hover:text-blue-200 bg-blue-900/20 hover:bg-blue-800/40 border-transparent hover:border-blue-700/30' : 'text-slate-500 hover:text-pink-600 bg-white hover:bg-pink-50 border-pink-200 shadow-sm'}`}
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <span className={`font-medium ${isDark ? 'text-blue-50' : 'text-slate-800'}`}>Add Liquidity</span>
                </div>

                {/* Token A Input Section */}
                <div className={`rounded-2xl p-4 border transition-colors shadow-inner ${isDark ? 'bg-[#0B1426] border-blue-900/40 hover:border-blue-700/50' : 'bg-slate-50 border-pink-100 hover:border-pink-300'}`}>
                  <div className="flex justify-between mb-2">
                    <span className={`text-sm ${isDark ? 'text-blue-300/70' : 'text-slate-500'}`}>Deposit</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <input
                      type="number"
                      placeholder="0.0"
                      value={lpAmountA}
                      onChange={(e) => setLpAmountA(e.target.value)}
                      className={`w-full bg-transparent text-3xl font-medium outline-none focus:ring-0 appearance-none ${isDark ? 'text-blue-50 placeholder-blue-900/60' : 'text-slate-800 placeholder-slate-300'}`}
                    />
                    <button className={`flex items-center gap-2 px-3 py-1.5 rounded-full font-medium transition-colors border ${isDark ? 'bg-[#1A2642] hover:bg-[#233256] border-blue-800/40 text-blue-100 shadow-[0_0_10px_rgba(0,0,0,0.2)]' : 'bg-white hover:bg-pink-50 border-pink-200 text-slate-700 shadow-sm'}`}>
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs border ${isDark ? 'bg-blue-900/60 text-blue-200 border-blue-700/50' : 'bg-emerald-50 text-emerald-600 border-emerald-200'}`}>
                        {lpTokenA.symbol.charAt(0)}
                      </span>
                      {lpTokenA.symbol}
                      <ChevronDown className={`w-4 h-4 ${isDark ? 'text-blue-400/70' : 'text-slate-400'}`} />
                    </button>
                  </div>
                </div>

                {/* Plus Icon for LP */}
                <div className="relative h-2 flex items-center justify-center my-1 z-10">
                  <div className={`absolute border-4 p-1.5 rounded-xl ${isDark ? 'bg-[#0B1426] border-[#121D36] text-blue-400 shadow-[0_0_15px_rgba(37,99,235,0.2)]' : 'bg-white border-[#FAFAFA] text-pink-500 shadow-sm'}`}>
                    <Plus className="w-5 h-5" />
                  </div>
                </div>

                {/* Token B Input Section */}
                <div className={`rounded-2xl p-4 border transition-colors shadow-inner ${isDark ? 'bg-[#0B1426] border-blue-900/40 hover:border-blue-700/50' : 'bg-slate-50 border-pink-100 hover:border-pink-300'}`}>
                  <div className="flex justify-between mb-2">
                    <span className={`text-sm ${isDark ? 'text-blue-300/70' : 'text-slate-500'}`}>Deposit</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <input
                      type="number"
                      placeholder="0.0"
                      value={lpAmountB}
                      onChange={(e) => setLpAmountB(e.target.value)}
                      className={`w-full bg-transparent text-3xl font-medium outline-none focus:ring-0 appearance-none ${isDark ? 'text-blue-50 placeholder-blue-900/60' : 'text-slate-800 placeholder-slate-300'}`}
                    />
                    <button className={`flex items-center gap-2 px-3 py-1.5 rounded-full font-medium transition-colors border ${isDark ? 'bg-[#1A2642] hover:bg-[#233256] border-blue-800/40 text-blue-100 shadow-[0_0_10px_rgba(0,0,0,0.2)]' : 'bg-white hover:bg-pink-50 border-pink-200 text-slate-700 shadow-sm'}`}>
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs border ${isDark ? 'bg-blue-900/60 text-blue-200 border-blue-700/50' : 'bg-emerald-50 text-emerald-600 border-emerald-200'}`}>
                        {lpTokenB.symbol.charAt(0)}
                      </span>
                      {lpTokenB.symbol}
                      <ChevronDown className={`w-4 h-4 ${isDark ? 'text-blue-400/70' : 'text-slate-400'}`} />
                    </button>
                  </div>
                </div>

                {/* Add LP Action Buttons */}
                {!walletConnected ? (
                  <div className={`w-full mt-4 py-4 rounded-2xl font-bold text-lg text-center ${isDark ? 'bg-blue-600/20 text-blue-300 border border-blue-600/50' : 'bg-pink-100 text-pink-600 border border-pink-300'}`}>
                    Connect wallet to add liquidity
                  </div>
                ) : needsApprovalA || needsApprovalB ? (
                  <div className="flex gap-2 mt-4">
                    {needsApprovalA && (
                      <button 
                        onClick={() => handleApprove(lpTokenA, lpAmountA, setIsAddingLP, setNeedsApprovalA)}
                        disabled={isAddingLP}
                        className={`flex-1 py-4 rounded-2xl font-bold text-sm transition-all duration-300 disabled:opacity-50 ${isDark ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-[0_0_20px_rgba(99,102,241,0.3)]' : 'bg-pink-500 hover:bg-pink-400 text-white shadow-[0_0_20px_rgba(236,72,153,0.3)]'}`}
                      >
                        Approve {lpTokenA.symbol}
                      </button>
                    )}
                    {needsApprovalB && (
                      <button 
                        onClick={() => handleApprove(lpTokenB, lpAmountB, setIsAddingLP, setNeedsApprovalB)}
                        disabled={isAddingLP}
                        className={`flex-1 py-4 rounded-2xl font-bold text-sm transition-all duration-300 disabled:opacity-50 ${isDark ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-[0_0_20px_rgba(99,102,241,0.3)]' : 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-[0_0_20px_rgba(16,185,129,0.3)]'}`}
                      >
                        Approve {lpTokenB.symbol}
                      </button>
                    )}
                  </div>
                ) : (
                  <button 
                    onClick={handleAddLiquidity}
                    disabled={!lpAmountA || !lpAmountB || isAddingLP}
                    className={`w-full mt-4 py-4 rounded-2xl font-bold text-lg transition-all duration-300 border ${
                      !lpAmountA || !lpAmountB
                        ? (isDark ? 'bg-[#0B1426] text-blue-700/50 border-blue-900/30 cursor-not-allowed shadow-none' : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed shadow-none') 
                        : isAddingLP
                          ? (isDark ? 'bg-blue-900/40 text-blue-200/70 border-blue-800/30 cursor-wait shadow-[0_0_15px_rgba(37,99,235,0.1)]' : 'bg-pink-100 text-pink-500/70 border-pink-200 cursor-wait')
                          : (isDark ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white border-blue-500/20 shadow-[0_0_20px_rgba(59,130,246,0.25)]' : 'bg-gradient-to-r from-pink-500 to-emerald-500 hover:from-pink-400 hover:to-emerald-400 text-white border-pink-300/20 shadow-[0_0_20px_rgba(236,72,153,0.3)]')
                    }`}
                  >
                    {isAddingLP ? 'Supplying...' : 'Supply Liquidity'}
                  </button>
                )}
              </div>
            )
          )}

        </div>
        
        {/* Additional Info */}
        <div className={`mt-6 flex items-center gap-2 text-sm px-4 py-2 rounded-full border backdrop-blur-sm transition-colors ${isDark ? 'text-blue-400/60 bg-blue-900/10 border-blue-900/30' : 'text-slate-500 bg-white/60 border-pink-200'}`}>
          <Info className="w-4 h-4" />
          <span>Berjalan di jaringan Sepolia Testnet. (Pastikan Anda menggunakan Token Address ERC20 yang valid).</span>
        </div>
      </main>
    </div>
  );
}

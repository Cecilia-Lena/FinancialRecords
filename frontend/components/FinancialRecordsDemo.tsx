"use client";

import { useState, useEffect } from "react";
import { useFhevm } from "@/fhevm/useFhevm";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useFinancialRecords } from "@/hooks/useFinancialRecords";
import { errorNotDeployed } from "./ErrorNotDeployed";

export const FinancialRecordsDemo = () => {
  const { storage: fhevmDecryptionSignatureStorage } = useInMemoryStorage();
  const {
    provider,
    chainId,
    accounts,
    isConnected,
    connect,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
    initialMockChains,
  } = useMetaMaskEthersSigner();

  const {
    instance: fhevmInstance,
  } = useFhevm({
    provider,
    chainId,
    initialMockChains,
    enabled: true,
  });

  const ledger = useFinancialRecords({
    instance: fhevmInstance,
    fhevmDecryptionSignatureStorage,
    eip1193Provider: provider,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  });

  const now = new Date();
  const [amount, setAmount] = useState<string>("");
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);

  // Status message logic
  const [displayMessage, setDisplayMessage] = useState<string>("");
  const [messageType, setMessageType] = useState<'success' | 'error' | 'info'>('info');

  useEffect(() => {
    if (!ledger.message) {
      setDisplayMessage("");
      return;
    }
    
    const msg = ledger.message;
    if (msg.includes("status=1") || msg.includes("addRecord completed") || msg.includes("success")) {
      setDisplayMessage("Transaction completed successfully!");
      setMessageType('success');
    } else if (msg.includes("status=0") || msg.includes("failed") || msg.includes("error")) {
      setDisplayMessage("Transaction failed. Please try again.");
      setMessageType('error');
    } else if (msg.includes("Wait for tx") || msg.includes("waiting")) {
      setDisplayMessage("Confirming transaction on blockchain...");
      setMessageType('info');
    } else if (msg.includes("Call FHEVM") || msg.includes("encrypt")) {
      setDisplayMessage("Encrypting your data securely...");
      setMessageType('info');
    } else if (msg.includes("Decrypting") || msg.includes("decrypt")) {
      setDisplayMessage("Decrypting your private data...");
      setMessageType('info');
    } else {
      // Clean up technical messages
      if (msg.length > 100 || msg.includes("status") || msg.includes(":")) {
         setDisplayMessage("Processing your request...");
      } else {
         setDisplayMessage(msg);
      }
      setMessageType('info');
    }
  }, [ledger.message]);

  const onAddRecord = (kind: "income" | "expense") => {
    const value = Number(amount);
    const isIncomeFlag = kind === "income";
    ledger.addRecord(value, isIncomeFlag, year, month);
  };

  const currentWallet = accounts && accounts.length > 0 ? accounts[0] : "";
  const shortWallet = currentWallet ? `${currentWallet.slice(0, 6)}...${currentWallet.slice(-4)}` : "";

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh]">
        <div className="max-w-md text-center space-y-8">
          {/* Icon */}
          <div className="mx-auto w-24 h-24 bg-blue-600 rounded-2xl flex items-center justify-center">
            <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          
          {/* Title & Description */}
          <div className="space-y-4">
            <h1 className="text-4xl font-bold text-slate-100">SecureVault</h1>
            <p className="text-slate-400 text-lg leading-relaxed">
              Your private financial records, encrypted and secure. 
              Connect your wallet to access your confidential data.
            </p>
          </div>

          {/* Connect Button */}
          <button
            onClick={connect}
            className="w-full px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg"
          >
            <span className="flex items-center justify-center space-x-2">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M17.778 8.222c-4.296-4.296-11.26-4.296-15.556 0A1 1 0 01.808 6.808c5.076-5.077 13.308-5.077 18.384 0a1 1 0 01-1.414 1.414zM14.95 11.05a7 7 0 00-9.9 0 1 1 0 01-1.414-1.414 9 9 0 0112.728 0 1 1 0 01-1.414 1.414zM12.12 13.88a3 3 0 00-4.242 0 1 1 0 01-1.415-1.415 5 5 0 017.072 0 1 1 0 01-1.415 1.415zM9 16a1 1 0 112 0 1 1 0 01-2 0z" clipRule="evenodd" />
              </svg>
              <span>Connect Wallet</span>
            </span>
          </button>

          {/* Security Notice */}
          <p className="text-xs text-slate-500 leading-relaxed">
            🔒 All data is encrypted before leaving your device. 
            We never see your private information.
          </p>
        </div>
      </div>
    );
  }

  if (ledger.isDeployed === false) {
    return errorNotDeployed(chainId);
  }

  return (
    <div className="space-y-10">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center space-y-6 lg:space-y-0">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold text-slate-100">Financial Dashboard</h1>
          <p className="text-slate-400 text-lg">Securely manage your encrypted financial records</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="card px-4 py-3 min-w-[140px]">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Connected Wallet</div>
            <div className="text-sm font-semibold text-slate-200 font-mono">{shortWallet}</div>
          </div>
          {chainId && (
            <div className="card px-4 py-3">
              <div className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Network</div>
              <div className="text-sm font-semibold text-slate-200">{chainId === 11155111 ? 'Sepolia' : `Chain ${chainId}`}</div>
            </div>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        
        {/* Left Column: Input Form */}
        <div className="xl:col-span-1">
          <div className="card p-8">
            <div className="flex items-center space-x-3 mb-8">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-slate-100">New Transaction</h2>
            </div>
            
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-slate-300 mb-3">Amount</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="text-slate-400 text-lg">$</span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
                    className="input-field w-full pl-10 pr-4 py-4 rounded-xl text-lg font-semibold focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-300 mb-3">Year</label>
                  <input
                    type="number"
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="input-field w-full px-4 py-3 rounded-xl focus:outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-300 mb-3">Month</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={month}
                    onChange={(e) => setMonth(Number(e.target.value))}
                    className="input-field w-full px-4 py-3 rounded-xl focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="pt-6 space-y-3">
                <button
                  disabled={!ledger.canAddRecord}
                  onClick={() => onAddRecord("income")}
                  className={`w-full py-4 px-6 rounded-xl font-semibold transition-all transform ${
                    ledger.canAddRecord
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg hover:scale-[1.02] active:scale-[0.98]"
                      : "bg-slate-700 text-slate-500 cursor-not-allowed"
                  }`}
                >
                  {ledger.isAddingRecord ? (
                    <span className="flex items-center justify-center space-x-2">
                      <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Processing...</span>
                    </span>
                  ) : (
                    <span className="flex items-center justify-center space-x-2">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11l5-5m0 0l5 5m-5-5v12" />
                      </svg>
                      <span>Add Income</span>
                    </span>
                  )}
                </button>
                <button
                  disabled={!ledger.canAddRecord}
                  onClick={() => onAddRecord("expense")}
                  className={`w-full py-4 px-6 rounded-xl font-semibold transition-all transform ${
                    ledger.canAddRecord
                      ? "bg-red-600 hover:bg-red-700 text-white shadow-lg hover:scale-[1.02] active:scale-[0.98]"
                      : "bg-slate-700 text-slate-500 cursor-not-allowed"
                  }`}
                >
                  {ledger.isAddingRecord ? (
                    <span className="flex items-center justify-center space-x-2">
                      <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Processing...</span>
                    </span>
                  ) : (
                    <span className="flex items-center justify-center space-x-2">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 13l-5 5m0 0l-5-5m5 5V6" />
                      </svg>
                      <span>Add Expense</span>
                    </span>
                  )}
                </button>
              </div>
              
              <div className="pt-4 text-center">
                <p className="text-xs text-slate-500 flex items-center justify-center space-x-1">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                  </svg>
                  <span>All data encrypted before transmission</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Stats */}
        <div className="xl:col-span-2 space-y-8">
            
          {/* Total Balance Card */}
          <div className="card p-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 transform translate-x-8 -translate-y-8">
              <div className="w-full h-full bg-blue-600/10 rounded-full"></div>
            </div>
            
            <div className="relative">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-slate-100 flex items-center space-x-3">
                  <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                    </svg>
                  </div>
                  <span>Total Balance</span>
                </h2>
                <div className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  ledger.isBalanceDecrypted 
                    ? "bg-emerald-600/20 text-emerald-400" 
                    : "bg-amber-600/20 text-amber-400"
                }`}>
                  {ledger.isBalanceDecrypted ? "Decrypted" : "Encrypted"}
                </div>
              </div>
              
              <div className="mb-8">
                <div className="text-5xl font-bold text-slate-100 mb-2 font-mono">
                  {ledger.isBalanceDecrypted ? (
                    <span className="flex items-baseline">
                      <span className="text-2xl text-slate-400 mr-1">$</span>
                      {String(ledger.clearBalance)}
                    </span>
                  ) : (
                    <span className="tracking-wider text-slate-600">••••••••</span>
                  )}
                </div>
                <p className="text-slate-400">
                  {ledger.isBalanceDecrypted 
                    ? "Your current balance is now visible" 
                    : "Balance secured with end-to-end encryption"
                  }
                </p>
              </div>

              <div className="flex gap-4">
                <button
                  disabled={!ledger.canDecryptBalance}
                  onClick={ledger.decryptBalanceHandle}
                  className={`flex-1 py-3 px-6 rounded-xl font-semibold transition-all transform ${
                    ledger.canDecryptBalance
                      ? "bg-blue-600 hover:bg-blue-700 text-white shadow-lg hover:scale-[1.02] active:scale-[0.98]"
                      : "bg-slate-700 text-slate-500 cursor-not-allowed"
                  }`}
                >
                  {ledger.isDecryptingBalance ? (
                    <span className="flex items-center justify-center space-x-2">
                      <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Decrypting...</span>
                    </span>
                  ) : (
                    <span className="flex items-center justify-center space-x-2">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      <span>Reveal Balance</span>
                    </span>
                  )}
                </button>
                <button
                  disabled={!ledger.canRefreshBalance}
                  onClick={ledger.refreshBalanceHandle}
                  className={`px-6 py-3 rounded-xl font-medium border-2 border-slate-600 transition-all ${
                    ledger.canRefreshBalance
                      ? "text-slate-300 hover:bg-slate-700 hover:border-slate-500"
                      : "text-slate-600 cursor-not-allowed"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Monthly Stats Card */}
          <div className="card p-8">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-2xl font-bold text-slate-100 flex items-center space-x-3">
                <div className="w-8 h-8 bg-purple-600 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <span>Monthly Report</span>
              </h2>
              
              <div className="text-right">
                <div className="text-sm text-slate-400 font-medium">{new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}</div>
                <button
                  disabled={!ledger.canRefreshMonthly}
                  onClick={() => ledger.refreshMonthlyTotals(year, month)}
                  className={`text-xs text-blue-400 hover:text-blue-300 font-medium mt-1 ${!ledger.canRefreshMonthly && "opacity-50 cursor-not-allowed"}`}
                >
                  Update Data
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              <div className="bg-slate-800/50 p-6 rounded-xl border border-slate-700">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Income</p>
                  <div className="w-8 h-8 bg-emerald-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11l5-5m0 0l5 5m-5-5v12" />
                    </svg>
                  </div>
                </div>
                <p className="text-2xl font-bold text-emerald-400 font-mono">
                  {ledger.areMonthlyDecrypted ? (
                    <span className="flex items-baseline">
                      <span className="text-sm mr-1">+$</span>
                      {String(ledger.clearMonthlyIncome)}
                    </span>
                  ) : (
                    <span className="text-slate-600">••••••</span>
                  )}
                </p>
              </div>
              
              <div className="bg-slate-800/50 p-6 rounded-xl border border-slate-700">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Expenses</p>
                  <div className="w-8 h-8 bg-red-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 13l-5 5m0 0l-5-5m5 5V6" />
                    </svg>
                  </div>
                </div>
                <p className="text-2xl font-bold text-red-400 font-mono">
                  {ledger.areMonthlyDecrypted ? (
                    <span className="flex items-baseline">
                      <span className="text-sm mr-1">-$</span>
                      {String(ledger.clearMonthlyExpense)}
                    </span>
                  ) : (
                    <span className="text-slate-600">••••••</span>
                  )}
                </p>
              </div>
            </div>

            <button
              disabled={!ledger.canDecryptMonthly}
              onClick={ledger.decryptMonthlyTotals}
              className={`w-full py-4 px-6 rounded-xl font-semibold transition-all transform ${
                ledger.canDecryptMonthly
                  ? "bg-purple-600 hover:bg-purple-700 text-white shadow-lg hover:scale-[1.02] active:scale-[0.98]"
                  : "bg-slate-700 text-slate-500 cursor-not-allowed"
              }`}
            >
              {ledger.isDecryptingMonthly ? (
                <span className="flex items-center justify-center space-x-2">
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Decrypting...</span>
                </span>
              ) : (
                <span className="flex items-center justify-center space-x-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
                  </svg>
                  <span>Decrypt Monthly Data</span>
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

       {/* System Messages Toast/Bar */}
       {displayMessage && (
         <div className="fixed bottom-8 right-8 max-w-sm z-50 animate-fade-in">
           <div className={`card p-4 shadow-2xl border-l-4 ${
             messageType === 'success' 
               ? 'border-emerald-500' 
               : messageType === 'error' 
               ? 'border-red-500' 
               : 'border-blue-500'
           }`}>
             <div className="flex items-start space-x-3">
               <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${
                 messageType === 'success' 
                   ? 'bg-emerald-600' 
                   : messageType === 'error' 
                   ? 'bg-red-600' 
                   : 'bg-blue-600'
               }`}>
                 {messageType === 'success' && (
                   <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                   </svg>
                 )}
                 {messageType === 'error' && (
                   <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                   </svg>
                 )}
                 {messageType === 'info' && (
                   <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                   </svg>
                 )}
               </div>
               <div className="flex-1">
                 <p className="text-sm font-medium text-slate-200">{displayMessage}</p>
               </div>
               <button 
                 onClick={() => setDisplayMessage("")}
                 className="text-slate-400 hover:text-slate-200 transition-colors"
               >
                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                 </svg>
               </button>
             </div>
           </div>
         </div>
       )}
    </div>
  );
};

// Component improvements applied

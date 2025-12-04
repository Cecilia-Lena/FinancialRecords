export function errorNotDeployed(chainId: number | undefined) {
  return (
    <div className="flex items-center justify-center min-h-[70vh]">
      <div className="max-w-2xl space-y-8">
        {/* Error Icon */}
        <div className="flex justify-center">
          <div className="w-20 h-20 bg-red-600 rounded-2xl flex items-center justify-center">
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        {/* Error Title */}
        <div className="text-center space-y-4">
          <h1 className="text-3xl font-bold text-red-400">Contract Not Found</h1>
          <p className="text-slate-300 text-lg leading-relaxed">
            The FinancialRecords smart contract is not deployed on the current network{" "}
            {chainId && (
              <span className="font-mono text-blue-400">
                ({chainId === 11155111 ? 'Sepolia' : `Chain ${chainId}`})
              </span>
            )}
            , or the deployment address is missing.
          </p>
        </div>

        {/* Solutions Card */}
        <div className="card p-8 space-y-6">
          <h2 className="text-xl font-semibold text-slate-200 flex items-center space-x-2">
            <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <span>Quick Solutions</span>
          </h2>

          <div className="space-y-4">
            {/* Deploy Command */}
            <div className="space-y-3">
              <p className="text-slate-300">
                <span className="font-semibold text-slate-200">Option 1:</span> Deploy the contract to the current network
              </p>
              
              <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
                <div className="text-xs text-slate-500 mb-2 font-medium uppercase tracking-wide">
                  Terminal Command
                </div>
                <div className="font-mono text-sm text-slate-200 space-y-1">
                  <div className="text-slate-500"># Navigate to backend directory</div>
                  <div className="text-emerald-400">cd FinancialRecords/backend</div>
                  <div className="text-slate-500 mt-2"># Deploy to network</div>
                  <div className="text-blue-400">
                    npx hardhat deploy --network{" "}
                    {chainId === 11155111 ? "sepolia" : "localhost"}
                  </div>
                </div>
              </div>
            </div>

            {/* Network Switch */}
            <div className="space-y-3">
              <p className="text-slate-300">
                <span className="font-semibold text-slate-200">Option 2:</span> Switch to a supported network
              </p>
              
              <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-orange-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                    </svg>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-slate-200">Use MetaMask</div>
                    <div className="text-xs text-slate-400">Switch to Localhost or Sepolia network</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Help Note */}
        <div className="text-center">
          <p className="text-sm text-slate-500">
            Need help? Check the project documentation or ensure your local blockchain is running.
          </p>
        </div>
      </div>
    </div>
  );
}



"use client";

import { ethers } from "ethers";
import {
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { FhevmInstance } from "@/fhevm/fhevmTypes";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";

import { FinancialRecordsAddresses } from "@/abi/FinancialRecordsAddresses";
import { FinancialRecordsABI } from "@/abi/FinancialRecordsABI";

export type ClearValueType = {
  handle: string;
  clear: string | bigint | boolean;
};

type FinancialRecordsInfoType = {
  abi: typeof FinancialRecordsABI.abi;
  address?: `0x${string}`;
  chainId?: number;
  chainName?: string;
};

function getFinancialRecordsByChainId(
  chainId: number | undefined
): FinancialRecordsInfoType {
  if (!chainId) {
    return { abi: FinancialRecordsABI.abi };
  }

  const entry =
    FinancialRecordsAddresses[
      chainId.toString() as keyof typeof FinancialRecordsAddresses
    ];

  if (!entry || !("address" in entry) || entry.address === ethers.ZeroAddress) {
    return { abi: FinancialRecordsABI.abi, chainId };
  }

  return {
    address: entry.address as `0x${string}` | undefined,
    chainId: entry.chainId ?? chainId,
    chainName: entry.chainName,
    abi: FinancialRecordsABI.abi,
  };
}

export const useFinancialRecords = (parameters: {
  instance: FhevmInstance | undefined;
  fhevmDecryptionSignatureStorage: GenericStringStorage;
  eip1193Provider: ethers.Eip1193Provider | undefined;
  chainId: number | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  sameChain: RefObject<(chainId: number | undefined) => boolean>;
  sameSigner: RefObject<
    (ethersSigner: ethers.JsonRpcSigner | undefined) => boolean
  >;
}) => {
  const {
    instance,
    fhevmDecryptionSignatureStorage,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  } = parameters;

  //////////////////////////////////////////////////////////////////////////////
  // State and refs
  //////////////////////////////////////////////////////////////////////////////

  const [balanceHandle, setBalanceHandle] = useState<string | undefined>(
    undefined
  );
  const [monthlyIncomeHandle, setMonthlyIncomeHandle] = useState<
    string | undefined
  >(undefined);
  const [monthlyExpenseHandle, setMonthlyExpenseHandle] = useState<
    string | undefined
  >(undefined);

  const [clearBalance, setClearBalance] = useState<
    ClearValueType | undefined
  >(undefined);
  const [clearMonthlyIncome, setClearMonthlyIncome] = useState<
    ClearValueType | undefined
  >(undefined);
  const [clearMonthlyExpense, setClearMonthlyExpense] = useState<
    ClearValueType | undefined
  >(undefined);

  const clearBalanceRef = useRef<ClearValueType | undefined>(undefined);
  const clearMonthlyIncomeRef = useRef<ClearValueType | undefined>(undefined);
  const clearMonthlyExpenseRef = useRef<ClearValueType | undefined>(undefined);

  const [isRefreshingBalance, setIsRefreshingBalance] = useState(false);
  const [isDecryptingBalance, setIsDecryptingBalance] = useState(false);
  const [isRefreshingMonthly, setIsRefreshingMonthly] = useState(false);
  const [isDecryptingMonthly, setIsDecryptingMonthly] = useState(false);
  const [isAddingRecord, setIsAddingRecord] = useState(false);
  const [message, setMessage] = useState<string>("");

  const ledgerRef = useRef<FinancialRecordsInfoType | undefined>(undefined);
  const isRefreshingBalanceRef = useRef<boolean>(false);
  const isDecryptingBalanceRef = useRef<boolean>(false);
  const isRefreshingMonthlyRef = useRef<boolean>(false);
  const isDecryptingMonthlyRef = useRef<boolean>(false);
  const isAddingRecordRef = useRef<boolean>(false);
  const lastYearMonthRef = useRef<number | undefined>(undefined);

  const isBalanceDecrypted =
    balanceHandle && balanceHandle === clearBalance?.handle;
  const areMonthlyDecrypted =
    monthlyIncomeHandle &&
    monthlyExpenseHandle &&
    monthlyIncomeHandle === clearMonthlyIncome?.handle &&
    monthlyExpenseHandle === clearMonthlyExpense?.handle;

  //////////////////////////////////////////////////////////////////////////////
  // Contract metadata
  //////////////////////////////////////////////////////////////////////////////

  const ledger = useMemo(() => {
    const c = getFinancialRecordsByChainId(chainId);

    ledgerRef.current = c;

    // Only show deployment not found message when:
    // 1. chainId is defined (not undefined)
    // 2. No contract address is configured for this chainId
    // This prevents false alarms when chainId is undefined or when address exists
    if (chainId !== undefined && !c.address) {
      setMessage(
        `FinancialRecords deployment not found for chainId=${chainId}.`
      );
    } else {
      // Clear message when chainId is undefined or address exists
      setMessage("");
    }

    return c;
  }, [chainId]);

  const isDeployed = useMemo(() => {
    if (!ledger) {
      return undefined;
    }
    // If chainId is undefined, return undefined (not false) to avoid false alarms
    if (chainId === undefined) {
      return undefined;
    }
    // Only return false when chainId is defined but no address is configured
    return Boolean(ledger.address) && ledger.address !== ethers.ZeroAddress;
  }, [ledger, chainId]);

  const canRefreshBalance = useMemo(() => {
    return ledger.address && ethersSigner && !isRefreshingBalance;
  }, [ledger.address, ethersSigner, isRefreshingBalance]);

  const canDecryptBalance = useMemo(() => {
    return (
      ledger.address &&
      instance &&
      ethersSigner &&
      !isRefreshingBalance &&
      !isDecryptingBalance &&
      balanceHandle &&
      balanceHandle !== ethers.ZeroHash &&
      balanceHandle !== clearBalance?.handle
    );
  }, [
    ledger.address,
    instance,
    ethersSigner,
    isRefreshingBalance,
    isDecryptingBalance,
    balanceHandle,
    clearBalance,
  ]);

  const canRefreshMonthly = useMemo(() => {
    return ledger.address && ethersSigner && !isRefreshingMonthly;
  }, [ledger.address, ethersSigner, isRefreshingMonthly]);

  const canDecryptMonthly = useMemo(() => {
    return (
      ledger.address &&
      instance &&
      ethersSigner &&
      !isRefreshingMonthly &&
      !isDecryptingMonthly &&
      monthlyIncomeHandle &&
      monthlyExpenseHandle &&
      (monthlyIncomeHandle !== ethers.ZeroHash ||
        monthlyExpenseHandle !== ethers.ZeroHash) &&
      !areMonthlyDecrypted
    );
  }, [
    ledger.address,
    instance,
    ethersSigner,
    isRefreshingMonthly,
    isDecryptingMonthly,
    monthlyIncomeHandle,
    monthlyExpenseHandle,
    areMonthlyDecrypted,
  ]);

  const canAddRecord = useMemo(() => {
    return (
      ledger.address &&
      instance &&
      ethersSigner &&
      !isRefreshingBalance &&
      !isAddingRecord
    );
  }, [ledger.address, instance, ethersSigner, isRefreshingBalance, isAddingRecord]);

  //////////////////////////////////////////////////////////////////////////////
  // Refresh balance handle
  //////////////////////////////////////////////////////////////////////////////

  const refreshBalanceHandle = useCallback(() => {
    if (isRefreshingBalanceRef.current) {
      return;
    }

    if (
      !ledgerRef.current ||
      !ledgerRef.current.chainId ||
      !ledgerRef.current.address ||
      !ethersSigner
    ) {
      setBalanceHandle(undefined);
      return;
    }

    isRefreshingBalanceRef.current = true;
    setIsRefreshingBalance(true);

    const thisChainId = ledgerRef.current.chainId;
    const thisAddress = ledgerRef.current.address;
    const thisSigner = ethersSigner;

    const contract = new ethers.Contract(
      thisAddress,
      ledgerRef.current.abi,
      thisSigner
    );

    contract
      .getEncryptedBalance.staticCall()
      .then((value: string) => {
        if (
          sameChain.current(thisChainId) &&
          thisAddress === ledgerRef.current?.address &&
          sameSigner.current(thisSigner)
        ) {
          setBalanceHandle(value);
        }
      })
      .catch((e: unknown) => {
        setMessage("FinancialRecords.getEncryptedBalance() failed: " + e);
      })
      .finally(() => {
        isRefreshingBalanceRef.current = false;
        setIsRefreshingBalance(false);
      });
  }, [ethersSigner, sameChain, sameSigner]);

  useEffect(() => {
    refreshBalanceHandle();
  }, [refreshBalanceHandle]);

  //////////////////////////////////////////////////////////////////////////////
  // Decrypt balance handle
  //////////////////////////////////////////////////////////////////////////////

  const decryptBalanceHandle = useCallback(() => {
    if (isRefreshingBalanceRef.current || isDecryptingBalanceRef.current) {
      return;
    }

    if (!ledger.address || !instance || !ethersSigner) {
      return;
    }

    if (balanceHandle === clearBalanceRef.current?.handle) {
      return;
    }

    if (!balanceHandle) {
      setClearBalance(undefined);
      clearBalanceRef.current = undefined;
      return;
    }

    if (balanceHandle === ethers.ZeroHash) {
      setClearBalance({ handle: balanceHandle, clear: BigInt(0) });
      clearBalanceRef.current = { handle: balanceHandle, clear: BigInt(0) };
      return;
    }

    const thisChainId = chainId;
    const thisAddress = ledger.address;
    const thisHandle = balanceHandle;
    const thisSigner = ethersSigner;

    isDecryptingBalanceRef.current = true;
    setIsDecryptingBalance(true);
    setMessage("Start decrypting balance");

    const run = async () => {
      const isStale = () =>
        thisAddress !== ledgerRef.current?.address ||
        !sameChain.current(thisChainId) ||
        !sameSigner.current(thisSigner);

      try {
        const sig = await FhevmDecryptionSignature.loadOrSign(
          instance,
          [ledger.address as `0x${string}`],
          ethersSigner,
          fhevmDecryptionSignatureStorage
        );

        if (!sig) {
          setMessage("Unable to build FHEVM decryption signature");
          return;
        }

        if (isStale()) {
          setMessage("Ignore FHEVM decryption (stale balance)");
          return;
        }

        setMessage("Call FHEVM userDecrypt for balance...");

        const res = await instance.userDecrypt(
          [{ handle: thisHandle, contractAddress: thisAddress }],
          sig.privateKey,
          sig.publicKey,
          sig.signature,
          sig.contractAddresses,
          sig.userAddress,
          sig.startTimestamp,
          sig.durationDays
        );

        if (isStale()) {
          setMessage("Ignore FHEVM decryption (stale balance)");
          return;
        }

        const clear = res[thisHandle as `0x${string}`];
        setClearBalance({ handle: thisHandle, clear });
        clearBalanceRef.current = { handle: thisHandle, clear };

        setMessage("Balance clear value is " + String(clear));
      } finally {
        isDecryptingBalanceRef.current = false;
        setIsDecryptingBalance(false);
      }
    };

    run();
  }, [
    fhevmDecryptionSignatureStorage,
    ethersSigner,
    ledger.address,
    instance,
    balanceHandle,
    chainId,
    sameChain,
    sameSigner,
  ]);

  //////////////////////////////////////////////////////////////////////////////
  // Refresh monthly totals
  //////////////////////////////////////////////////////////////////////////////

  const refreshMonthlyTotals = useCallback(
    (year: number, month: number) => {
      if (isRefreshingMonthlyRef.current) {
        return;
      }

      if (!ledgerRef.current || !ledgerRef.current.address || !ethersSigner) {
        setMonthlyIncomeHandle(undefined);
        setMonthlyExpenseHandle(undefined);
        lastYearMonthRef.current = undefined;
        return;
      }

      if (!Number.isInteger(year) || !Number.isInteger(month)) {
        setMessage("Year and month must be integers");
        return;
      }

      const yearMonth = year * 100 + month;
      lastYearMonthRef.current = yearMonth;

      isRefreshingMonthlyRef.current = true;
      setIsRefreshingMonthly(true);

      const thisChainId = ledgerRef.current.chainId;
      const thisAddress = ledgerRef.current.address;
      const thisSigner = ethersSigner;

      const contract = new ethers.Contract(
        thisAddress!,
        ledgerRef.current.abi,
        thisSigner
      );

      contract
        .getEncryptedMonthlyTotals.staticCall(yearMonth)
        .then(
          (result: [string, string]) => {
            if (
              sameChain.current(thisChainId) &&
              thisAddress === ledgerRef.current?.address &&
              sameSigner.current(thisSigner) &&
              lastYearMonthRef.current === yearMonth
            ) {
              setMonthlyIncomeHandle(result[0]);
              setMonthlyExpenseHandle(result[1]);
            }
          }
        )
        .catch((e: unknown) => {
          setMessage("FinancialRecords.getEncryptedMonthlyTotals() failed: " + e);
        })
        .finally(() => {
          isRefreshingMonthlyRef.current = false;
          setIsRefreshingMonthly(false);
        });
    },
    [ethersSigner, sameChain, sameSigner]
  );

  //////////////////////////////////////////////////////////////////////////////
  // Decrypt monthly totals
  //////////////////////////////////////////////////////////////////////////////

  const decryptMonthlyTotals = useCallback(() => {
    if (isRefreshingMonthlyRef.current || isDecryptingMonthlyRef.current) {
      return;
    }

    if (!ledger.address || !instance || !ethersSigner) {
      return;
    }

    if (!monthlyIncomeHandle && !monthlyExpenseHandle) {
      setClearMonthlyIncome(undefined);
      setClearMonthlyExpense(undefined);
      clearMonthlyIncomeRef.current = undefined;
      clearMonthlyExpenseRef.current = undefined;
      return;
    }

    const thisChainId = chainId;
    const thisAddress = ledger.address;
    const incomeHandle = monthlyIncomeHandle;
    const expenseHandle = monthlyExpenseHandle;
    const thisSigner = ethersSigner;

    isDecryptingMonthlyRef.current = true;
    setIsDecryptingMonthly(true);
    setMessage("Start decrypting monthly totals");

    const run = async () => {
      const isStale = () =>
        thisAddress !== ledgerRef.current?.address ||
        !sameChain.current(thisChainId) ||
        !sameSigner.current(thisSigner);

      try {
        const handles: { handle: string; contractAddress: string }[] = [];
        if (incomeHandle && incomeHandle !== ethers.ZeroHash) {
          handles.push({ handle: incomeHandle, contractAddress: thisAddress });
        }
        if (expenseHandle && expenseHandle !== ethers.ZeroHash) {
          handles.push({ handle: expenseHandle, contractAddress: thisAddress });
        }

        if (handles.length === 0) {
          setClearMonthlyIncome({
            handle: incomeHandle ?? ethers.ZeroHash,
            clear: BigInt(0),
          });
          setClearMonthlyExpense({
            handle: expenseHandle ?? ethers.ZeroHash,
            clear: BigInt(0),
          });
          clearMonthlyIncomeRef.current = {
            handle: incomeHandle ?? ethers.ZeroHash,
            clear: BigInt(0),
          };
          clearMonthlyExpenseRef.current = {
            handle: expenseHandle ?? ethers.ZeroHash,
            clear: BigInt(0),
          };
          return;
        }

        const sig = await FhevmDecryptionSignature.loadOrSign(
          instance,
          [ledger.address as `0x${string}`],
          ethersSigner,
          fhevmDecryptionSignatureStorage
        );

        if (!sig) {
          setMessage("Unable to build FHEVM decryption signature");
          return;
        }

        if (isStale()) {
          setMessage("Ignore FHEVM decryption (stale monthly totals)");
          return;
        }

        setMessage("Call FHEVM userDecrypt for monthly totals...");

        const res = await instance.userDecrypt(
          handles.map((h) => ({
            handle: h.handle,
            contractAddress: h.contractAddress,
          })),
          sig.privateKey,
          sig.publicKey,
          sig.signature,
          sig.contractAddresses,
          sig.userAddress,
          sig.startTimestamp,
          sig.durationDays
        );

        if (isStale()) {
          setMessage("Ignore FHEVM decryption (stale monthly totals)");
          return;
        }

        if (incomeHandle) {
          const clear =
            incomeHandle === ethers.ZeroHash
              ? BigInt(0)
              : res[incomeHandle as `0x${string}`];
          setClearMonthlyIncome({ handle: incomeHandle, clear });
          clearMonthlyIncomeRef.current = { handle: incomeHandle, clear };
        }

        if (expenseHandle) {
          const clear =
            expenseHandle === ethers.ZeroHash
              ? BigInt(0)
              : res[expenseHandle as `0x${string}`];
          setClearMonthlyExpense({ handle: expenseHandle, clear });
          clearMonthlyExpenseRef.current = { handle: expenseHandle, clear };
        }

        setMessage("Monthly totals decrypted");
      } finally {
        isDecryptingMonthlyRef.current = false;
        setIsDecryptingMonthly(false);
      }
    };

    run();
  }, [
    fhevmDecryptionSignatureStorage,
    ethersSigner,
    ledger.address,
    instance,
    monthlyIncomeHandle,
    monthlyExpenseHandle,
    chainId,
    sameChain,
    sameSigner,
  ]);

  //////////////////////////////////////////////////////////////////////////////
  // Add record
  //////////////////////////////////////////////////////////////////////////////

  const addRecord = useCallback(
    (amount: number, isIncome: boolean, year: number, month: number) => {
      if (isRefreshingBalanceRef.current || isAddingRecordRef.current) {
        return;
      }

      if (!ledger.address || !instance || !ethersSigner) {
        return;
      }

      if (!Number.isFinite(amount) || amount <= 0) {
        setMessage("Amount must be a positive number");
        return;
      }

      if (!Number.isInteger(year) || !Number.isInteger(month)) {
        setMessage("Year and month must be integers");
        return;
      }

      const yearMonth = year * 100 + month;

      const thisChainId = chainId;
      const thisAddress = ledger.address;
      const thisSigner = ethersSigner;

      const contract = new ethers.Contract(
        thisAddress,
        ledger.abi,
        thisSigner
      );

      isAddingRecordRef.current = true;
      setIsAddingRecord(true);
      setMessage(
        `Start addRecord(amount=${amount}, isIncome=${isIncome}, yearMonth=${yearMonth})...`
      );

      const run = async () => {
        // Let the browser repaint before CPU-intensive encryption
        await new Promise((resolve) => setTimeout(resolve, 100));

        const isStale = () =>
          thisAddress !== ledgerRef.current?.address ||
          !sameChain.current(thisChainId) ||
          !sameSigner.current(thisSigner);

        try {
          const input = instance.createEncryptedInput(
            thisAddress,
            thisSigner.address
          );
          input.add32(amount);

          const enc = await input.encrypt();

          if (isStale()) {
            setMessage("Ignore addRecord (stale)");
            return;
          }

          setMessage("Call FinancialRecords.addRecord...");

          const tx: ethers.TransactionResponse = await contract.addRecord(
            enc.handles[0],
            enc.inputProof,
            isIncome,
            yearMonth
          );

          setMessage(`Wait for tx:${tx.hash}...`);

          const receipt = await tx.wait();
          setMessage(
            `FinancialRecords.addRecord completed, status=${receipt?.status}`
          );

          if (isStale()) {
            setMessage("Ignore addRecord (stale)");
            return;
          }

          // Refresh balance after successful record insertion
          refreshBalanceHandle();
        } catch (e) {
          console.error(e);
          setMessage("addRecord failed");
        } finally {
          isAddingRecordRef.current = false;
          setIsAddingRecord(false);
        }
      };

      run();
    },
    [
      chainId,
      ethersSigner,
      instance,
      ledger.address,
      ledger.abi,
      refreshBalanceHandle,
      sameChain,
      sameSigner,
    ]
  );

  return {
    contractAddress: ledger.address,
    isDeployed,
    // balance
    balanceHandle,
    clearBalance: clearBalance?.clear,
    canRefreshBalance,
    canDecryptBalance,
    isRefreshingBalance,
    isDecryptingBalance,
    isBalanceDecrypted,
    refreshBalanceHandle,
    decryptBalanceHandle,
    // monthly
    monthlyIncomeHandle,
    monthlyExpenseHandle,
    clearMonthlyIncome: clearMonthlyIncome?.clear,
    clearMonthlyExpense: clearMonthlyExpense?.clear,
    canRefreshMonthly,
    canDecryptMonthly,
    isRefreshingMonthly,
    isDecryptingMonthly,
    areMonthlyDecrypted,
    refreshMonthlyTotals,
    decryptMonthlyTotals,
    // records
    canAddRecord,
    isAddingRecord,
    addRecord,
    // misc
    message,
  };
};

// Hook performance optimized



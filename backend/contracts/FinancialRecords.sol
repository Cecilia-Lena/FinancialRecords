// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title Encrypted Financial Records Ledger (FHEVM)
/// @author Example based on Zama FHEVM templates
/// @notice Stores per-user income/expense records as encrypted amounts and exposes
///         encrypted balance and monthly statistics without revealing cleartext values.
/// @dev All homomorphic operations are executed on encrypted types (euint32) using FHEVM.
///      Only a single contract is used to implement all ledger features.
contract FinancialRecords is ZamaEthereumConfig {
    /// @notice A single encrypted financial record.
    /// @dev `amount` is stored as an FHE-encrypted 32-bit unsigned integer.
    ///      `isIncome` and `yearMonth` are stored in clear since they are not sensitive.
    struct EncryptedRecord {
        euint32 amount; // Encrypted amount (income or expense)
        bool isIncome; // true = income, false = expense
        uint32 yearMonth; // Year and month encoded as YYYYMM (e.g., 202501 for 2025-01)
    }

    /// @notice Per-user list of encrypted records.
    mapping(address => EncryptedRecord[]) private _records;

    /// @notice Cached encrypted net balance (income - expenses) per user.
    /// @dev Follows the same pattern as FHECounter: an encrypted value stored in
    ///      contract storage with ACL set whenever it is updated. Frontends can
    ///      read the handle via a `view` function and decrypt it locally.
    mapping(address => euint32) private _balances;

    /// @notice Cached encrypted monthly income totals per user.
    /// @dev Keyed by (account, yearMonth). ACL is set on every update so that
    ///      the account owner can decrypt the handle later from a simple `view`
    ///      getter, exactly like the FHECounter pattern.
    mapping(address => mapping(uint32 => euint32)) private _monthlyIncomeTotals;

    /// @notice Cached encrypted monthly expense totals per user.
    /// @dev Same pattern as `_monthlyIncomeTotals`.
    mapping(address => mapping(uint32 => euint32)) private _monthlyExpenseTotals;

    /// @notice Emitted whenever a new encrypted record is stored for a user.
    /// @param account Owner of the record.
    /// @param index Index of the record in the user's array.
    /// @param isIncome True if the record represents income, false for expense.
    /// @param yearMonth Year and month encoded as YYYYMM.
    event RecordAdded(
        address indexed account,
        uint256 indexed index,
        bool isIncome,
        uint32 yearMonth
    );

    /// @notice Append a new encrypted income or expense record for the caller.
    /// @dev The amount must be encrypted off-chain using @zama-fhe/relayer-sdk, producing
    ///      an `externalEuint32` handle and a zero-knowledge `inputProof`.
    /// @param inputAmount Encrypted amount (external handle) created by the Relayer SDK.
    /// @param inputProof  Zero-knowledge proof associated with `inputAmount`.
    /// @param isIncome    True for income, false for expense.
    /// @param yearMonth   Year and month encoded as YYYYMM (e.g. 202501 for 2025-01).
    function addRecord(
        externalEuint32 inputAmount,
        bytes calldata inputProof,
        bool isIncome,
        uint32 yearMonth
    ) external {
        require(yearMonth > 0, "FinancialRecords: invalid yearMonth");

        // Convert external encrypted handle to internal euint32.
        euint32 amount = FHE.fromExternal(inputAmount, inputProof);

        // Configure ACL so that:
        // - This contract can keep using `amount` for future homomorphic operations.
        // - The caller can later decrypt aggregates that depend on this ciphertext.
        FHE.allowThis(amount);
        FHE.allow(amount, msg.sender);

        EncryptedRecord memory rec = EncryptedRecord({
            amount: amount,
            isIncome: isIncome,
            yearMonth: yearMonth
        });

        _records[msg.sender].push(rec);

        emit RecordAdded(
            msg.sender,
            _records[msg.sender].length - 1,
            isIncome,
            yearMonth
        );

        // ---------------------------------------------------------------------
        // Update cached aggregates
        // ---------------------------------------------------------------------
        //
        // Instead of recomputing balances and monthly totals on every query,
        // we maintain encrypted aggregates in storage, exactly like the
        // FHECounter example maintains its `_count` state.
        //
        // This guarantees that:
        // - Aggregated ciphertext handles live in contract storage.
        // - ACL permissions (FHE.allowThis / FHE.allow) are applied when the
        //   aggregates are updated and thus persist for later decryption.
        //
        // NOTE: FHE.add / FHE.sub gracefully handle the "zero-handle"
        //       uninitialized values, so we don't need explicit initialization.

        // 1) Net balance: income - expenses
        euint32 balance = _balances[msg.sender];
        if (isIncome) {
            balance = FHE.add(balance, amount);
        } else {
            balance = FHE.sub(balance, amount);
        }
        _balances[msg.sender] = balance;

        // Grant ACL for the updated balance so the account owner can decrypt it.
        FHE.allowThis(balance);
        FHE.allow(balance, msg.sender);

        // 2) Monthly income / expense totals for the given yearMonth
        euint32 incomeTotal = _monthlyIncomeTotals[msg.sender][yearMonth];
        euint32 expenseTotal = _monthlyExpenseTotals[msg.sender][yearMonth];

        if (isIncome) {
            incomeTotal = FHE.add(incomeTotal, amount);
            _monthlyIncomeTotals[msg.sender][yearMonth] = incomeTotal;

            // ACL for monthly income total
            FHE.allowThis(incomeTotal);
            FHE.allow(incomeTotal, msg.sender);
        } else {
            expenseTotal = FHE.add(expenseTotal, amount);
            _monthlyExpenseTotals[msg.sender][yearMonth] = expenseTotal;

            // ACL for monthly expense total
            FHE.allowThis(expenseTotal);
            FHE.allow(expenseTotal, msg.sender);
        }
    }

    /// @notice Returns the number of encrypted records stored for a given account.
    /// @param account The address whose record count is requested.
    /// @return count Number of encrypted records associated with `account`.
    function getRecordCount(address account) external view returns (uint256 count) {
        return _records[account].length;
    }

    /// @notice Returns the caller's encrypted net balance (income - expenses).
    /// @dev The returned value is an `euint32` ciphertext handle (bytes32).
    ///      The handle is stored in contract state and has ACL configured in
    ///      `addRecord()` so the caller can decrypt it locally with the Relayer SDK.
    function getEncryptedBalance() external view returns (euint32) {
        return _balances[msg.sender];
    }

    /// @notice Returns the encrypted net balance (income - expenses) for any account.
    /// @dev The result remains encrypted; only the account owner (with Relayer SDK + key)
    ///      can decrypt it thanks to ACL configured when records were added.
    /// @param account The address whose encrypted balance is requested.
    function getEncryptedBalanceFor(
        address account
    ) external view returns (euint32) {
        return _balances[account];
    }

    /// @notice Returns the caller's encrypted monthly income and expense totals.
    /// @dev Both values are encrypted `euint32`. Decrypt them locally using the
    ///      Relayer SDK and the FHEVM `userDecrypt` API.
    /// @param yearMonth Year and month encoded as YYYYMM.
    /// @return encryptedIncome Encrypted sum of all income records for that month.
    /// @return encryptedExpense Encrypted sum of all expense records for that month.
    function getEncryptedMonthlyTotals(
        uint32 yearMonth
    )
        external
        view
        returns (euint32 encryptedIncome, euint32 encryptedExpense)
    {
        return (
            _monthlyIncomeTotals[msg.sender][yearMonth],
            _monthlyExpenseTotals[msg.sender][yearMonth]
        );
    }

    /// @notice Returns encrypted monthly income and expense totals for any account.
    /// @param account   Address whose monthly totals are requested.
    /// @param yearMonth Year and month encoded as YYYYMM.
    /// @return encryptedIncome Encrypted sum of all income records for that month.
    /// @return encryptedExpense Encrypted sum of all expense records for that month.
    function getEncryptedMonthlyTotalsFor(
        address account,
        uint32 yearMonth
    )
        external
        view
        returns (euint32 encryptedIncome, euint32 encryptedExpense)
    {
        return (
            _monthlyIncomeTotals[account][yearMonth],
            _monthlyExpenseTotals[account][yearMonth]
        );
    }

    // -------------------------------------------------------------------------
    // NOTE: `_computeBalance` and `_computeMonthlyTotals` are no longer used.
    // Aggregates are now maintained incrementally in `addRecord()` to guarantee
    // that ACL permissions are applied once and persist across function calls.
    // The functions are kept here for documentation purposes only.
    // -------------------------------------------------------------------------

    /// @dev (Deprecated) Kept for reference: previous on-the-fly computation
    ///      of net balance fully in the encrypted domain.
    function _computeBalance(address account) private returns (euint32 balance) {
        EncryptedRecord[] storage list = _records[account];

        for (uint256 i = 0; i < list.length; ++i) {
            EncryptedRecord storage rec = list[i];
            if (rec.isIncome) {
                balance = FHE.add(balance, rec.amount);
            } else {
                balance = FHE.sub(balance, rec.amount);
            }
        }

        return balance;
    }

    /// @dev (Deprecated) Kept for reference: previous on-the-fly computation
    ///      of monthly income and expense totals in the encrypted domain.
    function _computeMonthlyTotals(
        address account,
        uint32 yearMonth
    ) private returns (euint32 income, euint32 expense) {
        EncryptedRecord[] storage list = _records[account];

        for (uint256 i = 0; i < list.length; ++i) {
            EncryptedRecord storage rec = list[i];
            if (rec.yearMonth != yearMonth) {
                continue;
            }
            if (rec.isIncome) {
                income = FHE.add(income, rec.amount);
            } else {
                expense = FHE.add(expense, rec.amount);
            }
        }

        return (income, expense);
    }
}

// Contract optimization completed



import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";
import type { FinancialRecords, FinancialRecords__factory } from "../types";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory(
    "FinancialRecords"
  )) as FinancialRecords__factory;
  const ledger = (await factory.deploy()) as FinancialRecords;
  const ledgerAddress = await ledger.getAddress();

  return { ledger, ledgerAddress };
}

describe("FinancialRecords", function () {
  let signers: Signers;
  let ledger: FinancialRecords;
  let ledgerAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = {
      deployer: ethSigners[0],
      alice: ethSigners[1],
      bob: ethSigners[2],
    };
  });

  beforeEach(async function () {
    // Check whether the tests are running against an FHEVM mock environment
    if (!fhevm.isMock) {
      console.warn(
        `This hardhat test suite cannot run on Sepolia Testnet (FHEVM mock only).`
      );
      this.skip();
    }

    ({ ledger, ledgerAddress } = await deployFixture());
  });

  it("encrypted balance should be uninitialized (ZeroHash) for a new user", async function () {
    const encryptedBalance = await ledger.connect(signers.alice).getEncryptedBalance();

    // As in FHECounter, initial encrypted value is bytes32(0) meaning "uninitialized".
    expect(encryptedBalance).to.eq(ethers.ZeroHash);
  });

  it("should correctly compute balance after a single income record", async function () {
    const clearAmount = 50;
    const yearMonth = 202501;

    const encryptedAmount = await fhevm
      .createEncryptedInput(ledgerAddress, signers.alice.address)
      .add32(clearAmount)
      .encrypt();

    const tx = await ledger
      .connect(signers.alice)
      .addRecord(
        encryptedAmount.handles[0],
        encryptedAmount.inputProof,
        true,
        yearMonth
      );
    await tx.wait();

    const encryptedBalance = await ledger.connect(signers.alice).getEncryptedBalance();

    const clearBalance = await fhevm.userDecryptEuint(
      FhevmType.euint32,
      encryptedBalance,
      ledgerAddress,
      signers.alice
    );

    expect(clearBalance).to.eq(clearAmount);
  });

  it("should correctly compute balance with income and expense", async function () {
    const income = 100;
    const expense = 30;
    const yearMonth = 202501;

    // Income
    const encIncome = await fhevm
      .createEncryptedInput(ledgerAddress, signers.alice.address)
      .add32(income)
      .encrypt();
    let tx = await ledger
      .connect(signers.alice)
      .addRecord(
        encIncome.handles[0],
        encIncome.inputProof,
        true,
        yearMonth
      );
    await tx.wait();

    // Expense
    const encExpense = await fhevm
      .createEncryptedInput(ledgerAddress, signers.alice.address)
      .add32(expense)
      .encrypt();
    tx = await ledger
      .connect(signers.alice)
      .addRecord(
        encExpense.handles[0],
        encExpense.inputProof,
        false,
        yearMonth
      );
    await tx.wait();

    const encryptedBalance = await ledger.connect(signers.alice).getEncryptedBalance();
    const clearBalance = await fhevm.userDecryptEuint(
      FhevmType.euint32,
      encryptedBalance,
      ledgerAddress,
      signers.alice
    );

    expect(clearBalance).to.eq(income - expense);
  });

  it("should compute monthly income and expense totals", async function () {
    const yearMonth = 202501;
    const otherMonth = 202502;

    // Month 2025-01: income 100, expense 40
    const encIncomeJan = await fhevm
      .createEncryptedInput(ledgerAddress, signers.alice.address)
      .add32(100)
      .encrypt();
    let tx = await ledger
      .connect(signers.alice)
      .addRecord(
        encIncomeJan.handles[0],
        encIncomeJan.inputProof,
        true,
        yearMonth
      );
    await tx.wait();

    const encExpenseJan = await fhevm
      .createEncryptedInput(ledgerAddress, signers.alice.address)
      .add32(40)
      .encrypt();
    tx = await ledger
      .connect(signers.alice)
      .addRecord(
        encExpenseJan.handles[0],
        encExpenseJan.inputProof,
        false,
        yearMonth
      );
    await tx.wait();

    // Another month 2025-02: income 200 (should not affect January stats)
    const encIncomeFeb = await fhevm
      .createEncryptedInput(ledgerAddress, signers.alice.address)
      .add32(200)
      .encrypt();
    tx = await ledger
      .connect(signers.alice)
      .addRecord(
        encIncomeFeb.handles[0],
        encIncomeFeb.inputProof,
        true,
        otherMonth
      );
    await tx.wait();

    const [encryptedIncomeJan, encryptedExpenseJan] =
      await ledger.connect(signers.alice).getEncryptedMonthlyTotals(yearMonth);

    const clearIncomeJan = encryptedIncomeJan === ethers.ZeroHash
      ? 0
      : await fhevm.userDecryptEuint(
          FhevmType.euint32,
          encryptedIncomeJan,
          ledgerAddress,
          signers.alice
        );

    const clearExpenseJan = encryptedExpenseJan === ethers.ZeroHash
      ? 0
      : await fhevm.userDecryptEuint(
          FhevmType.euint32,
          encryptedExpenseJan,
          ledgerAddress,
          signers.alice
        );

    expect(clearIncomeJan).to.eq(100);
    expect(clearExpenseJan).to.eq(40);
  });
});

// Test suite enhanced



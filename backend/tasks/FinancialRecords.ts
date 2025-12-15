import { FhevmType } from "@fhevm/hardhat-plugin";
import { task } from "hardhat/config";
import type { TaskArguments } from "hardhat/types";

/**
 * Tutorial: Deploy and Interact Locally (--network localhost)
 * ===========================================================
 *
 * 1. From a separate terminal window:
 *
 *   npx hardhat node
 *
 * 2. Deploy the FinancialRecords contract
 *
 *   npx hardhat --network localhost deploy
 *
 * 3. Interact with the FinancialRecords contract
 *
 *   npx hardhat --network localhost task:decrypt-balance
 *   npx hardhat --network localhost task:add-record --value 50 --isIncome true --yearMonth 202501
 *   npx hardhat --network localhost task:decrypt-balance
 *
 *
 * Tutorial: Deploy and Interact on Sepolia (--network sepolia)
 * ===========================================================
 *
 * 1. Deploy the FinancialRecords contract
 *
 *   npx hardhat --network sepolia deploy
 *
 * 2. Interact with the FinancialRecords contract
 *
 *   npx hardhat --network sepolia task:decrypt-balance
 *   npx hardhat --network sepolia task:add-record --value 50 --isIncome true --yearMonth 202501
 *   npx hardhat --network sepolia task:decrypt-balance
 */

/**
 * Print the deployed FinancialRecords address for the current network.
 *
 * Example:
 *   - npx hardhat --network localhost task:ledger-address
 *   - npx hardhat --network sepolia task:ledger-address
 */
task(
  "task:ledger-address",
  "Prints the FinancialRecords contract address"
).setAction(async function (_taskArguments: TaskArguments, hre) {
  const { deployments } = hre;

  const deployment = await deployments.get("FinancialRecords");

  console.log("FinancialRecords address is " + deployment.address);
});

/**
 * Decrypt current net balance for the first signer.
 *
 * Example:
 *   - npx hardhat --network localhost task:decrypt-balance
 *   - npx hardhat --network sepolia task:decrypt-balance
 */
task(
  "task:decrypt-balance",
  "Calls getEncryptedBalance() and decrypts the result for the first signer"
)
  .addOptionalParam(
    "address",
    "Optionally specify the FinancialRecords contract address"
  )
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;

    await fhevm.initializeCLIApi();

    const deployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("FinancialRecords");
    console.log(`FinancialRecords: ${deployment.address}`);

    const signers = await ethers.getSigners();

    const ledger = await ethers.getContractAt(
      "FinancialRecords",
      deployment.address
    );

    const encryptedBalance = await ledger
      .connect(signers[0])
      .getEncryptedBalance();

    if (encryptedBalance === ethers.ZeroHash) {
      console.log(`Encrypted balance: ${encryptedBalance}`);
      console.log("Clear balance    : 0");
      return;
    }

    const clearBalance = await fhevm.userDecryptEuint(
      FhevmType.euint32,
      encryptedBalance,
      deployment.address,
      signers[0]
    );

    console.log(`Encrypted balance: ${encryptedBalance}`);
    console.log(`Clear balance    : ${clearBalance}`);
  });

/**
 * Add a single encrypted income or expense record.
 *
 * Examples:
 *   - npx hardhat --network localhost task:add-record --value 50 --isIncome true --yearMonth 202501
 *   - npx hardhat --network localhost task:add-record --value 20 --isIncome false --yearMonth 202501
 */
task(
  "task:add-record",
  "Calls addRecord() of FinancialRecords with an encrypted amount"
)
  .addOptionalParam(
    "address",
    "Optionally specify the FinancialRecords contract address"
  )
  .addParam("value", "The clear amount to encrypt (positive integer)")
  .addParam(
    "isIncome",
    "Whether the record is income (true) or expense (false)"
  )
  .addParam(
    "yearMonth",
    "Year-month encoded as YYYYMM, for example 202501 for 2025-01"
  )
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;

    const value = parseInt(taskArguments.value);
    if (!Number.isInteger(value) || value <= 0) {
      throw new Error(`Argument --value must be a positive integer`);
    }

    const isIncome =
      String(taskArguments.isIncome).toLowerCase() === "true" ? true : false;

    const yearMonth = parseInt(taskArguments.yearMonth);
    if (!Number.isInteger(yearMonth) || yearMonth <= 0) {
      throw new Error(`Argument --yearMonth must be a positive integer (YYYYMM)`);
    }

    await fhevm.initializeCLIApi();

    const deployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("FinancialRecords");
    console.log(`FinancialRecords: ${deployment.address}`);

    const signers = await ethers.getSigners();
    const signer = signers[0];

    const ledger = await ethers.getContractAt(
      "FinancialRecords",
      deployment.address
    );

    // Encrypt the clear value as euint32
    const encryptedValue = await fhevm
      .createEncryptedInput(deployment.address, signer.address)
      .add32(value)
      .encrypt();

    const tx = await ledger
      .connect(signer)
      .addRecord(
        encryptedValue.handles[0],
        encryptedValue.inputProof,
        isIncome,
        yearMonth
      );

    console.log(`Wait for tx:${tx.hash}...`);
    const receipt = await tx.wait();
    console.log(`tx:${tx.hash} status=${receipt?.status}`);
    console.log(
      `FinancialRecords addRecord(value=${value}, isIncome=${isIncome}, yearMonth=${yearMonth}) succeeded!`
    );
  });

/**
 * Decrypt monthly income and expense totals for the first signer.
 *
 * Example:
 *   - npx hardhat --network localhost task:decrypt-monthly --yearMonth 202501
 */
task(
  "task:decrypt-monthly",
  "Calls getEncryptedMonthlyTotals() and decrypts income/expense for the first signer"
)
  .addOptionalParam(
    "address",
    "Optionally specify the FinancialRecords contract address"
  )
  .addParam(
    "yearMonth",
    "Year-month encoded as YYYYMM, for example 202501 for 2025-01"
  )
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;

    const yearMonth = parseInt(taskArguments.yearMonth);
    if (!Number.isInteger(yearMonth) || yearMonth <= 0) {
      throw new Error(`Argument --yearMonth must be a positive integer (YYYYMM)`);
    }

    await fhevm.initializeCLIApi();

    const deployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("FinancialRecords");
    console.log(`FinancialRecords: ${deployment.address}`);

    const signers = await ethers.getSigners();
    const signer = signers[0];

    const ledger = await ethers.getContractAt(
      "FinancialRecords",
      deployment.address
    );

    const [encryptedIncome, encryptedExpense] = await ledger
      .connect(signer)
      .getEncryptedMonthlyTotals(yearMonth);

    console.log(
      `Encrypted monthly income handle : ${encryptedIncome.toString()}`
    );
    console.log(
      `Encrypted monthly expense handle: ${encryptedExpense.toString()}`
    );

    if (
      encryptedIncome === ethers.ZeroHash &&
      encryptedExpense === ethers.ZeroHash
    ) {
      console.log("No records for this month. Totals are 0 / 0.");
      return;
    }

    let clearIncome = 0;
    let clearExpense = 0;

    if (encryptedIncome !== ethers.ZeroHash) {
      clearIncome = await fhevm.userDecryptEuint(
        FhevmType.euint32,
        encryptedIncome,
        deployment.address,
        signer
      );
    }

    if (encryptedExpense !== ethers.ZeroHash) {
      clearExpense = await fhevm.userDecryptEuint(
        FhevmType.euint32,
        encryptedExpense,
        deployment.address,
        signer
      );
    }

    console.log(`Clear monthly income : ${clearIncome}`);
    console.log(`Clear monthly expense: ${clearExpense}`);
  });

// Hardhat tasks improved



import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";

const CONTRACT_NAME = "FinancialRecords";

// <root>/FinancialRecords/backend
const rel = "../backend";

// <root>/FinancialRecords/frontend/abi
const outdir = path.resolve("./abi");

if (!fs.existsSync(outdir)) {
  fs.mkdirSync(outdir);
}

const dir = path.resolve(rel);
const dirname = path.basename(dir);

const line =
  "\n===================================================================\n";

if (!fs.existsSync(dir)) {
  console.error(
    `${line}Unable to locate ${rel}. Expecting <root>/FinancialRecords/${dirname}${line}`
  );
  process.exit(1);
}

if (!fs.existsSync(outdir)) {
  console.error(`${line}Unable to locate ${outdir}.${line}`);
  process.exit(1);
}

const deploymentsDir = path.join(dir, "deployments");

function deployOnHardhatNode() {
  if (process.platform === "win32") {
    // Not supported on Windows
    return;
  }
  try {
    execSync(`./deploy-hardhat-node.sh`, {
      cwd: path.resolve("./scripts"),
      stdio: "inherit",
    });
  } catch (e) {
    console.error(`${line}Script execution failed: ${e}${line}`);
    process.exit(1);
  }
}

function readDeployment(chainName, contractName) {
  const chainDeploymentDir = path.join(deploymentsDir, chainName);

  // Check if deployment directory exists
  if (!fs.existsSync(chainDeploymentDir)) {
    return undefined;
  }

  // Read chainId from .chainId file
  const chainIdFile = path.join(chainDeploymentDir, ".chainId");
  let chainId;
  if (fs.existsSync(chainIdFile)) {
    try {
      chainId = parseInt(fs.readFileSync(chainIdFile, "utf-8").trim(), 10);
    } catch (e) {
      console.log(`Skipping ${chainName} - error reading .chainId file: ${e.message}`);
      return undefined;
    }
  } else {
    console.log(`Skipping ${chainName} - .chainId file not found`);
    return undefined;
  }

  // Check if contract deployment file exists
  const contractFile = path.join(chainDeploymentDir, `${contractName}.json`);
  if (!fs.existsSync(contractFile)) {
    console.log(`Skipping ${chainName} (${chainId}) - contract file not found`);
    return undefined;
  }

  // Read and parse deployment file
  try {
    const jsonString = fs.readFileSync(contractFile, "utf-8");
    const obj = JSON.parse(jsonString);
    obj.chainId = chainId;
    obj.chainName = chainName;
    console.log(`Found deployment on ${chainName} (${chainId}): ${obj.address}`);
    return obj;
  } catch (e) {
    console.log(`Skipping ${chainName} (${chainId}) - error reading deployment: ${e.message}`);
    return undefined;
  }
}

// Network name to chain name mapping (for display purposes)
const networkNameMap = {
  "hardhat": "hardhat",
  "localhost": "hardhat",
  "anvil": "hardhat",
  "sepolia": "sepolia",
};

function getChainDisplayName(chainName) {
  return networkNameMap[chainName] || chainName;
}

// Auto-deploy on localhost if needed (Linux/Mac only)
if (process.platform !== "win32") {
  const localhostDir = path.join(deploymentsDir, "localhost");
  if (!fs.existsSync(localhostDir)) {
    console.log("Attempting to auto-deploy on localhost...");
    deployOnHardhatNode();
  }
}

// Scan all deployment directories and collect existing deployments
const deployments = [];
if (fs.existsSync(deploymentsDir)) {
  const networkDirs = fs.readdirSync(deploymentsDir, { withFileTypes: true })
    .filter(dirent => dirent.isDirectory())
    .map(dirent => dirent.name);

  for (const networkName of networkDirs) {
    const deployment = readDeployment(networkName, CONTRACT_NAME);
    if (deployment) {
      deployments.push(deployment);
    }
  }
}

if (deployments.length === 0) {
  console.warn(
    `${line}Warning: No deployments found. Please deploy the contract first.${line}`
  );
  process.exit(1);
}

// Get ABI from the first available deployment
let contractABI = deployments[0].abi;

// Verify ABI consistency across all deployments
if (deployments.length > 1) {
  const firstABI = JSON.stringify(deployments[0].abi);
  for (let i = 1; i < deployments.length; i++) {
    const currentABI = JSON.stringify(deployments[i].abi);
    if (firstABI !== currentABI) {
      console.warn(
        `${line}Warning: Deployments have different ABIs. Using ABI from ${deployments[0].chainName}.${line}`
      );
      break;
    }
  }
}

// Prepare addresses object - only include existing deployments
const addresses = {};
for (const deployment of deployments) {
  addresses[deployment.chainId.toString()] = {
    address: deployment.address,
    chainId: deployment.chainId,
    chainName: getChainDisplayName(deployment.chainName)
  };
}

const tsCode = `
/*
  This file is auto-generated.
  Command: 'npm run genabi'
*/
export const ${CONTRACT_NAME}ABI = ${JSON.stringify(
  { abi: contractABI },
  null,
  2
)} as const;
`;

const tsAddresses = `
/*
  This file is auto-generated.
  Command: 'npm run genabi'
*/
export const ${CONTRACT_NAME}Addresses = ${JSON.stringify(addresses, null, 2)} as const;
`;

console.log(`Generated ${path.join(outdir, `${CONTRACT_NAME}ABI.ts`)}`);
console.log(`Generated ${path.join(outdir, `${CONTRACT_NAME}Addresses.ts`)}`);

fs.writeFileSync(path.join(outdir, `${CONTRACT_NAME}ABI.ts`), tsCode, "utf-8");
fs.writeFileSync(
  path.join(outdir, `${CONTRACT_NAME}Addresses.ts`),
  tsAddresses,
  "utf-8"
);




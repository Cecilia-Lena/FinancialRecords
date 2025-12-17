import * as fs from "fs";
import * as path from "path";

const CONTRACT_NAME = "FinancialRecords";

const backendDirRel = "../backend";
const backendDir = path.resolve(backendDirRel);
const outdir = path.resolve("./abi");
const line = "\n===================================================================\n";

fs.mkdirSync(outdir, { recursive: true });

if (!fs.existsSync(backendDir)) {
  console.error(`${line}Unable to locate ${backendDirRel}.${line}`);
  process.exit(1);
}

const deploymentsDir = path.join(backendDir, "deployments");

function readDeployment(chainName, contractName) {
  const chainDeploymentDir = path.join(deploymentsDir, chainName);

  if (!fs.existsSync(chainDeploymentDir)) {
    return undefined;
  }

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

  const contractFile = path.join(chainDeploymentDir, `${contractName}.json`);
  if (!fs.existsSync(contractFile)) {
    console.log(`Skipping ${chainName} (${chainId}) - contract file not found`);
    return undefined;
  }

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

const networkNameMap = {
  "hardhat": "hardhat",
  "localhost": "hardhat",
  "anvil": "hardhat",
  "sepolia": "sepolia",
};

function getChainDisplayName(chainName) {
  return networkNameMap[chainName] || chainName;
}

const deployments = [];
if (!fs.existsSync(deploymentsDir)) {
  console.log("No deployments directory found. Skipping ABI generation.");
  process.exit(0);
}

const networkDirs = fs.readdirSync(deploymentsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

for (const networkName of networkDirs) {
  const deployment = readDeployment(networkName, CONTRACT_NAME);
  if (deployment) deployments.push(deployment);
}

if (deployments.length === 0) {
  console.log("No deployments found. Skipping ABI generation.");
  process.exit(0);
}

const contractABI = deployments[0]?.abi;
if (!contractABI) {
  console.log("Deployment ABI not found. Skipping ABI generation.");
  process.exit(0);
}

if (deployments.length > 1) {
  const firstABI = JSON.stringify(contractABI);
  for (let i = 1; i < deployments.length; i++) {
    const currentABI = JSON.stringify(deployments[i]?.abi ?? null);
    if (firstABI !== currentABI) {
      console.log(`Deployments have different ABIs. Using ABI from ${deployments[0].chainName}.`);
      break;
    }
  }
}

const addresses = {};
for (const deployment of deployments) {
  const key = deployment.chainId?.toString?.();
  if (!key) continue;
  addresses[key] = {
    address: deployment.address,
    chainId: deployment.chainId,
    chainName: getChainDisplayName(deployment.chainName),
  };
}

const abiOutPath = path.join(outdir, `${CONTRACT_NAME}ABI.ts`);
const addressesOutPath = path.join(outdir, `${CONTRACT_NAME}Addresses.ts`);

const tsCode = `export const ${CONTRACT_NAME}ABI = ${JSON.stringify({ abi: contractABI }, null, 2)} as const;\n`;
const tsAddresses = `export const ${CONTRACT_NAME}Addresses = ${JSON.stringify(addresses, null, 2)} as const;\n`;

console.log(`Generated ${abiOutPath}`);
console.log(`Generated ${addressesOutPath}`);

fs.writeFileSync(abiOutPath, tsCode, "utf-8");
fs.writeFileSync(addressesOutPath, tsAddresses, "utf-8");

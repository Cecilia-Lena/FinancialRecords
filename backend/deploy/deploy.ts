import type { DeployFunction } from "hardhat-deploy/types";
import type { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const deployedFinancialRecords = await deploy("FinancialRecords", {
    from: deployer,
    log: true,
    waitConfirmations: 1,
  });

  console.log(`FinancialRecords contract:`, deployedFinancialRecords.address);
};

export default func;
func.id = "deploy_financial_records"; // id required to prevent reexecution
func.tags = ["FinancialRecords"];

// Deployment script updated



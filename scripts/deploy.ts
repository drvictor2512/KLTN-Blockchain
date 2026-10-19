import { network } from "hardhat";
import { mkdir, writeFile } from "node:fs/promises";
import { assertDedicatedTestnetWallet } from "./amoy-safety.js";

const connection = await network.create();
try {
  const { ethers } = connection;
  const chain = await ethers.provider.getNetwork();
  const isAmoy = chain.chainId === 80002n;
  const isLocal = chain.chainId === 31337n;
  if (!isAmoy && !isLocal)
    throw new Error(
      "This deployment script only permits Amoy or local development, never mainnet.",
    );
  const [signer] = await ethers.getSigners();
  if (!signer) throw new Error("No deployment wallet configured.");
  if (isAmoy) {
    assertDedicatedTestnetWallet(signer.address);
    if (process.env.AMOY_DEPLOY_CONFIRM !== "true") {
      throw new Error(
        "Run npm run check:amoy first, then set AMOY_DEPLOY_CONFIRM=true to authorize deployment.",
      );
    }
    if ((await ethers.provider.getBalance(signer.address)) === 0n) {
      throw new Error("The deployment wallet needs test POL.");
    }
    if (process.env.AMOY_REGISTRY_ADDRESS?.trim()) {
      throw new Error(
        "AMOY_REGISTRY_ADDRESS is already set. Use check:amoy to inspect the existing deployment instead of deploying twice.",
      );
    }
  }
  const registry = await ethers.deployContract("ContractRegistry");
  const transaction = registry.deploymentTransaction();
  if (!transaction) throw new Error("Missing deployment transaction.");
  const address = await registry.getAddress();
  console.log(
    "Deployment submitted. Check this transaction before retrying:",
    transaction.hash,
  );
  console.log("Predicted registry address:", address);
  const receipt = await transaction.wait(isAmoy ? 3 : 1, 180_000);
  if (!receipt || receipt.status !== 1)
    throw new Error("Deployment has not been confirmed successfully.");
  if ((await registry.getBatchCount()) !== 0n)
    throw new Error("Unexpected initial registry state.");
  const deploymentId = `contract-registry-${chain.chainId}-${address.toLowerCase()}-${receipt.blockNumber}`;
  const record = {
    chainId: chain.chainId.toString(),
    networkKey: isAmoy ? "polygon-amoy" : "local",
    contractAddress: address,
    deploymentId,
    deploymentBlock: receipt.blockNumber,
    txHash: transaction.hash,
    executorAddress: signer.address,
    confirmedAt: new Date().toISOString(),
  };
  await mkdir("deployments", { recursive: true });
  await writeFile(
    `deployments/${chain.chainId}-${address}-${receipt.blockNumber}.json`,
    `${JSON.stringify(record, null, 2)}\n`,
    { flag: "wx" },
  );
  console.log(
    "Backend configuration (merge into its existing .env; keep database/auth settings):",
  );
  console.log(
    `BLOCKCHAIN_RPC_URL=${isAmoy ? "<copy AMOY_RPC_URL from your local .env>" : "http://127.0.0.1:8545"}`,
  );
  console.log(`CONTRACT_ADDRESS=${address}`);
  console.log(`BLOCKCHAIN_CHAIN_ID=${chain.chainId}`);
  console.log(`BLOCKCHAIN_NETWORK_KEY=${record.networkKey}`);
  console.log(`BLOCKCHAIN_DEPLOYMENT_ID=${deploymentId}`);
  console.log(`BLOCKCHAIN_DEPLOYMENT_BLOCK=${receipt.blockNumber}`);
  console.log(`BLOCKCHAIN_REQUIRED_CONFIRMATIONS=${isAmoy ? 3 : 1}`);
  console.log(
    "Set BLOCKCHAIN_PRIVATE_KEY locally to the same dedicated testnet key. Never paste it into chat or commit it.",
  );
} finally {
  await connection.close();
}

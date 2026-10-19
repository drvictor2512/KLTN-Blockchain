import { network } from "hardhat";
import { assertDedicatedTestnetWallet } from "./amoy-safety.js";

const connection = await network.create();
try {
  const { ethers } = connection;
  const chain = await ethers.provider.getNetwork();
  if (chain.chainId !== 80002n)
    throw new Error("Expected Polygon Amoy (chain ID 80002).");
  const [signer] = await ethers.getSigners();
  if (!signer) throw new Error("Configure AMOY_PRIVATE_KEY in .env first.");
  assertDedicatedTestnetWallet(signer.address);
  const balance = await ethers.provider.getBalance(signer.address);
  console.log("Network: Polygon Amoy (80002)");
  console.log("Wallet:", signer.address);
  console.log("Balance (test POL):", ethers.formatEther(balance));
  if (balance === 0n)
    throw new Error(
      "This wallet needs test POL from an Amoy faucet before deployment.",
    );
  const registryAddress = process.env.AMOY_REGISTRY_ADDRESS?.trim();
  if (registryAddress) {
    if ((await ethers.provider.getCode(registryAddress)) === "0x") {
      throw new Error("No contract exists at AMOY_REGISTRY_ADDRESS on Amoy.");
    }
    const registry = await ethers.getContractAt(
      "ContractRegistry",
      registryAddress,
    );
    console.log("Registry:", registryAddress);
    console.log(
      "Anchored batches:",
      (await registry.getBatchCount()).toString(),
    );
  }
  console.log("Read-only readiness check passed. No transaction was sent.");
} finally {
  await connection.close();
}

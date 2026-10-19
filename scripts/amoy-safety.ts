import { HDNodeWallet, getAddress } from "ethers";

export function assertDedicatedTestnetWallet(address: string): void {
  const normalized = getAddress(address);
  for (let index = 0; index < 20; index++) {
    const developmentWallet = HDNodeWallet.fromPhrase(
      "test test test test test test test test test test test junk",
      undefined,
      `m/44'/60'/0'/0/${index}`,
    );
    if (developmentWallet.address === normalized) {
      throw new Error(
        "Do not use a publicly known Hardhat development wallet on Amoy. Configure AMOY_PRIVATE_KEY with a dedicated testnet wallet.",
      );
    }
  }
}

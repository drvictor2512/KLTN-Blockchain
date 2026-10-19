import { expect } from "chai";
import { Wallet } from "ethers";
import { assertDedicatedTestnetWallet } from "../scripts/amoy-safety.js";

describe("Amoy deployment safety", function () {
  it("rejects the default Hardhat deployer", function () {
    expect(() =>
      assertDedicatedTestnetWallet(
        "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      ),
    ).to.throw("Hardhat development wallet");
  });
  it("rejects the second Hardhat account currently used by the local backend", function () {
    expect(() =>
      assertDedicatedTestnetWallet(
        "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
      ),
    ).to.throw("Hardhat development wallet");
  });
  it("accepts a dedicated random testnet wallet without exposing its key", function () {
    expect(() =>
      assertDedicatedTestnetWallet(Wallet.createRandom().address),
    ).not.to.throw();
  });
});

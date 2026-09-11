import { expect } from "chai";
import { network } from "hardhat";

describe("ContractRegistry", function () {
    async function deployContractRegistry() {
        const { ethers } = await network.connect();
        const contractRegistry =
            await ethers.deployContract("ContractRegistry");

        await contractRegistry.waitForDeployment();

        return { ethers, contractRegistry };
    }
    it("should anchor and retrieve a Merkle Root", async function () {
        const { ethers, contractRegistry } =
            await deployContractRegistry();

        const merkleRoot = ethers.keccak256(
            ethers.toUtf8Bytes("test-merkle-root")
        );

        await contractRegistry.anchorBatch(merkleRoot);

        const batch = await contractRegistry.getBatch(1);

        expect(batch[0]).to.equal(merkleRoot);

        const [signer] = await ethers.getSigners();

        expect(batch[2]).to.equal(signer.address);
    });
    it("should increase batch count", async function () {
        const { ethers, contractRegistry } =
            await deployContractRegistry();

        const root1 = ethers.keccak256(
            ethers.toUtf8Bytes("root-1")
        );

        const root2 = ethers.keccak256(
            ethers.toUtf8Bytes("root-2")
        );

        await contractRegistry.anchorBatch(root1);
        await contractRegistry.anchorBatch(root2);

        expect(await contractRegistry.getBatchCount()).to.equal(2);
    });
});
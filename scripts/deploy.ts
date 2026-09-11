import { network } from "hardhat";

const { ethers } = await network.connect();

const contractRegistry = await ethers.deployContract("ContractRegistry");

await contractRegistry.waitForDeployment();

console.log("ContractRegistry deployed to:", await contractRegistry.getAddress());
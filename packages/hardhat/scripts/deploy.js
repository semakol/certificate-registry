import { writeFile } from "node:fs/promises";
import { ContractFactory } from "ethers";
import { provider, issuer } from "./network.js";
import artifact from "../artifacts/contracts/CertificateRegistry.sol/CertificateRegistry.json" with { type: "json" };
import previous from "../../nextjs/contract.json" with { type: "json" };

const { abi, bytecode } = artifact;
const oldTransaction = await provider.getTransaction(previous.transactionHash);
const code = await provider.getCode(previous.address);

if (code !== "0x" && oldTransaction?.data === bytecode) {
  console.log("Контракт уже развёрнут", previous.address);
} else {
  const factory = new ContractFactory(abi, bytecode, issuer);
  const registry = await factory.deploy();
  await registry.waitForDeployment();

  const address = await registry.getAddress();
  const transactionHash = registry.deploymentTransaction().hash;
  const data = { address, transactionHash, abi };
  await writeFile("../nextjs/contract.json", JSON.stringify(data, null, 2) + "\n");
  console.log("Адрес контракта", address);
}

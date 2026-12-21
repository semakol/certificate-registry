import { network } from "hardhat";
import { checkClient } from "../../nextjs/tests/client.js";

const chain = await network.create("hardhat");
try {
  const contract = await chain.ethers.deployContract("CertificateRegistry");
  await contract.waitForDeployment();
  await checkClient(chain.provider, await contract.getAddress());
} finally {
  await chain.close();
}

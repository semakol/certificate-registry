import { JsonRpcProvider } from "ethers";

export const provider = new JsonRpcProvider("http://127.0.0.1:8545", 31337);
const client = await provider.send("web3_clientVersion", []);
if (!client.toLowerCase().includes("hardhat")) {
  throw new Error("Запустите локальную сеть Hardhat.");
}
export const issuer = await provider.getSigner(0);

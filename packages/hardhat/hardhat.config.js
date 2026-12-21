import { defineConfig } from "hardhat/config";
import ethers from "@nomicfoundation/hardhat-ethers";
import matchers from "@nomicfoundation/hardhat-ethers-chai-matchers";
import mocha from "@nomicfoundation/hardhat-mocha";

export default defineConfig({
  plugins: [ethers, matchers, mocha],
  solidity: {
    version: "0.8.30",
    settings: { optimizer: { enabled: true, runs: 200 }, metadata: { useLiteralContent: true } },
  },
  networks: {
    hardhat: { type: "edr-simulated", chainId: 31337 },
  },
});

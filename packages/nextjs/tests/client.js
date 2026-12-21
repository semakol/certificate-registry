import contractInfo from "../contract.json" with { type: "json" };
import { hashPdf, sample } from "../certificate.js";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { custom } from "viem";
import { hardhat } from "viem/chains";
import { createConfig } from "wagmi";
import {
  connect,
  disconnect,
  readContract,
  simulateContract,
  waitForTransactionReceipt,
  writeContract,
} from "wagmi/actions";
import { injected } from "wagmi/connectors";

async function documentHash(suffix) {
  const name = sample + suffix + ".pdf";
  const bytes = await readFile(new URL("../public/samples/" + name, import.meta.url));
  return hashPdf(new File([bytes], name));
}

export async function checkClient(provider, address) {
  const [account] = await provider.request({ method: "eth_accounts" });
  const requests = [];
  const wallet = Object.assign(new EventEmitter(), {
    isMetaMask: true,
    async request({ method, params }) {
      requests.push(method);
      if (method === "eth_requestAccounts" || method === "eth_accounts") return [account];
      if (method === "wallet_requestPermissions")
        return [
          { parentCapability: "eth_accounts", caveats: [{ type: "restrictReturnedAccounts", value: [account] }] },
        ];
      if (method === "wallet_revokePermissions") return null;
      return provider.request({ method, params: params ?? [] });
    },
  });
  const original = globalThis.window;
  globalThis.window = { ethereum: wallet };
  try {
    const config = createConfig({
      chains: [hardhat],
      connectors: [injected({ target: "metaMask" })],
      multiInjectedProviderDiscovery: false,
      storage: null,
      transports: { [hardhat.id]: custom(provider) },
    });
    const contract = { address, abi: contractInfo.abi };
    const lookup = () => readContract(config, { ...contract, functionName: "lookup", args: [sample] });
    assert.equal((await lookup()).status, 0);
    const { accounts } = await connect(config, { connector: config.connectors[0], chainId: hardhat.id });
    assert.equal(accounts[0].toLowerCase(), account.toLowerCase());
    async function send(functionName, args) {
      const action = { ...contract, functionName, args };
      await simulateContract(config, action);
      const hash = await writeContract(config, action);
      const receipt = await waitForTransactionReceipt(config, { hash });
      assert.equal(receipt.status, "success");
      console.log(functionName, receipt.status);
    }
    const digest = await documentHash("");
    await send("issue", [sample, "Основы технологии блокчейн", digest]);
    const active = await lookup();
    assert.equal(active.digest, digest);
    assert.equal(active.status, 1);
    assert.notEqual(active.digest, await documentHash("-Petrov"));
    await assert.rejects(hashPdf(new File(["text"], "test.pdf")), /не похож/);
    await send("revoke", [sample]);
    assert.equal(requests.filter((method) => method === "eth_sendTransaction").length, 2);
    await disconnect(config);
    assert.equal((await lookup()).status, 2);
    console.log("OK: EIP-1193, issue, SHA-256, mismatch, invalid file, revoke, public lookup");
  } finally {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  }
}

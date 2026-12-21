import { http } from "viem";
import { hardhat } from "viem/chains";
import { createConfig, useReadContract } from "wagmi";
import { injected } from "wagmi/connectors";
import { simulateContract, waitForTransactionReceipt, writeContract } from "wagmi/actions";
import deployment from "./contract.json" with { type: "json" };

export const config = createConfig({
  chains: [hardhat],
  connectors: [injected({ target: "metaMask" })],
  transports: { [hardhat.id]: http("http://127.0.0.1:8545", { retryCount: 1 }) },
  ssr: true,
});

const registry = {
  address: deployment.address,
  abi: deployment.abi,
  chainId: hardhat.id,
};

export function useScaffoldReadContract(functionName, args = [], enabled = true) {
  return useReadContract({
    ...registry,
    functionName,
    args,
    query: { enabled, retry: 1, refetchInterval: 6000 },
  });
}

export async function sendTransaction(functionName, args, setStatus) {
  const call = { ...registry, functionName, args };
  setStatus("Проверяем данные…");
  await simulateContract(config, call);
  setStatus("Подтвердите в MetaMask…");
  const hash = await writeContract(config, call);
  setStatus("Обработка транзакции…");
  const receipt = await waitForTransactionReceipt(config, { hash });
  if (receipt.status !== "success") throw new Error("Транзакция отклонена.");
  return hash;
}

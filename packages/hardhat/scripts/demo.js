import { readFile } from "node:fs/promises";
import { Contract, sha256 } from "ethers";
import { issuer } from "./network.js";
import contract from "../../nextjs/contract.json" with { type: "json" };

const registry = new Contract(contract.address, contract.abi, issuer);

async function addExample(number, course, revoke) {
  const pdf = await readFile("../nextjs/public/samples/" + number + ".pdf");
  const hash = sha256(pdf);
  const record = await registry.lookup(number);

  if (record.status === 0n) {
    const tx = await registry.issue(number, course, hash);
    await tx.wait();
  } else if (record.digest !== hash || record.course !== course) {
    throw new Error("Номер уже занят другим документом " + number);
  }

  if (revoke && record.status !== 2n) {
    const tx = await registry.revoke(number);
    await tx.wait();
  }
  console.log(number, course);
}

await addExample("SE-2026-0143", "Основы технологии блокчейн", false);
await addExample("SE-2026-0088", "Программирование на Solidity", true);

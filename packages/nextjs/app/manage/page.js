"use client";

import { useState } from "react";
import Link from "next/link";
import { hardhat } from "viem/chains";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { useScaffoldReadContract, sendTransaction } from "../../scaffold";
import { badSerial, hashPdf, serialValid } from "../../certificate";
import { FileField, SerialField } from "../Fields";

function Wallet() {
  const { address, chainId } = useAccount();
  const { connectors, connectAsync, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync, isPending: switching } = useSwitchChain();
  const [error, setError] = useState("");

  async function connect() {
    setError("");
    try {
      if (!address) {
        const connector = connectors.find((item) => item.id === "metaMask");
        if (!connector || !(await connector.getProvider())) {
          return setError("Откройте сайт в браузере с MetaMask.");
        }
        await connectAsync({ connector, chainId: hardhat.id });
      } else if (chainId !== hardhat.id) {
        await switchChainAsync({ chainId: hardhat.id });
      } else {
        disconnect();
      }
    } catch {
      setError("Проверьте MetaMask и выберите сеть Hardhat (31337).");
    }
  }

  let label = "Подключить MetaMask";
  if (address) label = "Выбрать Hardhat";
  if (address && chainId === hardhat.id) label = "Отключить " + address.slice(0, 6) + "…" + address.slice(-4);

  return (
    <div>
      <button type="button" className="wallet-btn" onClick={connect} disabled={isPending || switching}>
        {isPending || switching ? "Подключение…" : label}
      </button>
      {error && (
        <p className="wallet-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function Manage() {
  const { address, chainId } = useAccount();
  const [issuing, setIssuing] = useState(true);
  const [number, setNumber] = useState("");
  const [course, setCourse] = useState("");
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");

  const issuer = useScaffoldReadContract("issuer");
  const lookup = useScaffoldReadContract("lookup", [number], serialValid(number));
  const record = lookup.data;
  const connected = address && chainId === hardhat.id;
  const allowed = connected && address.toLowerCase() === issuer.data?.toLowerCase();
  const busy = Boolean(status);

  let conflict = "";
  if (issuer.isError || lookup.isError) conflict = "Реестр недоступен. Проверьте Hardhat.";
  else if (issuing && record && record.status !== 0) conflict = "Номер уже занят.";
  else if (!issuing && record?.status === 0) conflict = "Номер не найден.";
  else if (!issuing && record?.status === 2) conflict = "Сертификат уже отозван.";
  else if (connected && issuer.data && !allowed) conflict = "Выберите аккаунт организации в MetaMask.";

  function reset() {
    setError("");
    setReceipt("");
  }

  function changeMode(issue) {
    if (issue === issuing) return;
    reset();
    setIssuing(issue);
    setNumber("");
    setCourse("");
    setFile(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (!allowed || busy || conflict || receipt) return;
    if (!serialValid(number)) return setError(badSerial);
    if (!record) return setError("Дождитесь проверки номера.");

    reset();
    try {
      if (issuing) {
        const title = course.trim();
        if (!title || new TextEncoder().encode(title).length > 160)
          return setError("Введите название курса до 160 байт.");
        if (!file) return setError("Прикрепите PDF сертификата.");
        setStatus("Читаем PDF…");
        const hash = await hashPdf(file);
        setReceipt(await sendTransaction("issue", [number, title, hash], setStatus));
      } else {
        if (!event.currentTarget.elements.confirmed?.checked) return setError("Подтвердите отзыв.");
        setReceipt(await sendTransaction("revoke", [number], setStatus));
      }
    } catch (err) {
      if (/reject|denied|4001/i.test(err.message)) setError("Подписание отменено в кошельке.");
      else if (/PDF/.test(err.message)) setError(err.message);
      else setError("Не удалось записать данные. Проверьте сеть и аккаунт.");
    } finally {
      setStatus("");
      lookup.refetch();
    }
  }

  return (
    <>
      <div className="switches">
        <button disabled={busy} aria-pressed={issuing} onClick={() => changeMode(true)}>
          Выдача
        </button>
        <button disabled={busy} aria-pressed={!issuing} onClick={() => changeMode(false)}>
          Отзыв
        </button>
      </div>
      <h1>{issuing ? "Выдача сертификата" : "Отзыв сертификата"}</h1>
      {!issuing && <p className="lead">Отзыв нельзя отменить. Номер останется занят.</p>}
      <div className="identity">
        <div>
          Кошелёк организации<code>{issuer.data || "Проверяем адрес…"}</code>
        </div>
      </div>
      <form onSubmit={submit} onChange={reset}>
        <fieldset disabled={busy}>
          {connected && <Wallet />}
          <SerialField value={number} onChange={setNumber} />
          {issuing && (
            <>
              <label className="field">
                Название курса
                <input
                  value={course}
                  placeholder="Основы технологии блокчейн"
                  onChange={(event) => setCourse(event.target.value)}
                />
              </label>
              <FileField
                file={file}
                onChange={(value) => {
                  reset();
                  setFile(value);
                }}
              />
            </>
          )}
          {!issuing && record?.status === 1 && (
            <div className="warning" key={number}>
              <strong>{record.course}</strong>
              <label>
                <input type="checkbox" name="confirmed" required />
                Подтверждаю отзыв сертификата {number}
              </label>
            </div>
          )}
          {!receipt && (conflict || error) && (
            <p role="alert" className="error">
              {conflict || error}
            </p>
          )}
          {!connected && (
            <div className="connect">
              <Wallet />
            </div>
          )}
          {allowed && !receipt && (
            <button className={issuing ? "primary" : "primary danger"} disabled={!!conflict}>
              {status || (issuing ? "Выдать сертификат" : "Отозвать сертификат")}
            </button>
          )}
        </fieldset>
      </form>
      {receipt && (
        <div className="success" role="status">
          <strong>{issuing ? "Сертификат выдан" : "Сертификат отозван"}</strong>
          <code>{receipt}</code>
          <Link className="action-link" href={"/?id=" + number}>
            Проверить {number}
          </Link>
        </div>
      )}
      <div className="links">
        <Link href="/">Проверить сертификат</Link>
      </div>
    </>
  );
}

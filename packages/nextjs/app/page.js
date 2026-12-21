"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useScaffoldReadContract } from "../scaffold";
import { sample, hashPdf, serialValid, badSerial } from "../certificate";
import { SerialField, FileField } from "./Fields";

function date(seconds) {
  return new Date(Number(seconds) * 1000).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function Result({ number, hash }) {
  const { data, isError, refetch } = useScaffoldReadContract("lookup", [number]);
  const [copyText, setCopyText] = useState("Скопировать ссылку");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.origin + "/?id=" + number);
      setCopyText("Ссылка скопирована");
    } catch {
      setCopyText("Не удалось скопировать");
    }
  }

  if (isError) {
    return (
      <section className="result error" role="alert">
        Реестр недоступен. <button onClick={() => refetch()}>Повторить</button>
      </section>
    );
  }
  if (!data)
    return (
      <p className="result" role="status">
        Проверяем запись…
      </p>
    );
  if (data.status === 0)
    return (
      <h2 className="result" role="status">
        Номер не найден
      </h2>
    );

  const revoked = data.status === 2;
  const mismatch = hash && hash !== data.digest;
  let title = "Сертификат действует";
  if (revoked) title = "Сертификат отозван";
  else if (mismatch) title = "Файл не совпадает";
  else if (hash) title = "Подлинность подтверждена";

  return (
    <section className={revoked || mismatch ? "result negative" : "result positive"} aria-live="polite">
      <h2>{title}</h2>
      {!hash && !revoked && <p>Для сверки приложите PDF.</p>}
      <dl>
        <div>
          <dt>Номер</dt>
          <dd>{number}</dd>
        </div>
        <div>
          <dt>Курс</dt>
          <dd>{data.course}</dd>
        </div>
        <div>
          <dt>Дата выдачи</dt>
          <dd>{date(data.issuedAt)}</dd>
        </div>
        {revoked && (
          <div>
            <dt>Дата отзыва</dt>
            <dd>{date(data.revokedAt)}</dd>
          </div>
        )}
        {hash && (
          <div>
            <dt>Проверка PDF</dt>
            <dd>{mismatch ? "Хеши различаются" : "Хеши совпадают"}</dd>
          </div>
        )}
      </dl>
      <details>
        <summary>Хеш SHA-256</summary>В реестре<code>{data.digest}</code>
        {hash && (
          <>
            У выбранного файла<code>{hash}</code>
          </>
        )}
      </details>
      <button className="action-link" onClick={copyLink}>
        {copyText}
      </button>
    </section>
  );
}

function Check() {
  const initial = (useSearchParams().get("id") || "").trim().toUpperCase();
  const [number, setNumber] = useState(initial);
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(serialValid(initial) ? { number: initial } : null);
  const [error, setError] = useState(initial && !serialValid(initial) ? badSerial : "");
  const [busy, setBusy] = useState(false);
  const { data: example } = useScaffoldReadContract("lookup", [sample]);
  const exampleUrl = "/samples/" + sample + ".pdf";

  function reset() {
    setResult(null);
    setError("");
  }

  async function check(useExample = false) {
    reset();
    setBusy(true);
    try {
      let serial = number;
      let pdf = file;
      if (useExample) {
        const response = await fetch(exampleUrl);
        if (!response.ok) throw new Error("Не удалось открыть пример.");
        serial = sample;
        pdf = new File([await response.blob()], sample + ".pdf");
        setNumber(serial);
        setFile(pdf);
      }
      if (!serialValid(serial)) throw new Error(badSerial);
      const hash = pdf ? await hashPdf(pdf) : null;
      setResult({ number: serial, hash });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Проверка сертификата</h1>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          check();
        }}
      >
        <fieldset disabled={busy}>
          <SerialField
            value={number}
            onChange={(value) => {
              reset();
              setNumber(value);
            }}
          />
          <FileField
            optional
            file={file}
            onChange={(value) => {
              reset();
              setFile(value);
            }}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="primary">{busy ? "Читаем PDF…" : "Проверить"}</button>
        </fieldset>
      </form>
      {example?.status === 1 && (
        <div className="examples">
          <button className="action-link" disabled={busy} onClick={() => check(true)}>
            Проверить пример
          </button>
          <a className="action-link" href={exampleUrl} download>
            Скачать PDF
          </a>
        </div>
      )}
      {result && <Result number={result.number} hash={result.hash} />}
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p>Открываем реестр…</p>}>
      <Check />
    </Suspense>
  );
}

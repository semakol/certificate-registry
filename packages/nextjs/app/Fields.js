import { useRef } from "react";
import { sample } from "../certificate";

export function SerialField({ value, onChange }) {
  return (
    <label className="field">
      Номер сертификата
      <span className="serial-wrap">
        <input
          autoComplete="off"
          placeholder={sample}
          value={value}
          onChange={(event) => onChange(event.target.value.trim().toUpperCase())}
        />
      </span>
    </label>
  );
}

export function FileField({ file, onChange, optional }) {
  const input = useRef(null);

  function selectFile(event) {
    const selected = event.target.files[0];
    if (selected) onChange(selected);
    event.target.value = "";
  }

  return (
    <div className="file-row">
      <input ref={input} type="file" accept=".pdf,application/pdf" hidden onChange={selectFile} />
      <button className="attach" type="button" onClick={() => input.current.click()}>
        <span>{file ? file.name : "Прикрепить PDF"}</span>
        {!file && <small>{optional ? "необязательно" : "до 10 МБ"}</small>}
      </button>
      {file && (
        <button type="button" className="clear" onClick={() => onChange(null)}>
          Убрать
        </button>
      )}
    </div>
  );
}

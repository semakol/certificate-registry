import { toHex } from "viem";

export const sample = "SE-2026-0143";
export const badSerial = "Введите от 3 до 32 символов. Допустимы латинские буквы и цифры с дефисами между ними.";

export function serialValid(number) {
  return number.length >= 3 && number.length <= 32 && /^[A-Z0-9]+(-[A-Z0-9]+)*$/.test(number);
}

export async function hashPdf(file) {
  if (file.size > 10 * 1024 * 1024) throw new Error("Выберите PDF размером до 10 МБ.");
  const bytes = await file.arrayBuffer();
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  if (!file.name.toLowerCase().endsWith(".pdf") || header !== "%PDF-") {
    throw new Error("Файл не похож на PDF. Выберите документ в формате PDF.");
  }
  if (!crypto.subtle) throw new Error("Откройте сайт через localhost или HTTPS.");
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return toHex(new Uint8Array(hash));
}

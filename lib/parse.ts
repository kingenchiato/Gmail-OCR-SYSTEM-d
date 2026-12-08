import { round2 } from "./format";
import type { DocType, Line, ParsedDoc, ParsedOk } from "./types";

const KNOWN = new Set([
  "USD",
  "EUR",
  "JPY",
  "HKD",
  "TWD",
  "CNY",
  "GBP",
  "AUD",
  "SGD",
  "KRW",
  "THB",
  "PHP",
  "MYR",
  "IDR",
  "VND",
  "CAD",
  "CHF",
  "NZD",
  "MOP",
  "NTB",
  "NTD",
  "RMB",
  "CNH",
  "EURO",
  "NT$",
  "HK$",
  "US$",
  "S$",
]);

const CURRENCY_AT_START = /^(NT\$|HK\$|US\$|S\$|EURO|RMB|CNH|NTB|NTD|[A-Z]{3})\b\s*(.*)$/i;

function normalizeCurrency(raw: string, aliases: Record<string, string>): { currency: string; aliasApplied: boolean } {
  const key = raw.toUpperCase();
  const mapped = aliases[key];
  if (mapped) return { currency: mapped, aliasApplied: true };
  return { currency: key, aliasApplied: false };
}

function detectType(text: string): DocType | null {
  if (/弊社/.test(text) && /輸出数量/.test(text)) return "company_invoice";
  if (/買取明細/.test(text)) return "hk_purchase";
  if (/INVOICE|香港側インボイス/.test(text)) return "hk_invoice";
  return null;
}

function parseLine(line: string, aliases: Record<string, string>): Line | null {
  let source = line.trim();
  if (!source) return null;
  let handwritten = false;
  const mark = source.match(/^\[(手書き追記|手書き)\]\s*/);
  if (mark) {
    handwritten = true;
    source = source.slice(mark[0].length);
  }
  const matched = source.match(CURRENCY_AT_START);
  if (!matched) return null;
  const rawCurrency = matched[1].toUpperCase();
  if (!KNOWN.has(rawCurrency)) return null;
  const nums = matched[2].match(/[0-9][0-9,]*(?:\.[0-9]+)?/g);
  if (!nums) return null;
  const values = nums.map((token) => Number(token.replace(/,/g, "")));
  if (values.some((value) => Number.isNaN(value))) return null;

  let amount: number;
  let rate: number | null = null;
  let ocrHkd: number | null = null;
  if (values.length === 1) {
    amount = values[0];
  } else if (values.length >= 3) {
    amount = values[0];
    rate = values[1];
    ocrHkd = values[2];
  } else {
    return null;
  }

  const normalized = normalizeCurrency(rawCurrency, aliases);
  let hkd: number | null = null;
  let rowMismatch = false;
  if (rate != null) {
    const calculated = round2(amount * rate);
    if (ocrHkd != null && Math.abs(calculated - ocrHkd) > 0.05) {
      rowMismatch = true;
      hkd = calculated;
    } else {
      hkd = ocrHkd ?? calculated;
    }
  }

  return {
    rawCurrency,
    currency: normalized.currency,
    aliasApplied: normalized.aliasApplied,
    amount,
    rate,
    hkd,
    ocrHkd,
    handwritten,
    rowMismatch,
  };
}

function confidenceFor(lines: Line[], totalMismatch: boolean): number {
  let confidence = 0.96;
  if (lines.some((line) => line.handwritten)) confidence -= 0.07;
  if (lines.some((line) => line.aliasApplied)) confidence -= 0.04;
  if (totalMismatch) confidence -= 0.12;
  if (lines.some((line) => line.rowMismatch)) confidence -= 0.15;
  return Math.round(Math.max(0.4, Math.min(0.99, confidence)) * 100) / 100;
}

export function finalizeParsed(doc: Omit<ParsedOk, "ok" | "computedTotalHkd" | "totalMismatch" | "confidence">): ParsedOk {
  const hasHkd = doc.lines.some((line) => line.hkd != null);
  const computedTotalHkd = hasHkd ? round2(doc.lines.reduce((sum, line) => sum + (line.hkd ?? 0), 0)) : null;
  const totalMismatch =
    doc.statedTotalHkd != null && computedTotalHkd != null && Math.abs(doc.statedTotalHkd - computedTotalHkd) > 0.009;
  return {
    ok: true,
    ...doc,
    computedTotalHkd,
    totalMismatch,
    confidence: confidenceFor(doc.lines, totalMismatch),
  };
}

/** OCRテキストから書類種別・明細・合計を取り出す。金額の確定はレート×数量を優先する。 */
export function parseDocument(text: string, aliases: Record<string, string>): ParsedDoc {
  if (/\[\[OCR_FAIL\]\]/.test(text)) {
    return { ok: false, error: "画像が不鮮明で、通貨・金額・書類番号を読み取れませんでした。" };
  }

  const docType = detectType(text);
  if (!docType) {
    return { ok: false, error: "書類の種類を判別できませんでした。輸出数量、買取明細、インボイスの見出しを確認してください。" };
  }

  const docNumber = text.match(/(?:書類番号|No\.)\s*[:：]?\s*([A-Z]{1,6}(?:-[A-Z0-9]+)+)/i)?.[1] ?? null;
  const date = text.match(/(?:Date|日付)\s*[:：]?\s*(\d{4}-\d{2}-\d{2})/i)?.[1] ?? null;
  const partner = text.match(/取引先\s*[:：]\s*([^\n]+)/)?.[1]?.trim() ?? null;
  const shipmentId = text.match(/Shipment\s*[:：]?\s*(SH-\d{4}-\d+)/i)?.[1] ?? null;
  const totalMatch = text.match(/TOTAL\s*HKD\s*[:：]\s*([0-9][0-9,]*(?:\.[0-9]+)?)/i);
  const statedTotalHkd = totalMatch ? Number(totalMatch[1].replace(/,/g, "")) : null;

  const lines = text
    .split(/\r?\n/)
    .map((line) => parseLine(line, aliases))
    .filter((line): line is Line => line != null);

  if (!docNumber || !date || !partner || !shipmentId) {
    return { ok: false, error: "書類番号、日付、取引先、案件番号のどれかを読み取れませんでした。" };
  }
  if (lines.length === 0) {
    return { ok: false, error: "通貨と金額の行を読み取れませんでした。" };
  }
  if (docType !== "company_invoice" && lines.some((line) => line.rate == null || line.hkd == null)) {
    return { ok: false, error: "レートまたはHKD額がない明細があります。" };
  }

  return finalizeParsed({
    docType,
    docNumber,
    date,
    partner,
    shipmentId,
    lines,
    statedTotalHkd: docType === "company_invoice" ? null : statedTotalHkd,
  });
}

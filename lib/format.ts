import type { DocType, IssueCode, Judgment } from "./types";

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatNumber(n: number, digits: number): string {
  return n.toLocaleString("ja-JP", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatHkd(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return formatNumber(n, 2);
}

export function formatYen(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return `${formatNumber(n, 0)} 円`;
}

export function formatQty(n: number): string {
  const digits = Number.isInteger(n) ? 0 : 2;
  return formatNumber(n, digits);
}

export function formatRate(n: number): string {
  return n.toLocaleString("ja-JP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  });
}

export function formatSigned(n: number, digits = 2): string {
  const body = formatNumber(Math.abs(n), digits);
  if (n > 0) return `+${body}`;
  if (n < 0) return `−${body}`;
  return body;
}

export function formatPercent(n: number): string {
  return `${Math.round(n * 100)}%`;
}

export const DOC_TYPE_LABEL: Record<DocType, string> = {
  company_invoice: "弊社インボイス（輸出数量）",
  hk_purchase: "香港側の買取明細（輸出）",
  hk_invoice: "香港側のインボイス（輸入）",
};

export const DOC_TYPE_SHORT: Record<DocType, string> = {
  company_invoice: "弊社インボイス",
  hk_purchase: "買取明細",
  hk_invoice: "輸入インボイス",
};

export const JUDGMENT_HINT: Record<Judgment, string> = {
  OK: "差額は許容範囲内で、検知事項はありません。",
  要確認: "差額が確認範囲にあるか、表記・数量・合計のどれかに検知があります。",
  NG: "差額が上限を超えています。",
  未完了: "輸出と輸入の書類が揃っていません。",
};

export function statusLabel(status: "extracted" | "duplicate" | "failed"): string {
  if (status === "extracted") return "読取済";
  if (status === "duplicate") return "二重防止";
  return "読取失敗";
}

export function fileKindLabel(kind: "pdf" | "jpg" | "png"): string {
  return kind.toUpperCase();
}

export const ISSUE_LABEL: Record<IssueCode, string> = {
  diff: "差額",
  total: "合計不一致",
  qty: "数量不一致",
  notation: "表記ゆれ",
  handwritten: "手書き",
  low_confidence: "低信頼度",
  missing_company: "弊社分なし",
  incomplete: "書類不足",
};

export function stamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

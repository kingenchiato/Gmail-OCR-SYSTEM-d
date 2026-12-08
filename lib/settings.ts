import type { Settings } from "./types";

export const DEFAULT_ALIAS_TEXT = `NTB=TWD
NTD=TWD
NT$=TWD
RMB=CNY
CNH=CNY
EURO=EUR
HK$=HKD
US$=USD
S$=SGD
`;

export const defaultSettings: Settings = {
  okMaxHkd: 50,
  reviewMaxHkd: 500,
  hkdToJpy: 19.45,
  reviewConfidence: 0.85,
  gmailLabel: "外貨/インボイス",
  notifyEmail: "ops@interbank.example",
  aliasesText: DEFAULT_ALIAS_TEXT,
};

export function parseAliases(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^(.+?)\s*=\s*([A-Za-z]{3})$/);
    if (!match) continue;
    const from = match[1].trim().toUpperCase();
    const to = match[2].trim().toUpperCase();
    if (from !== to) out[from] = to;
  }
  return out;
}

export function validateSettings(settings: Settings): string | null {
  if (!(settings.okMaxHkd >= 0) || Number.isNaN(settings.okMaxHkd)) {
    return "OKの上限は 0 以上の数値にしてください。";
  }
  if (!(settings.reviewMaxHkd >= settings.okMaxHkd) || Number.isNaN(settings.reviewMaxHkd)) {
    return "要確認の上限は、OKの上限以上にしてください。";
  }
  if (!(settings.hkdToJpy > 0) || Number.isNaN(settings.hkdToJpy)) {
    return "円の参考レートは 0 より大きい数値にしてください。";
  }
  if (!(settings.reviewConfidence > 0 && settings.reviewConfidence < 1)) {
    return "目視にする信頼度は、1%から99%の間にしてください。";
  }
  if (!settings.gmailLabel.trim()) return "Gmailのラベルを入力してください。";
  if (!settings.notifyEmail.includes("@")) return "通知先のメールアドレスを確認してください。";
  return null;
}

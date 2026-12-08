export type DocType = "company_invoice" | "hk_purchase" | "hk_invoice";

export type Template = "table" | "loose" | "company" | "photo";

export type FileType = "pdf" | "jpg" | "png";

export type DocStatus = "extracted" | "duplicate" | "failed";

export type Judgment = "OK" | "要確認" | "NG" | "未完了";

export type IssueCode =
  | "diff"
  | "total"
  | "qty"
  | "notation"
  | "handwritten"
  | "low_confidence"
  | "missing_company"
  | "incomplete";

export type LogLevel = "info" | "warn" | "error";

export type Line = {
  rawCurrency: string;
  currency: string;
  aliasApplied: boolean;
  amount: number;
  rate: number | null;
  hkd: number | null;
  ocrHkd: number | null;
  handwritten: boolean;
  rowMismatch: boolean;
};

export type ParsedOk = {
  ok: true;
  docType: DocType;
  docNumber: string;
  date: string;
  partner: string;
  shipmentId: string;
  lines: Line[];
  statedTotalHkd: number | null;
  computedTotalHkd: number | null;
  totalMismatch: boolean;
  confidence: number;
};

export type ParsedFail = {
  ok: false;
  error: string;
};

export type ParsedDoc = ParsedOk | ParsedFail;

export type Attachment = {
  id: string;
  fileName: string;
  fileType: FileType;
  template: Template;
  rawText: string;
};

export type Email = {
  id: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  receivedAt: string;
  label: string;
  body: string;
  attachments: Attachment[];
};

export type StoredDoc = {
  id: string;
  attachmentId: string;
  emailId: string;
  fileName: string;
  fileType: FileType;
  template: Template;
  rawText: string;
  status: DocStatus;
  parsed: ParsedDoc;
  dedupeKey: string | null;
  ingestedAt: string;
  edited: boolean;
};

export type LogEntry = {
  id: string;
  at: string;
  level: LogLevel;
  message: string;
};

export type Notice = {
  id: string;
  at: string;
  level: LogLevel;
  title: string;
  body: string;
  read: boolean;
};

export type Settings = {
  okMaxHkd: number;
  reviewMaxHkd: number;
  hkdToJpy: number;
  reviewConfidence: number;
  gmailLabel: string;
  notifyEmail: string;
  aliasesText: string;
};

export type Issue = {
  code: IssueCode;
  message: string;
};

export type ShipmentResult = {
  shipmentId: string;
  partner: string;
  date: string;
  exportHkd: number | null;
  importHkd: number | null;
  diffHkd: number | null;
  diffJpy: number | null;
  judgment: Judgment;
  issues: Issue[];
  companyDocs: StoredDoc[];
  exportDocs: StoredDoc[];
  importDocs: StoredDoc[];
};

export type CurrencyRow = {
  currency: string;
  company: number | null;
  purchase: number | null;
  delta: number | null;
};

export type DemoState = {
  settings: Settings;
  docs: StoredDoc[];
  logs: LogEntry[];
  notices: Notice[];
  seq: number;
};

export type ViewId =
  | "dashboard"
  | "inbox"
  | "ocr"
  | "reconcile"
  | "history"
  | "sheet"
  | "logs"
  | "settings"
  | "manual"
  | "approach";

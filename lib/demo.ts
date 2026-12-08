import { DOC_TYPE_SHORT, formatHkd, formatSigned } from "./format";
import { parseDocument, finalizeParsed } from "./parse";
import { buildShipments } from "./reconcile";
import { SAMPLE_EMAILS } from "./samples";
import { defaultSettings, parseAliases } from "./settings";
import type { DemoState, Email, Judgment, LogLevel, Settings, ShipmentResult, StoredDoc } from "./types";

export function emptyState(settings: Settings = defaultSettings): DemoState {
  return { settings, docs: [], logs: [], notices: [], seq: 0 };
}

function nextSeq(state: DemoState): { state: DemoState; id: string } {
  const seq = state.seq + 1;
  return { state: { ...state, seq }, id: String(seq) };
}

function addLog(state: DemoState, at: string, level: LogLevel, message: string): DemoState {
  const issued = nextSeq(state);
  return {
    ...issued.state,
    logs: [...issued.state.logs, { id: `L${issued.id}`, at, level, message }],
  };
}

function addNotice(state: DemoState, at: string, level: LogLevel, title: string, body: string): DemoState {
  const issued = nextSeq(state);
  return {
    ...issued.state,
    notices: [{ id: `N${issued.id}`, at, level, title, body, read: false }, ...issued.state.notices],
  };
}

function judgmentLine(shipment: ShipmentResult): string {
  if (shipment.judgment === "未完了" || shipment.diffHkd == null) {
    return `案件 ${shipment.shipmentId} の判定が「未完了」になりました。輸出と輸入の書類が揃っていません。`;
  }
  return `案件 ${shipment.shipmentId} の判定が「${shipment.judgment}」になりました。輸出 ${formatHkd(shipment.exportHkd)} HKD、輸入 ${formatHkd(shipment.importHkd)} HKD、差額 ${formatSigned(shipment.diffHkd)} HKD。`;
}

export function ingestEmail(state: DemoState, email: Email, at: string): DemoState {
  if (email.label !== state.settings.gmailLabel) {
    return addLog(state, at, "info", `メール「${email.subject}」はラベル「${state.settings.gmailLabel}」ではないためスキップしました。`);
  }

  let next = addLog(state, at, "info", `ラベル「${email.label}」のメールを確認しました: ${email.subject}`);
  const before = new Map(buildShipments(next.docs, next.settings).map((item) => [item.shipmentId, item.judgment]));
  const aliases = parseAliases(next.settings.aliasesText);
  const seen = new Set(next.docs.filter((doc) => doc.status === "extracted").map((doc) => doc.dedupeKey));
  let fresh = 0;

  for (const attachment of email.attachments) {
    if (next.docs.some((doc) => doc.attachmentId === attachment.id)) continue;
    fresh += 1;
    const parsed = parseDocument(attachment.rawText, aliases);
    const issued = nextSeq(next);
    next = issued.state;

    if (!parsed.ok) {
      const failed: StoredDoc = {
        id: `D${issued.id}`,
        attachmentId: attachment.id,
        emailId: email.id,
        fileName: attachment.fileName,
        fileType: attachment.fileType,
        template: attachment.template,
        rawText: attachment.rawText,
        status: "failed",
        parsed,
        dedupeKey: null,
        ingestedAt: at,
        edited: false,
      };
      next = {
        ...next,
        docs: [...next.docs, failed],
      };
      next = addLog(next, at, "error", `${attachment.fileName} の読み取りに失敗しました。${parsed.error}`);
      next = addNotice(
        next,
        at,
        "error",
        "読取失敗",
        `${attachment.fileName} を読み取れませんでした。${next.settings.notifyEmail} へ通知メールを送信しました（デモ）。`,
      );
      continue;
    }

    const dedupeKey = `${parsed.partner}|${parsed.docType}|${parsed.docNumber}`;
    if (seen.has(dedupeKey)) {
      next = {
        ...next,
        docs: [
          ...next.docs,
          {
            id: `D${issued.id}`,
            attachmentId: attachment.id,
            emailId: email.id,
            fileName: attachment.fileName,
            fileType: attachment.fileType,
            template: attachment.template,
            rawText: attachment.rawText,
            status: "duplicate",
            parsed,
            dedupeKey,
            ingestedAt: at,
            edited: false,
          },
        ],
      };
      next = addLog(next, at, "warn", `書類 ${parsed.docNumber} は取込済みのため、二重取込を防ぎました。`);
      next = addNotice(next, at, "warn", "二重取込を防止", `${parsed.docNumber} はすでにシートへ書き込み済みです。再送分は計上していません。`);
      continue;
    }

    seen.add(dedupeKey);
    next = {
      ...next,
      docs: [
        ...next.docs,
        {
          id: `D${issued.id}`,
          attachmentId: attachment.id,
          emailId: email.id,
          fileName: attachment.fileName,
          fileType: attachment.fileType,
          template: attachment.template,
          rawText: attachment.rawText,
          status: "extracted",
          parsed,
          dedupeKey,
          ingestedAt: at,
          edited: false,
        },
      ],
    };
    next = addLog(
      next,
      at,
      "info",
      `${DOC_TYPE_SHORT[parsed.docType]} ${parsed.docNumber} を読み取り、シートへ書き込みました。信頼度 ${Math.round(parsed.confidence * 100)}%。`,
    );
  }

  if (fresh === 0) {
    return addLog(next, at, "info", `メール「${email.subject}」に新しい添付はありません。`);
  }

  const after = buildShipments(next.docs, next.settings);
  for (const shipment of after) {
    const previous = before.get(shipment.shipmentId);
    if (previous === shipment.judgment) continue;
    const level: LogLevel = shipment.judgment === "NG" ? "error" : shipment.judgment === "要確認" ? "warn" : "info";
    next = addLog(next, at, level, judgmentLine(shipment));
    if ((shipment.judgment === "要確認" || shipment.judgment === "NG") && previous !== shipment.judgment) {
      next = addNotice(
        next,
        at,
        level,
        shipment.judgment === "NG" ? "NGの案件" : "要確認の案件",
        `${shipment.shipmentId}（${shipment.partner}）を「${shipment.judgment}」と判定しました。`,
      );
    }
  }
  return next;
}

export function summarize(state: DemoState, at: string): DemoState {
  const extracted = state.docs.filter((doc) => doc.status === "extracted").length;
  const duplicate = state.docs.filter((doc) => doc.status === "duplicate").length;
  const failed = state.docs.filter((doc) => doc.status === "failed").length;
  return addLog(state, at, "info", `取込結果: 読取 ${extracted} 件、二重取込の防止 ${duplicate} 件、失敗 ${failed} 件。`);
}

function addMinutes(start: string, minutes: number): string {
  const [date, time] = start.split(" ");
  const [hour, minute] = time.split(":").map(Number);
  const total = hour * 60 + minute + minutes;
  return `${date} ${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function runAll(emails: Email[] = SAMPLE_EMAILS, settings: Settings = defaultSettings, start = "2026-12-08 10:30"): DemoState {
  let state = emptyState(settings);
  emails.forEach((email, index) => {
    state = ingestEmail(state, email, addMinutes(start, index));
  });
  return summarize(state, addMinutes(start, emails.length));
}

export function createInitialDemoState(): DemoState {
  return runAll(SAMPLE_EMAILS, defaultSettings);
}

export function applyLineEdit(
  state: DemoState,
  docId: string,
  lineIndex: number,
  patch: { amount?: number; rate?: number },
  at: string,
): DemoState {
  const target = state.docs.find((doc) => doc.id === docId);
  if (!target || target.status !== "extracted" || !target.parsed.ok) return state;
  if (!target.parsed.lines[lineIndex]) return state;
  const lines = target.parsed.lines.map((line, index) => {
    if (index !== lineIndex) return line;
    const amount = patch.amount ?? line.amount;
    const rate = patch.rate === undefined ? line.rate : patch.rate;
    const hkd = rate == null ? null : roundHkd(amount, rate);
    return { ...line, amount, rate, hkd, rowMismatch: false };
  });
  const parsed = finalizeParsed({
    docType: target.parsed.docType,
    docNumber: target.parsed.docNumber,
    date: target.parsed.date,
    partner: target.parsed.partner,
    shipmentId: target.parsed.shipmentId,
    lines,
    statedTotalHkd: target.parsed.statedTotalHkd,
  });
  const docs = state.docs.map((doc) => (doc.id === docId ? { ...doc, parsed, edited: true } : doc));
  const line = parsed.lines[lineIndex];
  let next: DemoState = { ...state, docs };
  next = addLog(
    next,
    at,
    "info",
    `${parsed.docNumber} の ${line.currency} を手修正し、案件 ${parsed.shipmentId} の照合を再計算しました。`,
  );
  const shipment = buildShipments(next.docs, next.settings).find((item) => item.shipmentId === parsed.shipmentId);
  if (shipment) next = addLog(next, at, shipment.judgment === "NG" ? "error" : "info", judgmentLine(shipment));
  return next;
}

function roundHkd(amount: number, rate: number): number {
  return Math.round((amount * rate + Number.EPSILON) * 100) / 100;
}

export function restoreDocument(state: DemoState, docId: string, at: string): DemoState {
  const target = state.docs.find((doc) => doc.id === docId);
  if (!target || target.status === "failed") return state;
  const parsed = parseDocument(target.rawText, parseAliases(state.settings.aliasesText));
  if (!parsed.ok) return state;
  const docs = state.docs.map((doc) => (doc.id === docId ? { ...doc, parsed, edited: false } : doc));
  return addLog({ ...state, docs }, at, "info", `${parsed.docNumber} を、最初の読取結果に戻しました。`);
}

export function applySettings(state: DemoState, settings: Settings, at: string): DemoState {
  const aliases = parseAliases(settings.aliasesText);
  const docs = state.docs.map((doc) => {
    if (doc.status === "failed") return doc;
    const parsed = parseDocument(doc.rawText, aliases);
    if (!parsed.ok) return doc;
    return { ...doc, parsed, edited: false };
  });
  return addLog(
    { ...state, settings, docs },
    at,
    "info",
    "設定を保存し、読取結果と照合を再計算しました。手修正は最初の読取に戻しています。",
  );
}

export function judgmentRank(judgment: Judgment): number {
  if (judgment === "NG") return 0;
  if (judgment === "要確認") return 1;
  if (judgment === "未完了") return 2;
  return 3;
}

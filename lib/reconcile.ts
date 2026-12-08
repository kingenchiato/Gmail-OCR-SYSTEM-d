import { DOC_TYPE_SHORT, formatHkd, formatPercent, formatQty, formatSigned, round2 } from "./format";
import type { CurrencyRow, Issue, Judgment, Settings, ShipmentResult, StoredDoc } from "./types";

function isReady(doc: StoredDoc): doc is StoredDoc & { parsed: Extract<StoredDoc["parsed"], { ok: true }> } {
  return doc.status === "extracted" && doc.parsed.ok;
}

function sideTotal(docs: StoredDoc[]): number {
  return round2(
    docs.reduce((sum, doc) => sum + (doc.parsed.ok ? doc.parsed.computedTotalHkd ?? 0 : 0), 0),
  );
}

function amountByCurrency(docs: StoredDoc[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const doc of docs) {
    if (!doc.parsed.ok) continue;
    for (const line of doc.parsed.lines) {
      totals.set(line.currency, round2((totals.get(line.currency) ?? 0) + line.amount));
    }
  }
  return totals;
}

export function currencyRows(shipment: ShipmentResult): CurrencyRow[] {
  const company = amountByCurrency(shipment.companyDocs);
  const purchase = amountByCurrency(shipment.exportDocs);
  const currencies = [...new Set([...company.keys(), ...purchase.keys()])].sort();
  return currencies.map((currency) => {
    const left = company.has(currency) ? company.get(currency)! : null;
    const right = purchase.has(currency) ? purchase.get(currency)! : null;
    const delta = left == null || right == null ? null : round2(right - left);
    return { currency, company: left, purchase: right, delta };
  });
}

function qtyIssues(shipmentDocs: { company: StoredDoc[]; purchase: StoredDoc[] }): Issue[] {
  const company = amountByCurrency(shipmentDocs.company);
  const purchase = amountByCurrency(shipmentDocs.purchase);
  const issues: Issue[] = [];
  for (const currency of [...new Set([...company.keys(), ...purchase.keys()])].sort()) {
    const left = company.get(currency);
    const right = purchase.get(currency);
    if (left == null) {
      issues.push({
        code: "qty",
        message: `${currency} は買取明細に ${formatQty(right ?? 0)} ありますが、弊社インボイスにありません。`,
      });
      continue;
    }
    if (right == null) {
      issues.push({
        code: "qty",
        message: `${currency} は弊社インボイスに ${formatQty(left)} ありますが、買取明細にありません。`,
      });
      continue;
    }
    if (Math.abs(left - right) > 0.009) {
      issues.push({
        code: "qty",
        message: `数量が一致しません。${currency} は弊社インボイス ${formatQty(left)}、買取明細 ${formatQty(right)}（差 ${formatSigned(right - left, Number.isInteger(right - left) ? 0 : 2)}）です。`,
      });
    }
  }
  return issues;
}

function judgeBand(absDiff: number, settings: Settings): Judgment {
  if (absDiff <= settings.okMaxHkd + 1e-9) return "OK";
  if (absDiff <= settings.reviewMaxHkd + 1e-9) return "要確認";
  return "NG";
}

function judgeShipment(shipmentId: string, docs: StoredDoc[], settings: Settings): ShipmentResult {
  const companyDocs = docs.filter((doc) => doc.parsed.ok && doc.parsed.docType === "company_invoice");
  const exportDocs = docs.filter((doc) => doc.parsed.ok && doc.parsed.docType === "hk_purchase");
  const importDocs = docs.filter((doc) => doc.parsed.ok && doc.parsed.docType === "hk_invoice");
  const first = docs.find((doc) => doc.parsed.ok);
  const partner = first && first.parsed.ok ? first.parsed.partner : "—";
  const date =
    docs
      .flatMap((doc) => (doc.parsed.ok ? [doc.parsed.date] : []))
      .sort()[0] ?? "";

  const base = {
    shipmentId,
    partner,
    date,
    companyDocs,
    exportDocs,
    importDocs,
  };

  if (exportDocs.length === 0 || importDocs.length === 0) {
    const missing: string[] = [];
    if (exportDocs.length === 0) missing.push(DOC_TYPE_SHORT.hk_purchase);
    if (importDocs.length === 0) missing.push(DOC_TYPE_SHORT.hk_invoice);
    return {
      ...base,
      exportHkd: exportDocs.length ? sideTotal(exportDocs) : null,
      importHkd: importDocs.length ? sideTotal(importDocs) : null,
      diffHkd: null,
      diffJpy: null,
      judgment: "未完了",
      issues: [
        {
          code: "incomplete",
          message: `${missing.join("と")}がまだありません。輸出と輸入が揃ってから差額を判定します。`,
        },
      ],
    };
  }

  const exportHkd = sideTotal(exportDocs);
  const importHkd = sideTotal(importDocs);
  const diffHkd = round2(exportHkd - importHkd);
  const diffJpy = Math.round(diffHkd * settings.hkdToJpy);
  const issues: Issue[] = [];

  if (Math.abs(diffHkd) > settings.okMaxHkd + 1e-9) {
    issues.push({
      code: "diff",
      message: `輸出と輸入の差額は ${formatSigned(diffHkd)} HKD です。OKの上限は ${formatHkd(settings.okMaxHkd)}、要確認の上限は ${formatHkd(settings.reviewMaxHkd)} です。`,
    });
  }

  for (const doc of [...exportDocs, ...importDocs]) {
    if (!doc.parsed.ok || !doc.parsed.totalMismatch || doc.parsed.statedTotalHkd == null || doc.parsed.computedTotalHkd == null) {
      continue;
    }
    issues.push({
      code: "total",
      message: `${DOC_TYPE_SHORT[doc.parsed.docType]} ${doc.parsed.docNumber} の記載合計 ${formatHkd(doc.parsed.statedTotalHkd)} HKD と、明細の計算合計 ${formatHkd(doc.parsed.computedTotalHkd)} HKD が一致しません。照合には明細の計算合計を使っています。`,
    });
  }

  if (companyDocs.length === 0) {
    issues.push({
      code: "missing_company",
      message: "弊社インボイスがないため、輸出数量との照合ができません。",
    });
  } else {
    issues.push(...qtyIssues({ company: companyDocs, purchase: exportDocs }));
  }

  const notations: string[] = [];
  const handwritten: string[] = [];
  const low: string[] = [];
  for (const doc of docs) {
    if (!doc.parsed.ok) continue;
    for (const line of doc.parsed.lines) {
      if (line.aliasApplied) notations.push(`${line.rawCurrency}→${line.currency}（${doc.parsed.docNumber}）`);
      if (line.handwritten) handwritten.push(`${doc.parsed.docNumber} の ${line.currency} ${formatQty(line.amount)}`);
    }
    if (doc.parsed.confidence < settings.reviewConfidence) {
      low.push(`${doc.parsed.docNumber} は ${formatPercent(doc.parsed.confidence)}`);
    }
  }
  if (notations.length) {
    issues.push({ code: "notation", message: `通貨の表記ゆれがあります。${notations.join("、")}。` });
  }
  if (handwritten.length) {
    issues.push({ code: "handwritten", message: `手書きの追記があります。${handwritten.join("、")}。` });
  }
  if (low.length) {
    issues.push({
      code: "low_confidence",
      message: `信頼度が低い書類があります。${low.join("、")}です。目視してください。`,
    });
  }

  let judgment = judgeBand(Math.abs(diffHkd), settings);
  if (judgment === "OK" && issues.length > 0) judgment = "要確認";

  return { ...base, exportHkd, importHkd, diffHkd, diffJpy, judgment, issues };
}

export function buildShipments(docs: StoredDoc[], settings: Settings): ShipmentResult[] {
  const groups = new Map<string, StoredDoc[]>();
  for (const doc of docs) {
    if (!isReady(doc)) continue;
    const list = groups.get(doc.parsed.shipmentId) ?? [];
    list.push(doc);
    groups.set(doc.parsed.shipmentId, list);
  }
  return [...groups.entries()]
    .map(([shipmentId, list]) => judgeShipment(shipmentId, list, settings))
    .sort((a, b) => a.date.localeCompare(b.date) || a.shipmentId.localeCompare(b.shipmentId));
}

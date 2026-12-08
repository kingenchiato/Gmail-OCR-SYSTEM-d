import assert from "node:assert/strict";
import { test } from "node:test";
import { applyLineEdit, emptyState, ingestEmail, runAll } from "../lib/demo";
import { round2 } from "../lib/format";
import { parseDocument } from "../lib/parse";
import { buildShipments, currencyRows } from "../lib/reconcile";
import { SAMPLE_EMAILS } from "../lib/samples";
import { defaultSettings, parseAliases } from "../lib/settings";

function shipment(id: string, settings = defaultSettings) {
  const state = runAll(SAMPLE_EMAILS, settings);
  const found = buildShipments(state.docs, state.settings).find((item) => item.shipmentId === id);
  assert.ok(found, id);
  return { state, found };
}

test("four shipments get the expected judgments", () => {
  const state = runAll();
  const map = Object.fromEntries(buildShipments(state.docs, state.settings).map((item) => [item.shipmentId, item]));

  assert.equal(map["SH-2026-1202"].judgment, "OK");
  assert.equal(map["SH-2026-1202"].diffHkd, 0);
  assert.equal(map["SH-2026-1202"].exportHkd, 188500);
  assert.equal(map["SH-2026-1202"].importHkd, 188500);
  assert.equal(map["SH-2026-1202"].issues.length, 0);

  assert.equal(map["SH-2026-1204"].judgment, "要確認");
  assert.equal(map["SH-2026-1204"].diffHkd, 0);
  assert.equal(map["SH-2026-1204"].issues.some((issue) => issue.code === "notation"), true);
  assert.equal(currencyRows(map["SH-2026-1204"]).find((row) => row.currency === "USD")?.purchase, 15500);
  assert.equal(currencyRows(map["SH-2026-1204"]).find((row) => row.currency === "TWD")?.delta, 0);

  assert.equal(map["SH-2026-1208"].judgment, "要確認");
  assert.equal(map["SH-2026-1208"].diffHkd, 280);
  assert.equal(map["SH-2026-1208"].diffJpy, 5446);

  assert.equal(map["SH-2026-1210"].judgment, "NG");
  assert.equal(map["SH-2026-1210"].exportHkd, 185400);
  assert.equal(map["SH-2026-1210"].diffHkd, 6000);
  assert.equal(map["SH-2026-1210"].issues.some((issue) => issue.code === "qty"), true);
  assert.equal(map["SH-2026-1210"].issues.some((issue) => issue.code === "total"), true);
  assert.equal(map["SH-2026-1210"].issues.some((issue) => issue.code === "handwritten"), true);
  assert.equal(currencyRows(map["SH-2026-1210"]).find((row) => row.currency === "USD")?.delta, 500);
});

test("duplicate files are blocked and a blurred photo is reported", () => {
  const state = runAll();
  assert.equal(state.docs.filter((doc) => doc.status === "extracted").length, 12);
  assert.equal(state.docs.filter((doc) => doc.status === "duplicate").length, 2);
  assert.equal(state.docs.filter((doc) => doc.status === "failed").length, 1);
  assert.equal(state.notices.filter((notice) => notice.title === "二重取込を防止").length, 2);
  assert.equal(state.notices.filter((notice) => notice.title === "読取失敗").length, 1);
  assert.equal(state.notices.filter((notice) => notice.title === "NGの案件").length, 1);
  assert.equal(state.notices.filter((notice) => notice.title === "要確認の案件").length, 2);
  assert.ok(state.logs.some((log) => log.message.includes("SH-2026-1202") && log.message.includes("未完了")));
  assert.ok(state.logs.some((log) => log.message.includes("「OK」")));
});

test("a shipment stays incomplete until both sides arrive", () => {
  const state = ingestEmail(emptyState(), SAMPLE_EMAILS[0], "2026-12-08 10:30");
  const [only] = buildShipments(state.docs, state.settings);
  assert.equal(only.judgment, "未完了");
  assert.equal(only.diffHkd, null);
});

test("raising the OK limit clears a small HKD gap", () => {
  const settings = { ...defaultSettings, okMaxHkd: 300 };
  const { found } = shipment("SH-2026-1208", settings);
  assert.equal(found.judgment, "OK");
  assert.equal(found.diffHkd, 280);
});

test("removing the NTB alias turns a notation warning into a quantity mismatch", () => {
  const settings = {
    ...defaultSettings,
    aliasesText: defaultSettings.aliasesText.replace("NTB=TWD\n", ""),
  };
  const { found } = shipment("SH-2026-1204", settings);
  assert.equal(found.issues.some((issue) => issue.code === "notation"), false);
  assert.equal(found.issues.some((issue) => issue.code === "qty"), true);
  assert.equal(found.judgment, "要確認");
});

test("a manual amount edit recalculates the HKD difference", () => {
  const state = runAll();
  const doc = state.docs.find((item) => item.fileName === "HK-INV-1202.pdf" && item.status === "extracted");
  assert.ok(doc);
  const next = applyLineEdit(state, doc.id, 0, { amount: 14990 }, "2026-12-08 11:00");
  const found = buildShipments(next.docs, next.settings).find((item) => item.shipmentId === "SH-2026-1202");
  assert.ok(found);
  const hkd = round2(14990 * 8.43);
  const expected = round2(188500 - round2(hkd + 62050));
  assert.equal(found.diffHkd, expected);
  assert.ok(expected > 50 && expected <= 500);
  assert.equal(found.judgment, "要確認");
  assert.equal(next.docs.find((item) => item.id === doc.id)?.edited, true);
});

test("a row whose printed HKD disagrees with rate times amount uses the calculated HKD", () => {
  const text = `ABC EXCHANGE LTD.
BUY NOTE
買取明細
No. HK-BUY-0099
Date 2026-12-01
取引先: ABC Exchange Ltd.
Shipment SH-2026-0099

USD 10,000 7.80 78,001.00

TOTAL HKD: 78,001.00
`;
  const parsed = parseDocument(text, parseAliases(defaultSettings.aliasesText));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.lines[0].rowMismatch, true);
  assert.equal(parsed.lines[0].hkd, 78000);
  assert.equal(parsed.computedTotalHkd, 78000);
  assert.equal(parsed.totalMismatch, true);
});

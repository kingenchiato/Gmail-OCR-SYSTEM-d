"use client";

import { useState } from "react";
import { Paper } from "@/components/Paper";
import { useDemo } from "@/components/store";
import { Empty } from "@/components/ui";
import { DOC_TYPE_LABEL, formatHkd, formatPercent, formatRate, statusLabel } from "@/lib/format";
import type { ParsedOk, StoredDoc } from "@/lib/types";

type Draft = { amount: string; rate: string };

function draftSignature(id: string, edited: boolean, parsed: ParsedOk): string {
  return `${id}|${edited}|${parsed.lines.map((line) => `${line.amount}:${line.rate ?? ""}`).join(",")}`;
}

export function OcrView() {
  const demo = useDemo();
  const [tab, setTab] = useState<"paper" | "raw">("paper");
  const [filter, setFilter] = useState<"all" | "extracted" | "duplicate" | "failed">("all");
  const docs = demo.state.docs.filter((doc) => filter === "all" || doc.status === filter);
  const active = docs.find((doc) => doc.id === demo.selectedDocId) ?? docs[0] ?? null;

  return (
    <>
      <p className="lead">書類の画像と、読み取った明細です。金額を直すとHKDと案件の判定を計算し直します。</p>
      {demo.state.docs.length === 0 ? (
        <Empty title="読み取り結果はまだありません">
          <p>メール取込で添付を処理すると、ここに明細が出ます。</p>
          <button type="button" className="btn btn-primary" onClick={() => demo.setView("inbox")}>
            メール取込へ
          </button>
        </Empty>
      ) : (
        <div className="split ocr-split">
          <div className="card list-card">
            <div className="pills">
              {(
                [
                  ["all", "すべて"],
                  ["extracted", "読取済"],
                  ["duplicate", "二重防止"],
                  ["failed", "失敗"],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" className={filter === id ? "pill active" : "pill"} onClick={() => setFilter(id)}>
                  {label}
                </button>
              ))}
            </div>
            <div className="mail-list">
              {docs.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  className={active?.id === doc.id ? "mail active" : "mail"}
                  onClick={() => demo.selectDoc(doc.id)}
                >
                  <span className="mail-top">
                    <strong>{doc.fileName}</strong>
                    <span className="quiet">{statusLabel(doc.status)}</span>
                  </span>
                  <span className="quiet">{doc.parsed.ok ? `${doc.parsed.shipmentId} · ${doc.parsed.docNumber}` : "読み取り不可"}</span>
                </button>
              ))}
            </div>
          </div>
          {active ? <Detail doc={active} tab={tab} setTab={setTab} /> : <p className="quiet">この区分の書類はありません。</p>}
        </div>
      )}
    </>
  );
}

function Detail({ doc, tab, setTab }: { doc: StoredDoc; tab: "paper" | "raw"; setTab: (tab: "paper" | "raw") => void }) {
  const demo = useDemo();
  const parsed = doc.parsed.ok ? doc.parsed : null;
  const signature = parsed ? draftSignature(doc.id, doc.edited, parsed) : doc.id;
  const [draft, setDraft] = useState<Draft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [seen, setSeen] = useState("");
  if (signature !== seen) {
    setSeen(signature);
    setError(null);
    setDraft(parsed ? parsed.lines.map((line) => ({ amount: String(line.amount), rate: line.rate == null ? "" : String(line.rate) })) : []);
  }

  function apply() {
    if (!parsed) return;
    for (let index = 0; index < draft.length; index += 1) {
      const amount = Number(draft[index].amount.replace(/,/g, ""));
      const rateText = draft[index].rate.trim();
      const rate = rateText === "" ? null : Number(rateText);
      if (!Number.isFinite(amount) || amount < 0) {
        setError("金額は 0 以上の数値にしてください。");
        return;
      }
      if (parsed.lines[index].rate != null && (rate == null || !Number.isFinite(rate) || rate < 0)) {
        setError("レートは 0 以上の数値にしてください。");
        return;
      }
      const patch: { amount?: number; rate?: number } = {};
      if (amount !== parsed.lines[index].amount) patch.amount = amount;
      if (parsed.lines[index].rate != null && rate !== parsed.lines[index].rate) patch.rate = rate ?? undefined;
      if (patch.amount !== undefined || patch.rate !== undefined) demo.editLine(doc.id, index, patch);
    }
    setError(null);
  }

  return (
    <div className="stack">
      <div className="row-between">
        <div className="pills">
          <button type="button" className={tab === "paper" ? "pill active" : "pill"} onClick={() => setTab("paper")}>
            書類
          </button>
          <button type="button" className={tab === "raw" ? "pill active" : "pill"} onClick={() => setTab("raw")}>
            OCR原文
          </button>
        </div>
        {parsed ? (
          <button type="button" className="btn btn-small btn-ghost" onClick={() => demo.selectShipment(parsed.shipmentId, "reconcile")}>
            この案件の照合
          </button>
        ) : null}
      </div>
      <div className="ocr-grid">
        {tab === "paper" ? <Paper doc={doc} /> : <pre className="raw">{doc.rawText}</pre>}
        <section className="card">
          {!parsed ? (
            <>
              <h2>読み取れませんでした</h2>
              <p>{doc.parsed.ok ? "" : doc.parsed.error}</p>
              <p className="quiet">通知先 {demo.state.settings.notifyEmail} に失敗メールを残しています（デモ）。</p>
            </>
          ) : (
            <>
              <p className="eyebrow">{DOC_TYPE_LABEL[parsed.docType]}</p>
              <h2>{parsed.docNumber}</h2>
              <p className="quiet">
                {parsed.partner} · {parsed.date} · 信頼度 {formatPercent(parsed.confidence)}
              </p>
              <div className="meter" aria-hidden="true">
                <span style={{ width: formatPercent(parsed.confidence) }} />
              </div>
              {new Set(parsed.lines.map((line) => line.currency)).size < parsed.lines.length ? (
                <p className="callout callout-info">同じ通貨が複数行あります。数量照合では合算します。</p>
              ) : null}
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>原文</th>
                      <th>通貨</th>
                      <th>金額</th>
                      {parsed.docType === "company_invoice" ? null : (
                        <>
                          <th>レート</th>
                          <th>HKD</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.lines.map((line, index) => (
                      <tr key={`${line.rawCurrency}-${index}`}>
                        <td>
                          {line.rawCurrency}
                          {line.handwritten ? <small> 手書き</small> : null}
                        </td>
                        <td>{line.aliasApplied ? `${line.rawCurrency}→${line.currency}` : line.currency}</td>
                        <td>
                          {doc.status === "extracted" ? (
                            <input
                              className="cell-input"
                              value={draft[index]?.amount ?? ""}
                              onChange={(event) =>
                                setDraft((rows) => rows.map((row, rowIndex) => (rowIndex === index ? { ...row, amount: event.target.value } : row)))
                              }
                              aria-label={`${line.currency} の金額`}
                            />
                          ) : (
                            line.amount
                          )}
                        </td>
                        {parsed.docType === "company_invoice" ? null : (
                          <>
                            <td>
                              {doc.status === "extracted" ? (
                                <input
                                  className="cell-input"
                                  value={draft[index]?.rate ?? ""}
                                  onChange={(event) =>
                                    setDraft((rows) => rows.map((row, rowIndex) => (rowIndex === index ? { ...row, rate: event.target.value } : row)))
                                  }
                                  aria-label={`${line.currency} のレート`}
                                />
                              ) : (
                                line.rate == null ? "—" : formatRate(line.rate)
                              )}
                            </td>
                            <td className="num">{formatHkd(line.hkd)}</td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {error ? <p className="callout callout-error">{error}</p> : null}
              {doc.status === "extracted" ? (
                <div className="button-row">
                  <button type="button" className="btn btn-primary" onClick={apply}>
                    修正を反映
                  </button>
                  <button type="button" className="btn btn-ghost" disabled={!doc.edited} onClick={() => demo.restoreDoc(doc.id)}>
                    最初の読取に戻す
                  </button>
                </div>
              ) : (
                <p className="quiet">二重取込の書類は参照だけです。シートの数字は変わりません。</p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

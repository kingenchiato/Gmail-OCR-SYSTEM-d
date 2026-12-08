"use client";

import { useState } from "react";
import { useDemo } from "@/components/store";
import { Badge, Empty } from "@/components/ui";
import { formatHkd, formatQty, formatRate, formatSigned, formatYen } from "@/lib/format";
import type { ShipmentResult, StoredDoc } from "@/lib/types";

const TABS = ["照合結果", "買取明細", "輸入インボイス", "弊社インボイス"] as const;

export function SheetView() {
  const demo = useDemo();
  const [tab, setTab] = useState<(typeof TABS)[number]>("照合結果");
  const active = demo.shipments.find((item) => item.shipmentId === demo.selectedShipmentId) ?? demo.shipments[0];

  if (!active) {
    return (
      <Empty title="シートはまだありません">
        <p>読み取った明細が、取引先ごとのシートになります。</p>
      </Empty>
    );
  }

  return (
    <>
      <p className="lead">
        本番では取引先ごとにスプレッドシートを分けます。この画面はその記入イメージで、数字は読み取り結果と同じです。
      </p>
      <div className="sheet">
        <div className="sheet-bar">
          <strong>照合 / {active.partner}</strong>
          <span>{active.shipmentId}</span>
        </div>
        <div className="sheet-formula">
          <span>fx</span>
          <code>=輸出HKD − 輸入HKD</code>
        </div>
        <div className="sheet-picks">
          {demo.shipments.map((item) => (
            <button
              key={item.shipmentId}
              type="button"
              className={item.shipmentId === active.shipmentId ? "pill active" : "pill"}
              onClick={() => demo.selectShipment(item.shipmentId)}
            >
              {item.shipmentId}
            </button>
          ))}
        </div>
        <div className="table-wrap sheet-scroll">
          {tab === "照合結果" ? <ResultSheet shipment={active} /> : null}
          {tab === "買取明細" ? <MoneySheet docs={active.exportDocs} /> : null}
          {tab === "輸入インボイス" ? <MoneySheet docs={active.importDocs} /> : null}
          {tab === "弊社インボイス" ? <CompanySheet docs={active.companyDocs} /> : null}
        </div>
        <div className="sheet-tabs" role="tablist">
          {TABS.map((item) => (
            <button key={item} type="button" className={tab === item ? "sheet-tab active" : "sheet-tab"} onClick={() => setTab(item)}>
              {item}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

function ResultSheet({ shipment }: { shipment: ShipmentResult }) {
  const pairs: Array<[string, string]> = [
    ["案件", shipment.shipmentId],
    ["取引先", shipment.partner],
    ["日付", shipment.date],
    ["輸出 HKD", formatHkd(shipment.exportHkd)],
    ["輸入 HKD", formatHkd(shipment.importHkd)],
    ["差額 HKD", shipment.diffHkd == null ? "—" : formatSigned(shipment.diffHkd)],
    ["差額（円）", formatYen(shipment.diffJpy)],
    ["検知件数", String(shipment.issues.length)],
  ];
  return (
    <table className="sheet-grid">
      <thead>
        <tr>
          <th>項目</th>
          <th>値</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>判定</td>
          <td>
            <Badge judgment={shipment.judgment} />
          </td>
        </tr>
        {pairs.map(([label, value]) => (
          <tr key={label}>
            <td>{label}</td>
            <td className="num">{value}</td>
          </tr>
        ))}
        {shipment.issues.map((issue) => (
          <tr key={issue.message}>
            <td>検知</td>
            <td>{issue.message}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MoneySheet({ docs }: { docs: StoredDoc[] }) {
  if (docs.length === 0) return <p className="sheet-empty">この区分の書類はまだありません。</p>;
  return (
    <table className="sheet-grid">
      <thead>
        <tr>
          <th>書類番号</th>
          <th>日付</th>
          <th>原文</th>
          <th>通貨</th>
          <th>金額</th>
          <th>レート</th>
          <th>HKD</th>
          <th>備考</th>
        </tr>
      </thead>
      <tbody>
        {docs.flatMap((doc) =>
          doc.parsed.ok
            ? doc.parsed.lines.map((line, index) => (
                <tr key={`${doc.id}-${index}`} className={line.handwritten ? "hand-row" : undefined}>
                  <td>{doc.parsed.ok ? doc.parsed.docNumber : ""}</td>
                  <td>{doc.parsed.ok ? doc.parsed.date : ""}</td>
                  <td>{line.rawCurrency}</td>
                  <td>{line.currency}</td>
                  <td className="num">{formatQty(line.amount)}</td>
                  <td className="num">{line.rate == null ? "—" : formatRate(line.rate)}</td>
                  <td className="num">{formatHkd(line.hkd)}</td>
                  <td>{[line.handwritten ? "手書き" : "", line.aliasApplied ? `${line.rawCurrency}→${line.currency}` : ""].filter(Boolean).join(" / ")}</td>
                </tr>
              ))
            : [],
        )}
      </tbody>
    </table>
  );
}

function CompanySheet({ docs }: { docs: StoredDoc[] }) {
  if (docs.length === 0) return <p className="sheet-empty">弊社インボイスはまだありません。</p>;
  return (
    <table className="sheet-grid">
      <thead>
        <tr>
          <th>書類番号</th>
          <th>日付</th>
          <th>原文</th>
          <th>通貨</th>
          <th>数量</th>
        </tr>
      </thead>
      <tbody>
        {docs.flatMap((doc) =>
          doc.parsed.ok
            ? doc.parsed.lines.map((line, index) => (
                <tr key={`${doc.id}-${index}`}>
                  <td>{doc.parsed.ok ? doc.parsed.docNumber : ""}</td>
                  <td>{doc.parsed.ok ? doc.parsed.date : ""}</td>
                  <td>{line.rawCurrency}</td>
                  <td>{line.currency}</td>
                  <td className="num">{formatQty(line.amount)}</td>
                </tr>
              ))
            : [],
        )}
      </tbody>
    </table>
  );
}

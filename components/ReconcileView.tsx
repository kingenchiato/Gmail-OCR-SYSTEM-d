"use client";

import { useDemo } from "@/components/store";
import { Badge, Empty, Hanko, IssueList } from "@/components/ui";
import { formatHkd, formatQty, formatSigned, formatYen, JUDGMENT_HINT } from "@/lib/format";
import { currencyRows } from "@/lib/reconcile";

export function ReconcileView() {
  const demo = useDemo();
  const active = demo.shipments.find((item) => item.shipmentId === demo.selectedShipmentId) ?? demo.shipments[0];

  if (!active) {
    return (
      <Empty title="照合できる案件がありません">
        <p>輸出の買取明細と輸入インボイスが揃うと、ここに差額が出ます。</p>
        <button type="button" className="btn btn-primary" onClick={() => demo.setView("inbox")}>
          メール取込へ
        </button>
      </Empty>
    );
  }

  const rows = currencyRows(active);

  return (
    <>
      <p className="lead">輸出HKD（買取明細の明細合計）から輸入HKD（インボイスの明細合計）を引いた差で判定します。記載合計がずれていても、照合に使うのは明細の計算です。</p>
      <div className="split reconcile">
        <div className="card list-card">
          <h2>案件</h2>
          <div className="mail-list">
            {demo.shipments.map((item) => (
              <button
                key={item.shipmentId}
                type="button"
                className={item.shipmentId === active.shipmentId ? "mail active" : "mail"}
                onClick={() => demo.selectShipment(item.shipmentId)}
              >
                <span className="mail-top">
                  <strong>{item.shipmentId}</strong>
                  <Badge judgment={item.judgment} />
                </span>
                <span className="quiet">{item.partner}</span>
              </button>
            ))}
          </div>
        </div>
        <section className="card result-card">
          <div className="result-head">
            <div>
              <p className="eyebrow">{active.partner}</p>
              <h2>{active.shipmentId}</h2>
              <p className="quiet">{active.date} · {JUDGMENT_HINT[active.judgment]}</p>
            </div>
            <Hanko judgment={active.judgment} />
          </div>
          <div className="diff-grid">
            <div>
              <span>輸出 HKD</span>
              <strong>{formatHkd(active.exportHkd)}</strong>
            </div>
            <div>
              <span>輸入 HKD</span>
              <strong>{formatHkd(active.importHkd)}</strong>
            </div>
            <div>
              <span>差額 HKD</span>
              <strong>{active.diffHkd == null ? "—" : formatSigned(active.diffHkd)}</strong>
            </div>
            <div>
              <span>差額（円）</span>
              <strong>{formatYen(active.diffJpy)}</strong>
            </div>
          </div>
          <p className="quiet">円は参考レート 1 HKD = {demo.state.settings.hkdToJpy} 円です。書類に印字されたレートとは別です。</p>
          <h3>検知</h3>
          <IssueList issues={active.issues} />
          <h3>輸出数量の照合</h3>
          {rows.length === 0 ? (
            <p className="quiet">数量を比べる明細がありません。</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>通貨</th>
                    <th>弊社インボイス</th>
                    <th>買取明細</th>
                    <th>差</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.currency}>
                      <td>{row.currency}</td>
                      <td className="num">{row.company == null ? "—" : formatQty(row.company)}</td>
                      <td className="num">{row.purchase == null ? "—" : formatQty(row.purchase)}</td>
                      <td className="num">{row.delta == null ? "—" : formatSigned(row.delta, Number.isInteger(row.delta) ? 0 : 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={() => demo.selectShipment(active.shipmentId, "sheet")}>
              シートを開く
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => demo.setView("ocr")}>
              読み取り結果
            </button>
          </div>
        </section>
      </div>
    </>
  );
}

"use client";

import { Badge } from "@/components/ui";
import { useDemo } from "@/components/store";
import { formatHkd, formatSigned, JUDGMENT_HINT } from "@/lib/format";
import { SAMPLE_EMAILS } from "@/lib/samples";
import type { Judgment } from "@/lib/types";

const SPOTS = [
  { id: "SH-2026-1202", title: "差額ゼロ", text: "ABCの表形式。輸出と輸入が一致し、検知もないため OK です。" },
  { id: "SH-2026-1204", title: "表記ゆれと2行", text: "Dragonの自由書式。USDが2行、NTBはTWDとして数量照合します。差額は0でも要確認です。" },
  { id: "SH-2026-1208", title: "端数の差額", text: "差額 280 HKD。初期設定では OK の上限 50 を超え、要確認の上限 500 以内です。" },
  { id: "SH-2026-1210", title: "手書きと不一致", text: "手書きの USD 500、数量差、記載合計のずれ。差額 6,000 HKD で NG です。" },
];

export function Dashboard() {
  const demo = useDemo();
  const { shipments, state } = demo;
  const extracted = state.docs.filter((doc) => doc.status === "extracted").length;
  const duplicate = state.docs.filter((doc) => doc.status === "duplicate").length;
  const failed = state.docs.filter((doc) => doc.status === "failed").length;
  const pending = SAMPLE_EMAILS.filter(
    (email) =>
      email.label === state.settings.gmailLabel &&
      email.attachments.some((attachment) => !state.docs.some((doc) => doc.attachmentId === attachment.id)),
  ).length;

  return (
    <>
      <p className="lead">
        ラベル「{state.settings.gmailLabel}」のメール10通を読み、輸出と輸入のHKD差額を判定した状態です。数字はサンプル書類の明細から計算しています。
      </p>
      <section className="kpis" aria-label="判定の件数">
        {(["OK", "要確認", "NG", "未完了"] as Judgment[]).map((judgment) => (
          <button key={judgment} type="button" className="kpi" onClick={() => demo.setView("history")}>
            <span className="kpi-label">{judgment}</span>
            <span className="kpi-value">{shipments.filter((item) => item.judgment === judgment).length}</span>
            <span className="quiet">{JUDGMENT_HINT[judgment]}</span>
          </button>
        ))}
      </section>
      <div className="grid-2">
        <section className="card">
          <div className="row-between">
            <h2>案件</h2>
            <button type="button" className="btn btn-small btn-primary" onClick={demo.processAll} disabled={demo.busy || pending === 0}>
              {pending === 0 ? "未取込はありません" : `未取込 ${pending} 通を取り込む`}
            </button>
          </div>
          {shipments.length === 0 ? (
            <p className="quiet">まだ照合できる案件がありません。メール取込からサンプルを処理できます。</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>判定</th>
                    <th>案件</th>
                    <th>取引先</th>
                    <th>差額 HKD</th>
                  </tr>
                </thead>
                <tbody>
                  {shipments.map((item) => (
                    <tr key={item.shipmentId} onClick={() => demo.selectShipment(item.shipmentId, "reconcile")}>
                      <td>
                        <Badge judgment={item.judgment} />
                      </td>
                      <td>{item.shipmentId}</td>
                      <td>{item.partner}</td>
                      <td className="num">{item.diffHkd == null ? "—" : formatSigned(item.diffHkd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="card">
          <h2>処理の内訳</h2>
          <dl className="stats">
            <div>
              <dt>対象メール</dt>
              <dd>{SAMPLE_EMAILS.length} 通</dd>
            </div>
            <div>
              <dt>読取</dt>
              <dd>{extracted} 件</dd>
            </div>
            <div>
              <dt>二重防止</dt>
              <dd>{duplicate} 件</dd>
            </div>
            <div>
              <dt>読取失敗</dt>
              <dd>{failed} 件</dd>
            </div>
          </dl>
          <ol className="steps">
            <li className={state.docs.length ? "done" : ""}>Gmailのラベルを確認し、PDF・JPG・PNGを取得</li>
            <li className={extracted ? "done" : ""}>書類の種類を分け、通貨・金額・レート・HKDを抽出</li>
            <li className={extracted ? "done" : ""}>取引先ごとのシートへ書き込み</li>
            <li className={shipments.some((item) => item.judgment !== "未完了") ? "done" : ""}>輸出HKDと輸入HKDの差で判定</li>
            <li className={failed || duplicate ? "done" : ""}>失敗は通知し、同じ書類番号は二重に書かない</li>
          </ol>
        </section>
      </div>
      <section className="card">
        <h2>サンプルの見どころ</h2>
        <div className="spots">
          {SPOTS.map((spot) => {
            const item = shipments.find((shipment) => shipment.shipmentId === spot.id);
            return (
              <button key={spot.id} type="button" className="spot" onClick={() => demo.selectShipment(spot.id, "reconcile")}>
                <span className="row-between">
                  <strong>{spot.title}</strong>
                  {item ? <Badge judgment={item.judgment} /> : <span className="quiet">未取込</span>}
                </span>
                <span className="spot-id">{spot.id}</span>
                <span>{spot.text}</span>
                {item?.diffHkd != null ? <span className="quiet">差額 {formatHkd(item.diffHkd)} HKD</span> : null}
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}

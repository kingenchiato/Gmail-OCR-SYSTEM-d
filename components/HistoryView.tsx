"use client";

import { useState } from "react";
import { useDemo } from "@/components/store";
import { Badge, Empty } from "@/components/ui";
import { formatHkd, formatSigned, formatYen } from "@/lib/format";
import type { Judgment } from "@/lib/types";

const FILTERS: Array<Judgment | "すべて"> = ["すべて", "OK", "要確認", "NG", "未完了"];

export function HistoryView() {
  const demo = useDemo();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("すべて");
  const rows = demo.shipments.filter((item) => filter === "すべて" || item.judgment === filter);

  return (
    <>
      <p className="lead">判定、差額、シートへの入口を1行にまとめています。案件を開くと照合画面へ移動します。</p>
      {demo.shipments.length === 0 ? (
        <Empty title="履歴はまだありません">
          <p>取込が終わった案件から、ここに残ります。</p>
        </Empty>
      ) : (
        <section className="card">
          <div className="pills">
            {FILTERS.map((item) => (
              <button key={item} type="button" className={filter === item ? "pill active" : "pill"} onClick={() => setFilter(item)}>
                {item}
              </button>
            ))}
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>判定</th>
                  <th>案件</th>
                  <th>取引先</th>
                  <th>日付</th>
                  <th>輸出 HKD</th>
                  <th>輸入 HKD</th>
                  <th>差額 HKD</th>
                  <th>差額（円）</th>
                  <th>検知</th>
                  <th>シート</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.shipmentId}>
                    <td>
                      <Badge judgment={item.judgment} />
                    </td>
                    <td>
                      <button type="button" className="linkish" onClick={() => demo.selectShipment(item.shipmentId, "reconcile")}>
                        {item.shipmentId}
                      </button>
                    </td>
                    <td>{item.partner}</td>
                    <td>{item.date}</td>
                    <td className="num">{formatHkd(item.exportHkd)}</td>
                    <td className="num">{formatHkd(item.importHkd)}</td>
                    <td className="num">{item.diffHkd == null ? "—" : formatSigned(item.diffHkd)}</td>
                    <td className="num">{formatYen(item.diffJpy)}</td>
                    <td>{item.issues.length}</td>
                    <td>
                      <button type="button" className="btn btn-small btn-ghost" onClick={() => demo.selectShipment(item.shipmentId, "sheet")}>
                        シートを開く
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="quiet">円換算は設定の参考レート（1 HKD = {demo.state.settings.hkdToJpy} 円）です。</p>
        </section>
      )}
    </>
  );
}

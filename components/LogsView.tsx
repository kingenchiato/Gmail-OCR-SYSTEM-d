"use client";

import { useState } from "react";
import { useDemo } from "@/components/store";
import { Empty } from "@/components/ui";
import type { LogLevel } from "@/lib/types";

const FILTERS: Array<LogLevel | "all"> = ["all", "info", "warn", "error"];
const LABEL: Record<LogLevel | "all", string> = {
  all: "すべて",
  info: "情報",
  warn: "注意",
  error: "失敗",
};

export function LogsView() {
  const demo = useDemo();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const logs = demo.state.logs.filter((log) => filter === "all" || log.level === filter);

  return (
    <>
      <p className="lead">取込、読み取り、二重防止、判定の記録です。上が古い順です。</p>
      {demo.state.logs.length === 0 ? (
        <Empty title="ログはまだありません">
          <p>メールを取り込むと、ここに1行ずつ残ります。</p>
        </Empty>
      ) : (
        <section className="card">
          <div className="pills">
            {FILTERS.map((item) => (
              <button key={item} type="button" className={filter === item ? "pill active" : "pill"} onClick={() => setFilter(item)}>
                {LABEL[item]}
              </button>
            ))}
          </div>
          <ol className="log-list">
            {logs.map((log) => (
              <li key={log.id} className={`log log-${log.level}`}>
                <time>{log.at}</time>
                <span className="badge badge-muted">{LABEL[log.level]}</span>
                <span>{log.message}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

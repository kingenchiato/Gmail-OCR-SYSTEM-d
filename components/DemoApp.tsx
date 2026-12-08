"use client";

import { useEffect, useState } from "react";
import { ApproachView } from "@/components/ApproachView";
import { Dashboard } from "@/components/Dashboard";
import { HistoryView } from "@/components/HistoryView";
import { InboxView } from "@/components/InboxView";
import { LogsView } from "@/components/LogsView";
import { ManualView } from "@/components/ManualView";
import { OcrView } from "@/components/OcrView";
import { ReconcileView } from "@/components/ReconcileView";
import { SettingsView } from "@/components/SettingsView";
import { SheetView } from "@/components/SheetView";
import { StoreProvider, useDemo } from "@/components/store";
import type { ViewId } from "@/lib/types";

const NAV: { id: ViewId; label: string }[] = [
  { id: "dashboard", label: "ダッシュボード" },
  { id: "inbox", label: "メール取込" },
  { id: "ocr", label: "読み取り結果" },
  { id: "reconcile", label: "HKD照合" },
  { id: "history", label: "履歴リスト" },
  { id: "sheet", label: "スプレッドシート" },
  { id: "logs", label: "ログ" },
  { id: "settings", label: "設定" },
  { id: "manual", label: "操作マニュアル" },
  { id: "approach", label: "OCR方式の比較" },
];

export function DemoApp() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}

function Shell() {
  const demo = useDemo();
  const [bellOpen, setBellOpen] = useState(false);
  const unread = demo.state.notices.filter((notice) => !notice.read).length;

  useEffect(() => {
    const main = document.querySelector(".main");
    main?.scrollTo(0, 0);
  }, [demo.view]);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">HK</span>
          <div>
            <p className="brand-title">外貨インボイス照合</p>
            <p className="brand-sub">確認用デモ</p>
          </div>
        </div>
        <nav className="nav" aria-label="画面">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={demo.view === item.id ? "nav-item active" : "nav-item"}
              onClick={() => demo.setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <p className="side-foot">外貨両替のインターバンク様<br />サンプル書類のみ。Gmailには接続していません。</p>
      </aside>
      <div className="main">
        <header className="topbar">
          <div>
            <p className="top-kicker">外貨両替のインターバンク</p>
            <h1>{NAV.find((item) => item.id === demo.view)?.label}</h1>
          </div>
          <div className="top-actions">
            {demo.progress ? <p className="progress">読み取り中 {demo.progress}</p> : null}
            <button type="button" className="btn btn-ghost" onClick={demo.reset} disabled={demo.busy}>
              操作を最初から
            </button>
            <button type="button" className="btn btn-primary" onClick={demo.showSample} disabled={demo.busy}>
              サンプル結果を表示
            </button>
            <div className="bell-wrap">
              <button
                type="button"
                className="btn btn-ghost bell"
                aria-expanded={bellOpen}
                onClick={() => {
                  setBellOpen((open) => !open);
                  if (!bellOpen) demo.markNoticesRead();
                }}
              >
                通知
                {unread > 0 ? <span className="nav-count">{unread}</span> : null}
              </button>
              {bellOpen ? (
                <div className="bell-panel">
                  {demo.state.notices.length === 0 ? <p className="quiet">通知はありません。</p> : null}
                  {demo.state.notices.slice(0, 8).map((notice) => (
                    <article key={notice.id} className={`notice notice-${notice.level}`}>
                      <header>
                        <strong>{notice.title}</strong>
                        <time>{notice.at}</time>
                      </header>
                      <p>{notice.body}</p>
                    </article>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <div className="page">
          {demo.view === "dashboard" ? <Dashboard /> : null}
          {demo.view === "inbox" ? <InboxView /> : null}
          {demo.view === "ocr" ? <OcrView /> : null}
          {demo.view === "reconcile" ? <ReconcileView /> : null}
          {demo.view === "history" ? <HistoryView /> : null}
          {demo.view === "sheet" ? <SheetView /> : null}
          {demo.view === "logs" ? <LogsView /> : null}
          {demo.view === "settings" ? <SettingsView /> : null}
          {demo.view === "manual" ? <ManualView /> : null}
          {demo.view === "approach" ? <ApproachView /> : null}
        </div>
      </div>
    </div>
  );
}

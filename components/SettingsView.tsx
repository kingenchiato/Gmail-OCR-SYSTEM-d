"use client";

import { useEffect, useState } from "react";
import { useDemo } from "@/components/store";
import { parseAliases } from "@/lib/settings";
import type { Settings } from "@/lib/types";

type Form = {
  okMaxHkd: string;
  reviewMaxHkd: string;
  hkdToJpy: string;
  reviewConfidence: string;
  gmailLabel: string;
  notifyEmail: string;
  aliasesText: string;
};

function toForm(settings: Settings): Form {
  return {
    okMaxHkd: String(settings.okMaxHkd),
    reviewMaxHkd: String(settings.reviewMaxHkd),
    hkdToJpy: String(settings.hkdToJpy),
    reviewConfidence: String(Math.round(settings.reviewConfidence * 100)),
    gmailLabel: settings.gmailLabel,
    notifyEmail: settings.notifyEmail,
    aliasesText: settings.aliasesText,
  };
}

export function SettingsView() {
  const demo = useDemo();
  const [form, setForm] = useState<Form>(() => toForm(demo.state.settings));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(toForm(demo.state.settings));
  }, [demo.state.settings]);

  function update<K extends keyof Form>(key: K, value: Form[K]) {
    setSaved(false);
    setForm((current) => ({ ...current, [key]: value }));
  }

  function save() {
    const settings: Settings = {
      okMaxHkd: Number(form.okMaxHkd),
      reviewMaxHkd: Number(form.reviewMaxHkd),
      hkdToJpy: Number(form.hkdToJpy),
      reviewConfidence: Number(form.reviewConfidence) / 100,
      gmailLabel: form.gmailLabel.trim(),
      notifyEmail: form.notifyEmail.trim(),
      aliasesText: form.aliasesText,
    };
    const message = demo.saveSettings(settings);
    setError(message);
    setSaved(message == null);
  }

  const aliases = parseAliases(form.aliasesText);

  return (
    <>
      <p className="lead">判定の幅、通知先、通貨の言い換えです。保存すると読取をやり直すため、手修正は最初の読取に戻ります。</p>
      <section className="card settings-grid">
        <label>
          OKの上限（HKD）
          <input value={form.okMaxHkd} onChange={(event) => update("okMaxHkd", event.target.value)} inputMode="decimal" />
          <small>この金額以下で、ほかに検知がなければ OK です。</small>
        </label>
        <label>
          要確認の上限（HKD）
          <input value={form.reviewMaxHkd} onChange={(event) => update("reviewMaxHkd", event.target.value)} inputMode="decimal" />
          <small>OKの上限を超え、この金額以下なら要確認です。超えると NG です。</small>
        </label>
        <label>
          差額を円にするレート
          <input value={form.hkdToJpy} onChange={(event) => update("hkdToJpy", event.target.value)} inputMode="decimal" />
          <small>1 HKD を何円で表示するかです。書類の換算レートではありません。</small>
        </label>
        <label>
          目視にする信頼度（%）
          <input value={form.reviewConfidence} onChange={(event) => update("reviewConfidence", event.target.value)} inputMode="numeric" />
          <small>これより低い読取は、要確認の材料になります。</small>
        </label>
        <label>
          Gmailのラベル
          <input value={form.gmailLabel} onChange={(event) => update("gmailLabel", event.target.value)} />
          <small>このラベルのメールだけを受信箱に出します。</small>
        </label>
        <label>
          失敗したときの通知先
          <input value={form.notifyEmail} onChange={(event) => update("notifyEmail", event.target.value)} />
          <small>読取失敗の通知文にこの宛先を出します。</small>
        </label>
        <label className="wide">
          通貨の表記ゆれ
          <textarea value={form.aliasesText} onChange={(event) => update("aliasesText", event.target.value)} rows={8} spellCheck={false} />
          <small>1行に「書類の表記=正式な通貨」と書きます。例: NTB=TWD</small>
        </label>
        <div className="alias-list wide">
          {Object.entries(aliases).map(([from, to]) => (
            <span key={from} className="badge badge-teal">
              {from} → {to}
            </span>
          ))}
        </div>
        {error ? <p className="callout callout-error wide">{error}</p> : null}
        {saved ? <p className="callout callout-info wide">保存しました。照合を再計算しています。</p> : null}
        <div className="button-row wide">
          <button type="button" className="btn btn-primary" onClick={save}>
            設定を保存
          </button>
        </div>
      </section>
    </>
  );
}

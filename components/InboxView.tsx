"use client";

import { useDemo } from "@/components/store";
import { fileKindLabel, statusLabel } from "@/lib/format";
import { SAMPLE_EMAILS } from "@/lib/samples";

export function InboxView() {
  const demo = useDemo();
  const emails = SAMPLE_EMAILS.filter((email) => email.label === demo.state.settings.gmailLabel);
  const selected = emails.find((email) => email.id === demo.selectedEmailId) ?? emails[0];

  return (
    <>
      <p className="lead">
        ラベル「{demo.state.settings.gmailLabel}」の受信箱です。差出人と添付を確認し、1通ずつ、またはまとめて取り込めます。
      </p>
      {emails.length === 0 ? (
        <div className="empty">
          <h2>このラベルのメールはありません</h2>
          <p>設定のラベルを「外貨/インボイス」に戻すと、サンプル10通が表示されます。</p>
        </div>
      ) : (
        <div className="split">
          <div className="card list-card">
            <div className="row-between">
              <h2>受信箱 {emails.length}</h2>
              <button type="button" className="btn btn-small btn-primary" onClick={demo.processAll} disabled={demo.busy}>
                未取込を取り込む
              </button>
            </div>
            <div className="mail-list">
              {emails.map((email) => {
                const done = email.attachments.every((attachment) =>
                  demo.state.docs.some((doc) => doc.attachmentId === attachment.id),
                );
                return (
                  <button
                    key={email.id}
                    type="button"
                    className={selected?.id === email.id ? "mail active" : "mail"}
                    onClick={() => demo.selectEmail(email.id)}
                  >
                    <span className="mail-top">
                      <strong>{email.fromName}</strong>
                      <time>{email.receivedAt}</time>
                    </span>
                    <span className="mail-subject">{email.subject}</span>
                    <span className="quiet">{done ? "処理済" : "未取込"} · 添付 {email.attachments.length}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {selected ? (
            <article className="card">
              <p className="eyebrow">{selected.label}</p>
              <h2>{selected.subject}</h2>
              <p className="quiet">
                {selected.fromName} &lt;{selected.fromEmail}&gt; · {selected.receivedAt}
              </p>
              <p className="mail-body">{selected.body}</p>
              <h3>添付</h3>
              <ul className="files">
                {selected.attachments.map((attachment) => {
                  const doc = demo.state.docs.find((item) => item.attachmentId === attachment.id);
                  return (
                    <li key={attachment.id}>
                      <div>
                        <strong>{attachment.fileName}</strong>
                        <span className="badge badge-muted">{fileKindLabel(attachment.fileType)}</span>
                        {doc ? (
                          <span className={`badge ${doc.status === "failed" ? "badge-ng" : doc.status === "duplicate" ? "badge-warn" : "badge-ok"}`}>
                            {statusLabel(doc.status)}
                          </span>
                        ) : (
                          <span className="badge badge-info">未取込</span>
                        )}
                      </div>
                      {doc ? (
                        <button type="button" className="btn btn-small btn-ghost" onClick={() => demo.selectDoc(doc.id)}>
                          読み取りを見る
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                className="btn btn-primary"
                disabled={demo.busy || selected.attachments.every((attachment) => demo.state.docs.some((doc) => doc.attachmentId === attachment.id))}
                onClick={() => demo.processEmail(selected.id)}
              >
                このメールを取り込む
              </button>
            </article>
          ) : null}
        </div>
      )}
    </>
  );
}

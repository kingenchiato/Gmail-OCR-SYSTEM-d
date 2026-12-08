import type { Issue, Judgment } from "@/lib/types";
import { ISSUE_LABEL } from "@/lib/format";

const TONE: Record<Judgment, string> = {
  OK: "ok",
  要確認: "warn",
  NG: "ng",
  未完了: "muted",
};

export function Badge({ judgment }: { judgment: Judgment }) {
  return <span className={`badge badge-${TONE[judgment]}`}>{judgment}</span>;
}

export function Hanko({ judgment }: { judgment: Judgment }) {
  return <div className={`hanko hanko-${TONE[judgment]}`}>{judgment}</div>;
}

export function IssueList({ issues }: { issues: Issue[] }) {
  if (issues.length === 0) {
    return <p className="quiet">検知事項はありません。</p>;
  }
  return (
    <ul className="issues">
      {issues.map((issue) => (
        <li key={`${issue.code}-${issue.message}`}>
          <span className="badge badge-warn">{ISSUE_LABEL[issue.code]}</span>
          <span>{issue.message}</span>
        </li>
      ))}
    </ul>
  );
}

export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

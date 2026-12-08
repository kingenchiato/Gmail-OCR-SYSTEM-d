import { DOC_TYPE_LABEL, formatHkd, formatQty, formatRate } from "@/lib/format";
import type { ParsedOk, StoredDoc } from "@/lib/types";

export function Paper({ doc }: { doc: StoredDoc }) {
  if (!doc.parsed.ok || doc.template === "photo") {
    return (
      <article className="paper photo-fail">
        <p className="photo-caption">{doc.fileName}</p>
        <div className="photo-blur" aria-hidden="true">
          <span>買取明細</span>
          <span>USD ……</span>
          <span>TOTAL ……</span>
        </div>
        <p className="photo-error">{doc.parsed.ok ? "画像を読み取れませんでした。" : doc.parsed.error}</p>
      </article>
    );
  }

  const parsed = doc.parsed;
  return (
    <article className={`paper paper-${doc.template}`}>
      {doc.status === "duplicate" ? <p className="ribbon">再送のため計上しません</p> : null}
      {doc.edited ? <p className="ribbon ribbon-edit">手修正を反映中</p> : null}
      {doc.template === "company" ? <CompanyHead parsed={parsed} /> : <PartnerHead parsed={parsed} loose={doc.template === "loose"} />}
      {parsed.docType === "company_invoice" ? <QtyTable parsed={parsed} /> : <MoneyTable parsed={parsed} loose={doc.template === "loose"} />}
    </article>
  );
}

function CompanyHead({ parsed }: { parsed: ParsedOk }) {
  return (
    <header className="paper-head">
      <p className="eyebrow">株式会社インターバンク</p>
      <h3>輸出インボイス</h3>
      <p className="paper-kana">輸出数量</p>
      <Meta parsed={parsed} />
    </header>
  );
}

function PartnerHead({ parsed, loose }: { parsed: ParsedOk; loose: boolean }) {
  return (
    <header className="paper-head">
      <p className="eyebrow">{loose ? "DRAGON FX LTD." : "ABC EXCHANGE LTD."}</p>
      <h3>{parsed.docType === "hk_purchase" ? "買取明細" : "インボイス"}</h3>
      <p className="paper-kana">{DOC_TYPE_LABEL[parsed.docType]}</p>
      <Meta parsed={parsed} />
    </header>
  );
}

function Meta({ parsed }: { parsed: ParsedOk }) {
  return (
    <dl className="paper-meta">
      <div>
        <dt>書類番号</dt>
        <dd>{parsed.docNumber}</dd>
      </div>
      <div>
        <dt>日付</dt>
        <dd>{parsed.date}</dd>
      </div>
      <div>
        <dt>取引先</dt>
        <dd>{parsed.partner}</dd>
      </div>
      <div>
        <dt>案件</dt>
        <dd>{parsed.shipmentId}</dd>
      </div>
    </dl>
  );
}

function QtyTable({ parsed }: { parsed: ParsedOk }) {
  return (
    <table className="paper-table">
      <thead>
        <tr>
          <th>通貨</th>
          <th>数量</th>
        </tr>
      </thead>
      <tbody>
        {parsed.lines.map((line, index) => (
          <tr key={`${line.rawCurrency}-${index}`}>
            <td>
              {line.currency}
              {line.aliasApplied ? <small>原文 {line.rawCurrency}</small> : null}
            </td>
            <td className="num">{formatQty(line.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MoneyTable({ parsed, loose }: { parsed: ParsedOk; loose: boolean }) {
  return (
    <>
      <table className="paper-table">
        <thead>
          <tr>
            <th>通貨</th>
            <th>金額</th>
            <th>レート</th>
            <th>HKD</th>
          </tr>
        </thead>
        <tbody>
          {parsed.lines.map((line, index) => (
            <tr key={`${line.rawCurrency}-${index}`} className={line.handwritten ? "hand-row" : undefined}>
              <td>
                {line.handwritten ? <em className="ink">手書き </em> : null}
                {line.rawCurrency}
                {line.aliasApplied ? <small>→ {line.currency}</small> : null}
              </td>
              <td className="num">{formatQty(line.amount)}</td>
              <td className="num">{line.rate == null ? "—" : formatRate(line.rate)}</td>
              <td className="num">{formatHkd(line.hkd)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>明細の計算合計</td>
            <td className="num">{formatHkd(parsed.computedTotalHkd)}</td>
          </tr>
          {parsed.statedTotalHkd != null ? (
            <tr className={parsed.totalMismatch ? "mismatch" : undefined}>
              <td colSpan={3}>書類の記載合計</td>
              <td className="num">{formatHkd(parsed.statedTotalHkd)}</td>
            </tr>
          ) : null}
        </tfoot>
      </table>
      {loose && parsed.lines.some((line) => line.handwritten) ? (
        <p className="ink ink-note">余白に手書きの追記があります。数量照合ではこの行も足します。</p>
      ) : null}
    </>
  );
}

export function ApproachView() {
  return (
    <article className="prose">
      <p className="lead">
        金額の確定は、生成AIの文章ではなく、読み取った文字にルールを適用して行います。文字の取得には Cloud Vision の Document Text Detection を使い、自信のないレイアウトだけを生成AIで補助します。
      </p>

      <h2>おすすめ</h2>
      <p>
        対象は、印字された表、自由記述、同じ通貨の複数行、手書きの追記、NTB のような表記ゆれです。Drive の OCR は追加料金がなく手軽ですが、写真と手書き、列の対応が弱く、この書類には向きません。生成AIに金額まで作らせると、桁の取り違えをあとから検知しにくいです。
      </p>
      <p>
        そのため、Vision でページ上の文字と位置を取り、このデモと同じパーサーで通貨・数量・レート・HKD・合計を確定します。行のHKDがレート×数量と違うときは、計算値を採用して警告を出します。Vision の信頼度が低いページだけ、書類の種類と列の対応を Gemini に尋ね、返った金額は採用しません。
      </p>

      <h2>月額の目安</h2>
      <p>料金は 2026年12月時点の公開価格です。為替と無料枠の消費状況で、請求は前後します。</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>方式</th>
              <th>向いていること</th>
              <th>弱いこと</th>
              <th>月180ページ</th>
              <th>月2,000ページ</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Google Drive OCR</td>
              <td>追加料金なしで文字検索できる</td>
              <td>手書き、写真、明細の列</td>
              <td>0 USD</td>
              <td>0 USD</td>
            </tr>
            <tr>
              <td>Cloud Vision Document Text Detection</td>
              <td>印刷とスキャン、ある程度の手書き</td>
              <td>金額の意味づけは別処理</td>
              <td>0 USD</td>
              <td>1.50 USD</td>
            </tr>
            <tr>
              <td>Gemini 3.5 Flash-Lite を全ページに使用</td>
              <td>崩れたレイアウトの整理</td>
              <td>金額を確定させる用途</td>
              <td>約 0.26 USD</td>
              <td>約 2.9 USD</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul>
        <li>Vision は機能ごとに月1,000ユニットまで無料です。その後、5,000,000ユニットまで1,000あたり1.50 USDです。PDFは1ページが1ユニットです。</li>
        <li>月180ページは、取引先2社、月20案件、書類3種、平均1.5ページという想定です。無料枠に収まり、Vision の料金は 0 USD です。</li>
        <li>月2,000ページなら、無料分を超えた1,000ページで 1.50 USD です。</li>
        <li>
          Gemini 3.5 Flash-Lite は入力 0.30 USD / 100万トークン、出力 2.50 USD / 100万トークンです。1ページを入力1,500・出力400トークンと置くと約 0.00145 USD です。180ページでも約 0.26 USD ですが、これは全ページに使った場合の上限の目安です。低信頼のページだけならさらに小さくなります。
        </li>
      </ul>
      <p className="quiet">
        出典: Cloud Vision の料金（https://cloud.google.com/vision/pricing）、Gemini API の料金（https://ai.google.dev/gemini-api/docs/pricing）。2026年12月に確認した公開価格です。
      </p>

      <h2>本番の処理</h2>
      <ol>
        <li>Google Apps Script の時間トリガーで、指定ラベルの未処理メールを検索します。</li>
        <li>添付を Drive に保存し、メッセージIDと「取引先 + 書類種別 + 書類番号」で二重取込を防ぎます。</li>
        <li>Vision で文字を取り、このデモと同じルールで明細と合計を確定します。</li>
        <li>取引先ごとのスプレッドシートに、買取明細、輸入インボイス、弊社インボイス、照合結果を書きます。</li>
        <li>輸出と輸入が揃った案件だけ差額を判定し、履歴シートにリンク付きで1行追加します。</li>
        <li>読取失敗、二重防止、要確認、NG をログに残し、失敗と NG は Gmail で通知します。</li>
      </ol>
      <p>スクリプトのプロパティに Vision の鍵と、OK・要確認の上限、表記ゆれ、通知先を置きます。スプレッドシートの外へ出る通信は、文字起こしのための Vision だけにします。</p>

      <h2>このデモとの対応</h2>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>画面</th>
              <th>本番で置き換わるもの</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>メール取込</td>
              <td>Gmail のラベル検索と添付の取得</td>
            </tr>
            <tr>
              <td>読み取り結果</td>
              <td>Vision の文字起こしと、担当者の手修正</td>
            </tr>
            <tr>
              <td>HKD照合</td>
              <td>同じ判定ルール。上限は設定シートで変更</td>
            </tr>
            <tr>
              <td>スプレッドシート</td>
              <td>取引先ごとの実ブック</td>
            </tr>
            <tr>
              <td>履歴・ログ・通知</td>
              <td>履歴シート、ログシート、Gmail 通知</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>サンプルの金額と取引先は架空です。判定に使っている計算は、画面の明細と一致しています。</p>
    </article>
  );
}

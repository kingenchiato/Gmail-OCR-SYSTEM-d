import type { Attachment, Email, FileType, Template } from "./types";

export const DEMO_LABEL = "外貨/インボイス";

type LineSpec = {
  ccy: string;
  amount: number;
  rate?: number;
  hkd?: number;
  handwritten?: boolean;
};

function grouped(n: number, digits = 0): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function companyRaw(input: { no: string; date: string; partner: string; shipment: string; lines: LineSpec[] }): string {
  const body = input.lines.map((line) => `${line.ccy} ${grouped(line.amount)}`).join("\n");
  return `株式会社インターバンク
弊社 輸出インボイス
輸出数量
No. ${input.no}
Date ${input.date}
取引先: ${input.partner}
Shipment ${input.shipment}

通貨 数量
${body}
`;
}

function tableRaw(input: {
  title: string;
  no: string;
  date: string;
  partner: string;
  shipment: string;
  lines: LineSpec[];
  total: number;
}): string {
  const body = input.lines
    .map((line) => `${line.ccy} ${grouped(line.amount)} ${line.rate} ${grouped(line.hkd ?? 0, 2)}`)
    .join("\n");
  return `ABC EXCHANGE LTD.
Hong Kong
${input.title}
No. ${input.no}
Date ${input.date}
取引先: ${input.partner}
Shipment ${input.shipment}

CCY AMOUNT RATE HKD
${body}

TOTAL HKD: ${grouped(input.total, 2)}
`;
}

function looseRaw(input: {
  title: string;
  no: string;
  date: string;
  partner: string;
  shipment: string;
  lines: LineSpec[];
  total: number;
}): string {
  const body = input.lines
    .map((line) => {
      const prefix = line.handwritten ? "[手書き追記] " : "";
      return `${prefix}${line.ccy} ${grouped(line.amount)} rate ${line.rate} HKD ${grouped(line.hkd ?? 0, 2)}`;
    })
    .join("\n");
  return `DRAGON FX LTD.
${input.title}
No. ${input.no}
Date ${input.date}
取引先: ${input.partner}
Shipment ${input.shipment}

${body}

TOTAL HKD: ${grouped(input.total, 2)}
`;
}

function file(input: {
  id: string;
  fileName: string;
  fileType?: FileType;
  template: Template;
  rawText: string;
}): Attachment {
  return {
    id: input.id,
    fileName: input.fileName,
    fileType: input.fileType ?? "pdf",
    template: input.template,
    rawText: input.rawText,
  };
}

const ABC = "ABC Exchange Ltd.";
const DRAGON = "Dragon FX Ltd.";

const buy1202 = tableRaw({
  title: "BUY NOTE\n買取明細",
  no: "HK-BUY-1202",
  date: "2026-12-02",
  partner: ABC,
  shipment: "SH-2026-1202",
  lines: [
    { ccy: "USD", amount: 20000, rate: 7.8125, hkd: 156250 },
    { ccy: "CNY", amount: 30000, rate: 1.075, hkd: 32250 },
  ],
  total: 188500,
});

const inv1202 = tableRaw({
  title: "INVOICE\n香港側インボイス",
  no: "HK-INV-1202",
  date: "2026-12-02",
  partner: ABC,
  shipment: "SH-2026-1202",
  lines: [
    { ccy: "EUR", amount: 15000, rate: 8.43, hkd: 126450 },
    { ccy: "AUD", amount: 10000, rate: 6.205, hkd: 62050 },
  ],
  total: 188500,
});

const buy1204 = looseRaw({
  title: "PURCHASE DETAIL\n買取明細",
  no: "DX-BUY-8841",
  date: "2026-12-04",
  partner: DRAGON,
  shipment: "SH-2026-1204",
  lines: [
    { ccy: "USD", amount: 12000, rate: 7.795, hkd: 93540 },
    { ccy: "USD", amount: 3500, rate: 7.795, hkd: 27282.5 },
    { ccy: "NTB", amount: 80000, rate: 0.242, hkd: 19360 },
    { ccy: "SGD", amount: 4000, rate: 5.82, hkd: 23280 },
  ],
  total: 163462.5,
});

const inv1204 = looseRaw({
  title: "INVOICE\n香港側インボイス",
  no: "DX-INV-8841",
  date: "2026-12-04",
  partner: DRAGON,
  shipment: "SH-2026-1204",
  lines: [
    { ccy: "EUR", amount: 10000, rate: 8.46, hkd: 84600 },
    { ccy: "GBP", amount: 5000, rate: 9.78, hkd: 48900 },
    { ccy: "JPY", amount: 500000, rate: 0.059925, hkd: 29962.5 },
  ],
  total: 163462.5,
});

const buy1208 = tableRaw({
  title: "BUY NOTE\n買取明細",
  no: "HK-BUY-1208",
  date: "2026-12-08",
  partner: ABC,
  shipment: "SH-2026-1208",
  lines: [
    { ccy: "USD", amount: 5000, rate: 7.8, hkd: 39000 },
    { ccy: "EUR", amount: 2000, rate: 8.45, hkd: 16900 },
  ],
  total: 55900,
});

const inv1208 = tableRaw({
  title: "INVOICE\n香港側インボイス",
  no: "HK-INV-1208",
  date: "2026-12-08",
  partner: ABC,
  shipment: "SH-2026-1208",
  lines: [
    { ccy: "USD", amount: 4000, rate: 7.8, hkd: 31200 },
    { ccy: "EUR", amount: 1500, rate: 8.45, hkd: 12675 },
    { ccy: "GBP", amount: 1200, rate: 9.7875, hkd: 11745 },
  ],
  total: 55620,
});

const buy1210 = looseRaw({
  title: "PURCHASE DETAIL\n買取明細",
  no: "DX-BUY-9010",
  date: "2026-12-10",
  partner: DRAGON,
  shipment: "SH-2026-1210",
  lines: [
    { ccy: "USD", amount: 18000, rate: 7.8, hkd: 140400 },
    { ccy: "USD", amount: 2000, rate: 7.8, hkd: 15600 },
    { ccy: "USD", amount: 500, rate: 7.8, hkd: 3900, handwritten: true },
    { ccy: "EUR", amount: 3000, rate: 8.5, hkd: 25500 },
  ],
  total: 186000,
});

const inv1210 = looseRaw({
  title: "INVOICE\n香港側インボイス",
  no: "DX-INV-9010",
  date: "2026-12-10",
  partner: DRAGON,
  shipment: "SH-2026-1210",
  lines: [
    { ccy: "GBP", amount: 10000, rate: 9.7, hkd: 97000 },
    { ccy: "JPY", amount: 1200000, rate: 0.052, hkd: 62400 },
    { ccy: "AUD", amount: 4000, rate: 5, hkd: 20000 },
  ],
  total: 179400,
});

export const SAMPLE_EMAILS: Email[] = [
  {
    id: "e1",
    fromName: "インターバンク経理",
    fromEmail: "invoice@interbank.example",
    subject: "輸出インボイス IB-EX-2026-020（SH-2026-1202）",
    receivedAt: "2026-12-02 09:05",
    label: DEMO_LABEL,
    body: "輸出分のインボイスを送付します。\n案件 SH-2026-1202 / 取引先 ABC Exchange Ltd.\n添付の数量を、香港側の買取明細と突き合わせてください。",
    attachments: [
      file({
        id: "a-1202-co",
        fileName: "IB-EX-2026-020.pdf",
        template: "company",
        rawText: companyRaw({
          no: "IB-EX-2026-020",
          date: "2026-12-02",
          partner: ABC,
          shipment: "SH-2026-1202",
          lines: [
            { ccy: "USD", amount: 20000 },
            { ccy: "CNY", amount: 30000 },
          ],
        }),
      }),
    ],
  },
  {
    id: "e2",
    fromName: "ABC Exchange Ltd.",
    fromEmail: "accounts@abcexchange.hk",
    subject: "Buy Note & Invoice SH-2026-1202",
    receivedAt: "2026-12-02 11:20",
    label: DEMO_LABEL,
    body: "お世話になっております。ABC Exchangeです。\n案件 SH-2026-1202 の買取明細とインボイスを添付します。\nHKD換算が輸出と輸入で揃っているかご確認ください。",
    attachments: [
      file({ id: "a-1202-buy", fileName: "HK-BUY-1202.pdf", template: "table", rawText: buy1202 }),
      file({ id: "a-1202-inv", fileName: "HK-INV-1202.pdf", template: "table", rawText: inv1202 }),
    ],
  },
  {
    id: "e3",
    fromName: "インターバンク経理",
    fromEmail: "invoice@interbank.example",
    subject: "輸出インボイス IB-EX-2026-018（SH-2026-1204）",
    receivedAt: "2026-12-04 08:40",
    label: DEMO_LABEL,
    body: "輸出分のインボイスを送付します。\n案件 SH-2026-1204 / 取引先 Dragon FX Ltd.\n台湾ドルは TWD で記載しています。",
    attachments: [
      file({
        id: "a-1204-co",
        fileName: "IB-EX-2026-018.pdf",
        template: "company",
        rawText: companyRaw({
          no: "IB-EX-2026-018",
          date: "2026-12-04",
          partner: DRAGON,
          shipment: "SH-2026-1204",
          lines: [
            { ccy: "USD", amount: 15500 },
            { ccy: "TWD", amount: 80000 },
            { ccy: "SGD", amount: 4000 },
          ],
        }),
      }),
    ],
  },
  {
    id: "e4",
    fromName: "Dragon FX Ltd.",
    fromEmail: "deals@dragonfx.hk",
    subject: "Invoice package SH-2026-1204",
    receivedAt: "2026-12-04 16:05",
    label: DEMO_LABEL,
    body: "Dragon FXです。SH-2026-1204 の書類一式です。\nUSDは現金と振替で2行に分かれています。\n台湾ドルの欄は NTB と印字されています。",
    attachments: [
      file({ id: "a-1204-buy", fileName: "DX-BUY-8841.pdf", template: "loose", rawText: buy1204 }),
      file({ id: "a-1204-inv", fileName: "DX-INV-8841.pdf", template: "loose", rawText: inv1204 }),
    ],
  },
  {
    id: "e5",
    fromName: "インターバンク経理",
    fromEmail: "invoice@interbank.example",
    subject: "輸出インボイス IB-EX-2026-022（SH-2026-1208）",
    receivedAt: "2026-12-08 08:15",
    label: DEMO_LABEL,
    body: "輸出分のインボイスを送付します。\n案件 SH-2026-1208 / 取引先 ABC Exchange Ltd.",
    attachments: [
      file({
        id: "a-1208-co",
        fileName: "IB-EX-2026-022.pdf",
        template: "company",
        rawText: companyRaw({
          no: "IB-EX-2026-022",
          date: "2026-12-08",
          partner: ABC,
          shipment: "SH-2026-1208",
          lines: [
            { ccy: "USD", amount: 5000 },
            { ccy: "EUR", amount: 2000 },
          ],
        }),
      }),
    ],
  },
  {
    id: "e6",
    fromName: "ABC Exchange Ltd.",
    fromEmail: "accounts@abcexchange.hk",
    subject: "Buy Note & Invoice SH-2026-1208",
    receivedAt: "2026-12-08 10:02",
    label: DEMO_LABEL,
    body: "ABC Exchangeです。SH-2026-1208 の買取明細とインボイスです。\n端数でHKDが数百ずれる可能性があります。",
    attachments: [
      file({ id: "a-1208-buy", fileName: "HK-BUY-1208.pdf", template: "table", rawText: buy1208 }),
      file({ id: "a-1208-inv", fileName: "HK-INV-1208.pdf", template: "table", rawText: inv1208 }),
    ],
  },
  {
    id: "e7",
    fromName: "インターバンク経理",
    fromEmail: "invoice@interbank.example",
    subject: "輸出インボイス IB-EX-2026-025（SH-2026-1210）",
    receivedAt: "2026-12-10 09:18",
    label: DEMO_LABEL,
    body: "輸出分のインボイスを送付します。\n案件 SH-2026-1210 / 取引先 Dragon FX Ltd.\n数量は USD 20,000、EUR 3,000 です。",
    attachments: [
      file({
        id: "a-1210-co",
        fileName: "IB-EX-2026-025.pdf",
        template: "company",
        rawText: companyRaw({
          no: "IB-EX-2026-025",
          date: "2026-12-10",
          partner: DRAGON,
          shipment: "SH-2026-1210",
          lines: [
            { ccy: "USD", amount: 20000 },
            { ccy: "EUR", amount: 3000 },
          ],
        }),
      }),
    ],
  },
  {
    id: "e8",
    fromName: "Dragon FX Ltd.",
    fromEmail: "deals@dragonfx.hk",
    subject: "SH-2026-1210 documents",
    receivedAt: "2026-12-10 15:42",
    label: DEMO_LABEL,
    body: "Dragon FXです。SH-2026-1210 の買取明細とインボイスです。\n買取明細の余白に、USD 500 の手書き追記があります。\n合計欄と明細がずれているように見えます。",
    attachments: [
      file({ id: "a-1210-buy", fileName: "DX-BUY-9010.pdf", template: "loose", rawText: buy1210 }),
      file({ id: "a-1210-inv", fileName: "DX-INV-9010.pdf", template: "loose", rawText: inv1210 }),
    ],
  },
  {
    id: "e9",
    fromName: "ABC Exchange Ltd.",
    fromEmail: "accounts@abcexchange.hk",
    subject: "再送: SH-2026-1202 Buy Note & Invoice",
    receivedAt: "2026-12-11 09:30",
    label: DEMO_LABEL,
    body: "先ほどお送りした SH-2026-1202 の書類を再送します。\n内容は同一です。二重に計上しないでください。",
    attachments: [
      file({ id: "a-dup-buy", fileName: "HK-BUY-1202.pdf", template: "table", rawText: buy1202 }),
      file({ id: "a-dup-inv", fileName: "HK-INV-1202.pdf", template: "table", rawText: inv1202 }),
    ],
  },
  {
    id: "e10",
    fromName: "Dragon FX Ltd.",
    fromEmail: "deals@dragonfx.hk",
    subject: "写真送付 IMG_8841（判読不能）",
    receivedAt: "2026-12-11 11:05",
    label: DEMO_LABEL,
    body: "明細を写真で送ります。\n移動中に撮ったため、手ブレで文字が読めないかもしれません。",
    attachments: [
      file({
        id: "a-fail",
        fileName: "IMG_8841.jpg",
        fileType: "jpg",
        template: "photo",
        rawText: "[[OCR_FAIL]]\nぼやけた写真。通貨、金額、書類番号を判別できません。\n",
      }),
    ],
  },
];

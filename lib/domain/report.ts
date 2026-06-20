import { query } from "../db/query.ts";

export const SANGER_OPERATIONAL_REPORT_HEADERS = [
  "order_code",
  "order_id",
  "customer",
  "order_status",
  "sample_code",
  "sample_barcode",
  "sample_received_date",
  "reaction_sample_name",
  "primer",
  "result_file_count",
  "latest_result_uploaded_at",
  "completed_date",
] as const;

export type SangerOperationalReportRow = {
  orderCode: string;
  orderId: string;
  customerIdentifier: string;
  orderStatus: string;
  sampleCode: string | null;
  sampleBarcode: string | null;
  sampleReceivedDate: string | Date | null;
  reactionSampleName: string;
  primer: string;
  resultFileCount: number;
  latestResultUploadedAt: string | Date | null;
  completedDate: string | Date | null;
};

type SangerOperationalReportDbRow = {
  order_code: string;
  order_id: string;
  customer_identifier: string;
  order_status: string;
  sample_code: string | null;
  sample_barcode: string | null;
  sample_received_date: string | Date | null;
  reaction_sample_name: string;
  primer: string;
  result_file_count: string | number;
  latest_result_uploaded_at: string | Date | null;
  completed_date: string | Date | null;
};

function rowToSangerOperationalReportRow(
  row: SangerOperationalReportDbRow,
): SangerOperationalReportRow {
  return {
    orderCode: row.order_code,
    orderId: row.order_id,
    customerIdentifier: row.customer_identifier,
    orderStatus: row.order_status,
    sampleCode: row.sample_code,
    sampleBarcode: row.sample_barcode,
    sampleReceivedDate: row.sample_received_date,
    reactionSampleName: row.reaction_sample_name,
    primer: row.primer,
    resultFileCount: Number(row.result_file_count),
    latestResultUploadedAt: row.latest_result_uploaded_at,
    completedDate: row.completed_date,
  };
}

export async function listSangerOperationalReportRows(): Promise<
  SangerOperationalReportRow[]
> {
  const rows = await query<SangerOperationalReportDbRow>`
    SELECT
      o.order_code,
      o.id::text AS order_id,
      COALESCE(c.name, c.customer_code, o.customer_id::text) AS customer_identifier,
      o.status AS order_status,
      s.sample_code,
      s.barcode AS sample_barcode,
      s.received_date AS sample_received_date,
      r.sample_name AS reaction_sample_name,
      r.primer_name AS primer,
      COUNT(rf.id) AS result_file_count,
      MAX(rf.uploaded_at) AS latest_result_uploaded_at,
      o.completed_date
    FROM orders o
    JOIN customers c ON c.id = o.customer_id AND c.deleted_at IS NULL
    JOIN order_items oi ON oi.order_id = o.id AND oi.service_type = 'sanger'
    JOIN order_item_reactions r ON r.order_item_id = oi.id
    LEFT JOIN samples s
      ON s.order_id = o.id
      AND s.sample_name = r.sample_name
      AND s.deleted_at IS NULL
    LEFT JOIN result_files rf
      ON rf.reaction_id = r.id
      AND rf.deleted_at IS NULL
    WHERE o.deleted_at IS NULL
    GROUP BY
      o.order_code,
      o.id,
      c.name,
      c.customer_code,
      o.customer_id,
      o.status,
      s.sample_code,
      s.barcode,
      s.received_date,
      r.reaction_index,
      r.sample_name,
      r.primer_name,
      o.completed_date
    ORDER BY o.order_code, r.reaction_index, s.sample_code
  `;

  return rows.map(rowToSangerOperationalReportRow);
}

function csvValue(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined) return "";

  const text = value instanceof Date ? value.toISOString() : String(value);
  if (!/[",\r\n]/.test(text)) return text;

  return `"${text.replaceAll('"', '""')}"`;
}

export function sangerOperationalReportToCsv(
  rows: SangerOperationalReportRow[],
): string {
  const lines = [
    SANGER_OPERATIONAL_REPORT_HEADERS.join(","),
    ...rows.map((row) =>
      [
        row.orderCode,
        row.orderId,
        row.customerIdentifier,
        row.orderStatus,
        row.sampleCode,
        row.sampleBarcode,
        row.sampleReceivedDate,
        row.reactionSampleName,
        row.primer,
        row.resultFileCount,
        row.latestResultUploadedAt,
        // The current schema has orders.completed_date but no delivered_at.
        row.completedDate,
      ].map(csvValue).join(",")
    ),
  ];

  return lines.join("\n");
}

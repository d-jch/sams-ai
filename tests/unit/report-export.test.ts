import {
  SANGER_OPERATIONAL_REPORT_HEADERS,
  type SangerOperationalReportRow,
  sangerOperationalReportToCsv,
} from "../../lib/domain/report.ts";

function assertEquals<T>(actual: T, expected: T, message = "values differ") {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${message}\nactual: ${JSON.stringify(actual)}\nexpected: ${
        JSON.stringify(expected)
      }`,
    );
  }
}

Deno.test("Sanger operational report CSV includes MVP columns and escapes values", () => {
  const rows: SangerOperationalReportRow[] = [
    {
      orderCode: "ORD-001",
      orderId: "order-1",
      customerIdentifier: 'ACME, "North"',
      orderStatus: "completed",
      sampleCode: "SAM-001",
      sampleBarcode: "BC-001",
      sampleReceivedDate: "2026-06-20T10:30:00Z",
      reactionSampleName: "Sample A",
      primer: "M13F\nprimer",
      resultFileCount: 2,
      latestResultUploadedAt: "2026-06-21T08:00:00Z",
      completedDate: null,
    },
  ];

  assertEquals(SANGER_OPERATIONAL_REPORT_HEADERS, [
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
  ]);
  assertEquals(
    sangerOperationalReportToCsv(rows),
    [
      SANGER_OPERATIONAL_REPORT_HEADERS.join(","),
      'ORD-001,order-1,"ACME, ""North""",completed,SAM-001,BC-001,2026-06-20T10:30:00Z,Sample A,"M13F\nprimer",2,2026-06-21T08:00:00Z,',
    ].join("\n"),
  );
});

Deno.test("Sanger operational report CSV returns only headers for no rows", () => {
  assertEquals(
    sangerOperationalReportToCsv([]),
    SANGER_OPERATIONAL_REPORT_HEADERS.join(","),
  );
});

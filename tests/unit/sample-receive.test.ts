import {
  isSampleReceivable,
  normalizeSampleForReceiving,
} from "../../lib/domain/sample.ts";
import { ConflictError } from "../../lib/errors.ts";
import type { Sample, SampleStatus } from "../../lib/domain/types.ts";

function makeSample(
  status: SampleStatus,
  receivedDate: string | null = null,
): Sample {
  return {
    id: "sample-1",
    sampleCode: "SAM-0001",
    barcode: "barcode-0001",
    barcodeType: "CODE128",
    sampleTypeId: 1,
    sampleName: "Test sample",
    organism: null,
    status,
    parentId: null,
    relationshipType: null,
    orderId: null,
    orderItemId: null,
    customerId: "customer-1",
    collectionDate: null,
    collectionSite: null,
    receivedDate,
    receivedBy: null,
    volumeUl: null,
    concentrationNgUl: null,
    massNg: null,
    a260_280: null,
    a260_230: null,
    rinScore: null,
    integrityStatus: null,
    storageLocationId: null,
    storageCondition: null,
    storageDate: null,
    qcStatus: "pending",
    qcDate: null,
    qcBy: null,
    qcNotes: null,
    expiryDate: null,
    disposedDate: null,
    disposedBy: null,
    disposalMethod: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: "user-1",
    updatedBy: "user-1",
    deletedAt: null,
    metadata: {},
  };
}

Deno.test("registered samples are receivable", () => {
  const sample = makeSample("registered");
  if (!isSampleReceivable(sample.status)) {
    throw new Error("registered should be receivable");
  }
});

Deno.test("already received samples normalize to alreadyReceived", () => {
  const sample = makeSample("received", "2026-06-20T08:00:00.000Z");
  const result = normalizeSampleForReceiving(sample);
  if (!result.alreadyReceived) {
    throw new Error("already received sample should flag alreadyReceived");
  }
  if (result.sample !== sample) {
    throw new Error("already received sample should be returned unchanged");
  }
});

Deno.test("non receivable statuses throw ConflictError", () => {
  const sample = makeSample("in_storage");
  let threw = false;
  try {
    normalizeSampleForReceiving(sample);
  } catch (error) {
    threw = true;
    if (!(error instanceof ConflictError)) {
      throw new Error("expected ConflictError");
    }
  }
  if (!threw) {
    throw new Error("expected conflict for non receivable status");
  }
});

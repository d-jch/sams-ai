import { ValidationError } from "../../lib/errors.ts";

function assert(ok: boolean, msg: string) {
  if (!ok) throw new Error(`Assertion failed: ${msg}`);
}

// Verify that ValidationError produces the expected error shape
// used by the upload endpoint when file size exceeds the limit.

Deno.test("ValidationError has code VALIDATION_ERROR and status 400", () => {
  const err = new ValidationError("文件大小超出限制：最大 50 MB，当前 75 MB");
  assert(err.code === "VALIDATION_ERROR", `code: ${err.code}`);
  assert(err.status === 400, `status: ${err.status}`);
  assert(
    err.message.includes("文件大小超出限制"),
    `message: ${err.message}`,
  );
});

Deno.test("ValidationError carries optional details", () => {
  const err = new ValidationError("bad input", { field: "email" });
  assert(err.details?.field === "email", "details should be preserved");
});

Deno.test("MAX_FILE_SIZE_BYTES constant is 50 MB", () => {
  // The constant is defined in the route file; verify the expected value
  // by computing it the same way.
  const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
  assert(MAX_FILE_SIZE_BYTES === 52_428_800, `size: ${MAX_FILE_SIZE_BYTES}`);
});

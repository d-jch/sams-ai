import { paginateParams } from "../../lib/pagination.ts";

function assertEquals<T>(actual: T, expected: T) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

Deno.test("paginateParams falls back to safe defaults for invalid input", () => {
  assertEquals(paginateParams("abc", "xyz"), {
    page: 1,
    limit: 20,
    offset: 0,
  });
});

Deno.test("paginateParams clamps negative and oversized values", () => {
  assertEquals(paginateParams("-10", "500"), {
    page: 1,
    limit: 100,
    offset: 0,
  });
});

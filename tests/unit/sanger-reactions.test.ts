import {
  blankSangerReaction,
  filterActiveSangerReactions,
} from "../../lib/sanger_reactions.ts";

function assertEquals<T>(actual: T, expected: T) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

Deno.test("blank Sanger rows with only default select values are ignored", () => {
  assertEquals(filterActiveSangerReactions([blankSangerReaction()]), []);
});

Deno.test("draft rows with non-required fields are preserved", () => {
  const reaction = blankSangerReaction();
  reaction.vectorName = "PMD19-T";

  assertEquals(filterActiveSangerReactions([reaction]), [reaction]);
});

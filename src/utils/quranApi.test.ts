import assert from "node:assert/strict";
import test from "node:test";
import { getSurahStartPage, normalizeQuranMeta } from "./quranApi";

test("normalizes the API hizbQuarters field and derives hizb starts from each four quarters", () => {
  // These are the first eight references returned by the live AlQuran Cloud metadata endpoint.
  const sourceQuarterReferences = [
    { surah: 1, ayah: 1 },
    { surah: 2, ayah: 26 },
    { surah: 2, ayah: 44 },
    { surah: 2, ayah: 60 },
    { surah: 2, ayah: 75 },
    { surah: 2, ayah: 92 },
    { surah: 2, ayah: 106 },
    { surah: 2, ayah: 124 },
  ];

  const normalized = normalizeQuranMeta({
    hizbQuarters: { count: 8, references: sourceQuarterReferences },
  });

  assert.deepEqual(normalized.quarters, {
    count: 8,
    references: sourceQuarterReferences,
  });
  assert.deepEqual(normalized.hizbs, {
    count: 2,
    references: [sourceQuarterReferences[0], sourceQuarterReferences[4]],
  });
});

test("keeps already-normalized quarter metadata when present", () => {
  const references = [
    { surah: 1, ayah: 1 },
    { surah: 2, ayah: 26 },
    { surah: 2, ayah: 44 },
    { surah: 2, ayah: 60 },
  ];
  const normalized = normalizeQuranMeta({
    quarters: { count: 4, references },
    hizbs: { count: 1, references: [references[0]] },
  });

  assert.equal(normalized.quarters.count, 4);
  assert.deepEqual(normalized.hizbs.references, [references[0]]);
});

test("finds a surah start inside the preceding page-reference range", () => {
  // These source references correspond to pages 104–108; the page number is relative to this slice.
  const sourcePageReferences = [
    { surah: 4, ayah: 163 },
    { surah: 4, ayah: 171 },
    { surah: 4, ayah: 176 },
    { surah: 5, ayah: 3 },
    { surah: 5, ayah: 6 },
  ];
  const pages = { count: 604, references: sourcePageReferences };

  assert.equal(getSurahStartPage(pages, 5), 3);
});

test("returns null when no page references are available", () => {
  assert.equal(getSurahStartPage({ count: 0, references: [] }, 1), null);
});

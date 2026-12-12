import { PrecisionSamplingSketchImpl } from "./engine";
import { assert } from "assert";

// Helper to generate a stream of items
function generateStream(pattern: [string, number][]): string[] {
  const stream: string[] = [];
  for (const [item, count] of pattern) {
    for (let i = 0; i < count; i++) {
      stream.push(item);
    }
  }
  return stream;
}

// Test 1: Basic frequency estimation
(() => {
  const sketch = new PrecisionSamplingSketchImpl({ levels: 10, seed: 42 });
  const stream = generateStream([
    ["a", 500],
    ["b", 300],
    ["c", 200],
    ["d", 50],
    ["e", 50],
  ]);
  for (const item of stream) sketch.add(item);

  const actual = { a: 500, b: 300, c: 200, d: 50, e: 50 };
  for (const [item, count] of Object.entries(actual)) {
    const est = sketch.estimate(item);
    const relError = Math.abs(est - count) / count;
    assert(
      relError < 0.2,
      `Estimate for ${item} deviates more than 20%: actual=${count}, est=${est}`
    );
  }
  console.log("Test 1 passed: Basic frequency estimation within 20% error.");
})();

// Test 2: Heavy hitters detection
(() => {
  const sketch = new PrecisionSamplingSketchImpl({ levels: 12, seed: 99 });
  const stream = generateStream([
    ["x", 1000],
    ["y", 800],
    ["z", 200],
  ]);
  for (const item of stream) sketch.add(item);

  const heavy = sketch.getHeavyHitters(900);
  assert.deepStrictEqual(heavy.sort(), ["x", "y"].sort(), "Heavy hitters mismatch");
  console.log("Test 2 passed: Heavy hitters correctly identified.");
})();

// Test 3: Empty stream
(() => {
  const sketch = new PrecisionSamplingSketchImpl({ levels: 8, seed: 7 });
  assert.strictEqual(sketch.estimate("any"), 0, "Estimate on empty stream should be 0");
  console.log("Test 3 passed: Empty stream handled correctly.");
})();

// Test 4: Single high‑frequency item
(() => {
  const sketch = new PrecisionSamplingSketchImpl({ levels: 10, seed: 123 });
  const stream = Array(1000).fill("singleton");
  for (const item of stream) sketch.add(item);

  const est = sketch.estimate("singleton");
  const relError = Math.abs(est - 1000) / 1000;
  assert(
    relError < 0.1,
    `Estimate for singleton deviates more than 10%: est=${est}`
  );
  console.log("Test 4 passed: Single high‑frequency item estimated accurately.");
})();

// Test 5: Low‑frequency item
(() => {
  const sketch = new PrecisionSamplingSketchImpl({ levels: 10, seed: 321 });
  const stream = ["rare"];
  for (const item of stream) sketch.add(item);

  const est = sketch.estimate("rare");
  assert(
    Math.abs(est - 1) <= 1,
    `Estimate for rare item out of acceptable range: est=${est}`
  );
  console.log("Test 5 passed: Low‑frequency item handled within acceptable error.");
})();

// Test 6: Determinism with same seed
(() => {
  const sketch1 = new PrecisionSamplingSketchImpl({ levels: 10, seed: 555 });
  const sketch2 = new PrecisionSamplingSketchImpl({ levels: 10, seed: 555 });
  const stream = generateStream([["a", 100], ["b", 200]]);
  for (const item of stream) {
    sketch1.add(item);
    sketch2.add(item);
  }
  for (const item of ["a", "b"]) {
    assert.strictEqual(
      sketch1.estimate(item),
      sketch2.estimate(item),
      `Estimates differ for item ${item} with same seed`
    );
  }
  console.log("Test 6 passed: Deterministic behavior with same seed.");
})();

console.log("All tests passed successfully.");

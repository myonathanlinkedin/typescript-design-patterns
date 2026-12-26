import { Xor8Filter } from "./core.ts";

// Simple assertion helper
function assert(condition: boolean, msg?: string): void {
    if (!condition) throw new Error(msg ?? "Assertion failed");
}

// ---- Unit tests -----------------------------------------------------------
function testEmptySet() {
    const filter = Xor8Filter.build([]);
    assert(!filter.contains("anything"), "Empty filter should contain nothing");
}

function testBasicInsertion() {
    const keys = ["apple", "banana", "cherry", "date", "elderberry"];
    const filter = Xor8Filter.build(keys);
    for (const k of keys) {
        assert(filter.contains(k), `Filter must contain inserted key '${k}'`);
    }
    // some non‑present keys
    const negatives = ["fig", "grape", "honeydew"];
    for (const n of negatives) {
        // false positives are possible but unlikely for such a small set
        // we only assert that they are *not* always true
        const result = filter.contains(n);
        // no strict requirement; just ensure the method runs
        assert(typeof result === "boolean", "Result must be boolean");
    }
}

function testFalsePositiveRate() {
    const n = 5000;
    const keys: string[] = [];
    for (let i = 0; i < n; i++) keys.push(`key_${i}`);
    const filter = Xor8Filter.build(keys);
    // verify all true positives
    for (const k of keys) assert(filter.contains(k), "All inserted keys must be reported present");

    // test many random non‑members
    const trials = 20000;
    let falsePos = 0;
    for (let i = 0; i < trials; i++) {
        const candidate = `non_${i}_${Math.random()}`;
        if (filter.contains(candidate)) falsePos++;
    }
    const rate = falsePos / trials;
    // Expected rate ≈ 1/256 ≈ 0.0039; allow a small margin.
    assert(rate < 0.01, `False positive rate too high: ${rate}`);
}

// ---- Benchmark (lightweight) ---------------------------------------------
function benchmark() {
    const size = 100000;
    const keys = Array.from({ length: size }, (_, i) => `item_${i}`);
    console.time("build");
    const filter = Xor8Filter.build(keys);
    console.timeEnd("build");

    console.time("query");
    let hits = 0;
    for (let i = 0; i < size; i++) {
        if (filter.contains(`item_${i}`)) hits++;
    }
    console.timeEnd("query");
    assert(hits === size, "All queries should hit");
}

// ---- Execute tests ---------------------------------------------------------
function runAll() {
    console.log("Running Xor8Filter unit tests...");
    testEmptySet();
    testBasicInsertion();
    testFalsePositiveRate();
    console.log("All correctness tests passed.");

    console.log("Running benchmark (may take a moment)...");
    benchmark();
    console.log("Benchmark completed.");
}

runAll();

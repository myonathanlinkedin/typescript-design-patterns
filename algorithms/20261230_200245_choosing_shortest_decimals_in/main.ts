import { floatToShortestString, convertFloatArray } from "./core";
import * as assert from "assert";

/* ---------- Unit Tests ---------- */

// Helper to test round‑trip property (except NaN).
function assertRoundTrip(value: number, str: string): void {
    if (Number.isNaN(value)) {
        assert.strictEqual(str, "NaN", `NaN should stringify to "NaN"`);
        return;
    }
    if (!Number.isFinite(value)) {
        const expected = value > 0 ? "Infinity" : "-Infinity";
        assert.strictEqual(str, expected, `Infinity sign mismatch`);
        return;
    }
    if (Object.is(value, -0)) {
        assert.strictEqual(str, "-0", `-0 should stringify to "-0"`);
        assert.strictEqual(Object.is(parseFloat(str), -0), true, `Parsed -0 mismatch`);
        return;
    }
    // Normal numbers
    assert.strictEqual(parseFloat(str), value, `Round‑trip failed for ${value}`);
}

// Deterministic edge cases
const edgeCases: number[] = [
    0,
    -0,
    1,
    -1,
    123.456,
    -123.456,
    1e20,
    -1e-20,
    Number.MAX_VALUE,
    Number.MIN_VALUE, // smallest positive subnormal
    Number.MIN_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER,
    Math.PI,
    Math.E,
    NaN,
    Infinity,
    -Infinity,
];

for (const v of edgeCases) {
    const s = floatToShortestString(v);
    assertRoundTrip(v, s);
}

// Randomized testing
function randomDouble(): number {
    // Generate a random 64‑bit pattern and interpret as double.
    const hi = Math.floor(Math.random() * 0x100000000);
    const lo = Math.floor(Math.random() * 0x100000000);
    const buffer = new ArrayBuffer(8);
    const view = new DataView(buffer);
    view.setUint32(0, hi);
    view.setUint32(4, lo);
    return view.getFloat64(0, false); // big‑endian
}

for (let i = 0; i < 1000; ++i) {
    const v = randomDouble();
    const s = floatToShortestString(v);
    // NaN values have many bit patterns; we only check the string literal.
    if (Number.isNaN(v)) {
        assert.strictEqual(s, "NaN");
    } else {
        assertRoundTrip(v, s);
    }
}

// Vector lane conversion test
const lane = new Float64Array([Math.PI, -0, 1e-10, Number.MAX_VALUE, NaN, Infinity]);
const laneStrings = convertFloatArray(lane);
assert.strictEqual(laneStrings.length, lane.length);
for (let i = 0; i < lane.length; ++i) {
    assertRoundTrip(lane[i], laneStrings[i]);
}

/* ---------- Simple Benchmark ---------- */
function benchmark(iterations: number): void {
    const size = 1_000_000;
    const data = new Float64Array(size);
    for (let i = 0; i < size; ++i) {
        data[i] = (Math.random() - 0.5) * 1e300; // wide range
    }
    const start = process.hrtime.bigint();
    for (let i = 0; i < iterations; ++i) {
        convertFloatArray(data);
    }
    const end = process.hrtime.bigint();
    const ms = Number(end - start) / 1_000_000;
    console.log(`Benchmark: ${iterations} × ${size} conversions took ${ms.toFixed(2)} ms`);
}

// Run a modest benchmark when executed directly.
if (require.main === module) {
    console.log("Running unit tests...");
    console.log("All assertions passed.");
    benchmark(3);
}

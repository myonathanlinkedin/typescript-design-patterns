import {
    fnv1a64,
    minHashSketch,
    jaccardIndex,
    mashDistance,
    mashDistanceFromSketches,
    Sketch,
} from "./core";

// Simple assertion helper
function assert(condition: boolean, message: string): void {
    if (!condition) throw new Error("Assertion failed: " + message);
}

// Unit Tests ---------------------------------------------------------

// Test 1: identical sequences → distance 0
(function testIdentical() {
    const seq = "ACGTACGTACGT";
    const k = 3;
    const sketchSize = 100;
    const s1 = minHashSketch(seq, k, sketchSize);
    const s2 = minHashSketch(seq, k, sketchSize);
    const j = jaccardIndex(s1, s2);
    const d = mashDistanceFromSketches(s1, s2, k);
    assert(j === 1, "Identical sketches should have J=1");
    assert(d === 0, "Identical sketches should have distance 0");
})();

// Test 2: completely disjoint sequences → distance Infinity
(function testDisjoint() {
    const seqA = "AAAAAA";
    const seqB = "CCCCCC";
    const k = 2;
    const sketchSize = 10;
    const sA = minHashSketch(seqA, k, sketchSize);
    const sB = minHashSketch(seqB, k, sketchSize);
    const j = jaccardIndex(sA, sB);
    const d = mashDistanceFromSketches(sA, sB, k);
    assert(j === 0, "Disjoint sketches should have J=0");
    assert(!isFinite(d), "Disjoint sketches should have infinite distance");
})();

// Test 3: partial overlap
(function testPartial() {
    const seq1 = "ACGTACGT";
    const seq2 = "ACGTGGGG";
    const k = 3;
    const sketchSize = 50;
    const s1 = minHashSketch(seq1, k, sketchSize);
    const s2 = minHashSketch(seq2, k, sketchSize);
    const j = jaccardIndex(s1, s2);
    const d = mashDistanceFromSketches(s1, s2, k);
    assert(j > 0 && j < 1, "Partial overlap should give 0<J<1");
    assert(d > 0 && d < Infinity, "Partial overlap should give finite positive distance");
})();

// Test 4: sequence shorter than k → empty sketch
(function testShortSeq() {
    const seq = "AC";
    const k = 5;
    const sketchSize = 10;
    const sketch = minHashSketch(seq, k, sketchSize);
    assert(sketch.length === 0, "Short sequence should yield empty sketch");
    const j = jaccardIndex(sketch, sketch);
    const d = mashDistanceFromSketches(sketch, sketch, k);
    assert(j === 1, "Empty vs empty sketches J should be 1");
    assert(d === 0, "Empty vs empty sketches distance should be 0");
})();

// Test 5: deterministic hash
(function testHashDeterminism() {
    const s = "ACGT";
    const h1 = fnv1a64(s);
    const h2 = fnv1a64(s);
    assert(h1 === h2, "Hash must be deterministic");
})();

// Benchmark -----------------------------------------------------------

function randomDNA(length: number): string {
    const bases = ["A", "C", "G", "T"];
    let out = "";
    for (let i = 0; i < length; i++) {
        out += bases[Math.floor(Math.random() * 4)];
    }
    return out;
}

(function benchmark() {
    const seqLen = 100_000;
    const k = 21;
    const sketchSize = 500;
    const seq = randomDNA(seqLen);
    console.time("Sketch 100k bp");
    const sketch = minHashSketch(seq, k, sketchSize);
    console.timeEnd("Sketch 100k bp");
    assert(sketch.length === sketchSize, "Benchmark sketch size mismatch");
})();

// Entry point (run when executed directly)
if (require.main === module) {
    console.log("All tests passed.");
}

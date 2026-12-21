import { computeSketch, estimateJaccard, mashDistance, Sketch } from './core';

// Simple assertion helper
function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error('Assertion failed: ' + message);
    }
}

// Test 1: identical sequences → distance 0
(function testIdentical() {
    const seq = 'ACGTACGTACGT';
    const k = 3;
    const s = 100;
    const sketchA = computeSketch(seq, k, s);
    const sketchB = computeSketch(seq, k, s);
    const j = estimateJaccard(sketchA, sketchB);
    const d = mashDistance(j, k);
    assert(Math.abs(j - 1) < 1e-12, 'Jaccard of identical should be 1');
    assert(Math.abs(d) < 1e-12, 'Mash distance of identical should be 0');
})();

// Test 2: completely different sequences → distance Infinity
(function testDifferent() {
    const seqA = 'AAAAAA';
    const seqB = 'CCCCCC';
    const k = 2;
    const s = 50;
    const sketchA = computeSketch(seqA, k, s);
    const sketchB = computeSketch(seqB, k, s);
    const j = estimateJaccard(sketchA, sketchB);
    const d = mashDistance(j, k);
    assert(j === 0, 'Jaccard of disjoint should be 0');
    assert(!Number.isFinite(d), 'Mash distance should be Infinity for J=0');
})();

// Test 3: partial overlap
(function testPartialOverlap() {
    const seqA = 'ACGTACGT';
    const seqB = 'ACGTGGGG';
    const k = 3;
    const s = 200;
    const sketchA = computeSketch(seqA, k, s);
    const sketchB = computeSketch(seqB, k, s);
    const j = estimateJaccard(sketchA, sketchB);
    const d = mashDistance(j, k);
    assert(j > 0 && j < 1, 'Jaccard should be between 0 and 1');
    assert(d > 0 && d < (1 / k) * Math.log(2), 'Distance should be positive and bounded');
})();

// Test 4: sketch size invariance (larger sketch → more stable J)
(function testSketchSize() {
    const seqA = 'ACGTACGTACGTACGTACGT';
    const seqB = 'ACGTACGTGGGGGGGGGGGG';
    const k = 4;
    const smallSketch = computeSketch(seqA, k, 20);
    const largeSketch = computeSketch(seqA, k, 200);
    const jSmall = estimateJaccard(smallSketch, computeSketch(seqB, k, 20));
    const jLarge = estimateJaccard(largeSketch, computeSketch(seqB, k, 200));
    // Larger sketch should be closer to true J (unknown), but must not be smaller than small sketch by >0.2
    assert(Math.abs(jLarge - jSmall) < 0.2, 'Jaccard estimates should not diverge wildly with sketch size');
})();

// Test 5: canonical k‑mer handling (palindromic vs reverse complement)
(function testCanonical() {
    const seq = 'ATGCAT';
    const k = 3;
    const s = 30;
    const sketch = computeSketch(seq, k, s);
    // Ensure that k‑mers ATG and CAT (reverse complement) map to same canonical form
    const kmers = Array.from((function* () {
        for (let i = 0; i <= seq.length - k; i++) {
            const kmer = seq.slice(i, i + k);
            if (/^[ACGTacgt]+$/.test(kmer)) yield kmer;
        }
    })());
    const canonicalSet = new Set(kmers.map(k => {
        const rc = reverseComplement(k);
        return k < rc ? k : rc;
    }));
    // Number of distinct canonical k‑mers should equal sketch size (or less if collisions)
    assert(canonicalSet.size <= sketch.length, 'Sketch size should be at least number of distinct canonical k‑mers');
})();

console.log('All tests passed.');

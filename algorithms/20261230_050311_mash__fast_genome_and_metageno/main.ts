import {
    computeSketch,
    estimateJaccard,
    mashDistance,
    mashDistanceFromSeq,
    Sketch,
} from './core.js';

// Simple assertion helper.
function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error('Assertion failed: ' + message);
    }
}

// Unit tests.
function testKmerHashes(): void {
    const seq = 'ACGTACGT';
    const k = 3;
    const hashes = computeSketch(seq, k, 5);
    assert(hashes.length === 5, 'Sketch size should be 5');
    // All hashes must be unique for this synthetic example.
    const uniq = new Set<string>(hashes.map((h) => h.toString()));
    assert(uniq.size === hashes.length, 'Sketch hashes must be unique');
}

function testIdenticalSequences(): void {
    const seq = 'ATGCGATGACCTGACTG';
    const k = 5;
    const sketchSize = 100;
    const d = mashDistanceFromSeq(seq, seq, k, sketchSize);
    assert(d === 0, 'Distance between identical sequences must be 0');
}

function testDifferentSequences(): void {
    const seqA = 'ATGCGATGACCTGACTG';
    const seqB = 'GGTACCAGTTGACCTGA';
    const k = 5;
    const sketchSize = 200;
    const d = mashDistanceFromSeq(seqA, seqB, k, sketchSize);
    assert(d > 0 && d < Infinity, 'Distance between different sequences must be finite and >0');
    const sketchA = computeSketch(seqA, k, sketchSize);
    const sketchB = computeSketch(seqB, k, sketchSize);
    const j = estimateJaccard(sketchA, sketchB);
    const dFromJ = mashDistance(j, k);
    assert(Math.abs(d - dFromJ) < 1e-12, 'Distance derived from Jaccard must match');
}

function testEdgeCases(): void {
    const empty = '';
    const k = 4;
    const sketchSize = 10;
    const sketchEmpty = computeSketch(empty, k, sketchSize);
    assert(sketchEmpty.length === 0, 'Empty sequence yields empty sketch');

    const short = 'ACG';
    const sketchShort = computeSketch(short, k, sketchSize);
    assert(sketchShort.length === 0, 'Sequence shorter than k yields empty sketch');

    const seqA = 'AAAAAA';
    const seqB = 'TTTTTT';
    const d = mashDistanceFromSeq(seqA, seqB, k, sketchSize);
    assert(d === Infinity, 'Completely disjoint sketches give infinite distance');
}

// Run all tests.
function runTests(): void {
    console.log('Running Mash MinHash tests...');
    testKmerHashes();
    testIdenticalSequences();
    testDifferentSequences();
    testEdgeCases();
    console.log('All tests passed.');
}

// Entry point.
runTests();

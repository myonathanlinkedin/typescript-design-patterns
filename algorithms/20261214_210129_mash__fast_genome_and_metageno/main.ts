import {
    hashKmer,
    getKmers,
    buildSketch,
    estimateJaccard,
    mashDistance,
    Sketch
} from "./core.ts";

/**
 * Simple assertion helper. Throws on failure.
 */
function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error("Assertion failed: " + message);
    }
}

/**
 * Unit tests covering edge cases and typical usage.
 */
function runTests(): void {
    // Test k‑mer extraction
    assert(JSON.stringify(getKmers("ACGT", 2)) === JSON.stringify(["AC","CG","GT"]), "k‑mer extraction 2");
    assert(getKmers("A", 2).length === 0, "k‑mer extraction with short seq");

    // Test deterministic hashing
    const h1 = hashKmer("AAA");
    const h2 = hashKmer("AAA");
    const h3 = hashKmer("AAC");
    assert(h1 === h2, "hash consistency");
    assert(h1 !== h3, "hash difference");

    // Test sketch building
    const seq1 = "ACGTACGTACGT";
    const sketch1 = buildSketch(seq1, 3, 5);
    const sketch2 = buildSketch(seq1, 3, 5);
    assert(sketch1.length === 5, "sketch size");
    assert(JSON.stringify(sketch1) === JSON.stringify(sketch2), "identical sketches");

    // Identical sequences → Jaccard = 1, distance = 0
    const Jident = estimateJaccard(sketch1, sketch2);
    const Dident = mashDistance(sketch1, sketch2, 3);
    assert(Math.abs(Jident - 1) < 1e-12, "Jaccard identical");
    assert(Math.abs(Dident) < 1e-12, "Mash distance identical");

    // Completely different sequences
    const seqA = "AAAAAAAAAA";
    const seqB = "TTTTTTTTTT";
    const sketchA = buildSketch(seqA, 4, 10);
    const sketchB = buildSketch(seqB, 4, 10);
    const Jdiff = estimateJaccard(sketchA, sketchB);
    const Ddiff = mashDistance(sketchA, sketchB, 4);
    assert(Jdiff === 0, "Jaccard disjoint");
    assert(!Number.isFinite(Ddiff), "Mash distance infinite for disjoint");

    // Partial overlap test
    const seqX = "ACGTACGT";
    const seqY = "ACGTGGGG";
    const sketchX = buildSketch(seqX, 3, 20);
    const sketchY = buildSketch(seqY, 3, 20);
    const Jxy = estimateJaccard(sketchX, sketchY);
    const Dxy = mashDistance(sketchX, sketchY, 3);
    assert(Jxy > 0 && Jxy < 1, "Jaccard partial");
    assert(Dxy > 0 && Dxy < Number.POSITIVE_INFINITY, "Mash distance partial");

    console.log("All tests passed.");
}

/**
 * Demonstration entry point.
 */
function demo(): void {
    const genomeA = "ACGTACGTGACGTTACGATCGATCGATCGATCGATCGATCGATCGATCGA";
    const genomeB = "ACGTACGTGACGTTACGATCGATCGATCGATCGATCGATCGATCGATCGA"; // identical
    const genomeC = "TTTTGGGGCCCCAAAATTTTGGGGCCCCAAAATTTTGGGGCCCCAAAATTT";

    const k = 5;
    const sketchSize = 100;

    const sketchA = buildSketch(genomeA, k, sketchSize);
    const sketchB = buildSketch(genomeB, k, sketchSize);
    const sketchC = buildSketch(genomeC, k, sketchSize);

    console.log("J(A,B) =", estimateJaccard(sketchA, sketchB).toFixed(4));
    console.log("Mash(A,B) =", mashDistance(sketchA, sketchB, k).toFixed(4));

    console.log("J(A,C) =", estimateJaccard(sketchA, sketchC).toFixed(4));
    console.log("Mash(A,C) =", mashDistance(sketchA, sketchC, k).toFixed(4));
}

// Execute
runTests();
demo();

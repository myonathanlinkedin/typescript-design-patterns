export type Sketch = readonly bigint[];

const FNV_OFFSET_BASIS_64 = 0xcbf29ce484222325n;
const FNV_PRIME_64 = 0x100000001b3n;

/**
 * Compute 64‑bit FNV‑1a hash of a string.
 * Returns a non‑negative bigint.
 */
export function fnv1a64(str: string): bigint {
    let hash = FNV_OFFSET_BASIS_64;
    for (let i = 0; i < str.length; i++) {
        hash ^= BigInt(str.charCodeAt(i));
        hash = (hash * FNV_PRIME_64) & 0xFFFFFFFFFFFFFFFFn; // modulo 2^64
    }
    return hash;
}

/**
 * Generate all k‑mer hashes of a DNA sequence.
 * Non‑canonical k‑mers are used (no reverse‑complement handling).
 */
export function kmerHashes(seq: string, k: number): bigint[] {
    if (k <= 0) {
        throw new Error('k must be positive');
    }
    const n = seq.length;
    if (n < k) {
        return [];
    }
    const hashes: bigint[] = new Array(n - k + 1);
    for (let i = 0; i <= n - k; i++) {
        const kmer = seq.slice(i, i + k);
        hashes[i] = fnv1a64(kmer);
    }
    return hashes;
}

/**
 * Compute a MinHash sketch of fixed size from a sequence.
 * The sketch consists of the smallest `sketchSize` hash values.
 */
export function computeSketch(seq: string, k: number, sketchSize: number): Sketch {
    if (sketchSize <= 0) {
        throw new Error('sketchSize must be positive');
    }
    const hashes = kmerHashes(seq, k);
    if (hashes.length === 0) {
        return [] as Sketch;
    }
    // Keep only the smallest `sketchSize` values.
    const sorted = hashes.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const limited = sorted.slice(0, Math.min(sketchSize, sorted.length));
    // Ensure deterministic ordering.
    return Object.freeze(limited);
}

/**
 * Estimate Jaccard index from two sketches of equal size.
 * Uses the proportion of shared hash values.
 */
export function estimateJaccard(a: Sketch, b: Sketch): number {
    if (a.length !== b.length) {
        throw new Error('Sketches must have equal length');
    }
    if (a.length === 0) {
        return 0;
    }
    let i = 0;
    let j = 0;
    let intersect = 0;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) {
            intersect++;
            i++;
            j++;
        } else if (a[i] < b[j]) {
            i++;
        } else {
            j++;
        }
    }
    return intersect / a.length;
}

/**
 * Convert an estimated Jaccard index to Mash distance.
 * Formula: D = - (1/k) * ln( (2 * J) / (1 + J) )
 * Returns Infinity when J == 0.
 */
export function mashDistance(jaccard: number, k: number): number {
    if (k <= 0) {
        throw new Error('k must be positive');
    }
    if (jaccard <= 0) {
        return Infinity;
    }
    if (jaccard >= 1) {
        return 0;
    }
    const numerator = 2 * jaccard;
    const denominator = 1 + jaccard;
    const value = numerator / denominator;
    return -Math.log(value) / k;
}

/**
 * Convenience function: compute Mash distance directly from two sequences.
 */
export function mashDistanceFromSeq(
    seqA: string,
    seqB: string,
    k: number,
    sketchSize: number
): number {
    const sketchA = computeSketch(seqA, k, sketchSize);
    const sketchB = computeSketch(seqB, k, sketchSize);
    const j = estimateJaccard(sketchA, sketchB);
    return mashDistance(j, k);
}

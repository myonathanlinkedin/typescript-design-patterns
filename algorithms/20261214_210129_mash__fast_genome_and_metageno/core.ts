export type Sketch = readonly bigint[];

/**
 * Convert a nucleotide character to a 2‑bit value.
 * Supports A, C, G, T (case‑insensitive). Other characters map to 0.
 */
function nuc2bits(ch: string): number {
    switch (ch.toUpperCase()) {
        case 'A': return 0;
        case 'C': return 1;
        case 'G': return 2;
        case 'T': return 3;
        default: return 0;
    }
}

/**
 * Encode a k‑mer into a base‑4 integer (as bigint) and then mix it
 * with SplitMix64 to obtain a 64‑bit hash.
 */
export function hashKmer(kmer: string): bigint {
    let val = 0n;
    for (const c of kmer) {
        val = (val << 2n) + BigInt(nuc2bits(c));
    }
    // SplitMix64 mixing
    let z = (val + 0x9e3779b97f4a7c15n) & 0xFFFFFFFFFFFFFFFFn;
    z = (z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n & 0xFFFFFFFFFFFFFFFFn;
    z = (z ^ (z >> 27n)) * 0x94d049bb133111ebn & 0xFFFFFFFFFFFFFFFFn;
    return (z ^ (z >> 31n)) & 0xFFFFFFFFFFFFFFFFn;
}

/**
 * Generate all k‑mers of a DNA string.
 * Overlapping k‑mers are produced; if seq.length < k an empty array is returned.
 */
export function getKmers(seq: string, k: number): string[] {
    const n = seq.length;
    if (k <= 0 || n < k) return [];
    const kmers: string[] = new Array(n - k + 1);
    for (let i = 0; i <= n - k; ++i) {
        kmers[i] = seq.substring(i, i + k);
    }
    return kmers;
}

/**
 * Build a MinHash sketch of size `sketchSize` from a DNA sequence.
 * The sketch consists of the `sketchSize` smallest hash values (ascending order).
 * If the number of distinct k‑mers is less than `sketchSize`, all hashes are kept.
 */
export function buildSketch(seq: string, k: number, sketchSize: number): Sketch {
    if (sketchSize <= 0) return [] as Sketch;
    const hashes: bigint[] = [];
    const kmers = getKmers(seq, k);
    for (const kmer of kmers) {
        hashes.push(hashKmer(kmer));
    }
    hashes.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const trimmed = hashes.slice(0, sketchSize);
    return Object.freeze(trimmed) as Sketch;
}

/**
 * Estimate the Jaccard index from two sketches.
 * Both sketches must be of the same size; otherwise the smaller size is used for denominator.
 */
export function estimateJaccard(a: Sketch, b: Sketch): number {
    const len = Math.min(a.length, b.length);
    if (len === 0) return 0;
    let i = 0, j = 0, intersect = 0;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) {
            ++intersect; ++i; ++j;
        } else if (a[i] < b[j]) {
            ++i;
        } else {
            ++j;
        }
    }
    return intersect / len;
}

/**
 * Compute the Mash distance from the estimated Jaccard index.
 * Formula: D = - (1/k) * ln( (2 * J) / (1 + J) )
 * Returns Number.POSITIVE_INFINITY when J <= 0 (no overlap).
 */
export function mashDistance(a: Sketch, b: Sketch, k: number): number {
    const J = estimateJaccard(a, b);
    if (J <= 0) return Number.POSITIVE_INFINITY;
    const numerator = 2 * J;
    const denominator = 1 + J;
    const value = numerator / denominator;
    return -Math.log(value) / k;
}

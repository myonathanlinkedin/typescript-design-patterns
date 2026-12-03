export type Sketch = bigint[];

/**
 * 64‑bit FNV‑1a hash (deterministic, no external deps).
 */
export function fnv1a64(str: string): bigint {
    const FNV_OFFSET_BASIS = 0xcbf29ce484222325n;
    const FNV_PRIME = 0x100000001b3n;
    let hash = FNV_OFFSET_BASIS;
    for (let i = 0; i < str.length; i++) {
        hash ^= BigInt(str.charCodeAt(i));
        hash = (hash * FNV_PRIME) & 0xFFFFFFFFFFFFFFFFn; // keep 64‑bit
    }
    return hash;
}

/**
 * Produce a MinHash sketch of a DNA string.
 * @param seq   DNA sequence (A/C/G/T)
 * @param k     k‑mer length (must be >0)
 * @param size  Desired sketch size (number of minima)
 * @returns     Sorted array of the smallest `size` hash values.
 */
export function minHashSketch(seq: string, k: number, size: number): Sketch {
    if (k <= 0) throw new Error("k must be positive");
    if (size <= 0) throw new Error("sketch size must be positive");
    const n = seq.length;
    if (n < k) return []; // no k‑mers

    const hashes: bigint[] = [];
    for (let i = 0; i <= n - k; i++) {
        const kmer = seq.substring(i, i + k);
        hashes.push(fnv1a64(kmer));
    }
    hashes.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    return hashes.slice(0, Math.min(size, hashes.length));
}

/**
 * Estimate the Jaccard index from two sketches of equal size.
 * @param a Sketch A
 * @param b Sketch B
 * @returns  Jaccard similarity (0 ≤ J ≤ 1)
 */
export function jaccardIndex(a: Sketch, b: Sketch): number {
    if (a.length === 0 && b.length === 0) return 1;
    const setA = new Set<string>(a.map(v => v.toString()));
    let intersect = 0;
    for (const v of b) {
        if (setA.has(v.toString())) intersect++;
    }
    const union = a.length + b.length - intersect;
    return union === 0 ? 0 : intersect / union;
}

/**
 * Convert a Jaccard estimate to Mash distance.
 * Mash distance: D = (1/k) * ln( (2·J) / (1+J) )
 * @param j Jaccard index (0 < j ≤ 1)
 * @param k k‑mer size used for sketching
 * @returns  Mash distance (Infinity if j == 0)
 */
export function mashDistance(j: number, k: number): number {
    if (j <= 0) return Infinity;
    return (1 / k) * Math.log((2 * j) / (1 + j));
}

/**
 * Convenience: compute Mash distance directly from two sketches.
 */
export function mashDistanceFromSketches(a: Sketch, b: Sketch, k: number): number {
    const j = jaccardIndex(a, b);
    return mashDistance(j, k);
}

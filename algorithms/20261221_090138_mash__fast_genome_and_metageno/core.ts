export type Sketch = bigint[];

/**
 * Compute the reverse complement of a DNA string.
 */
function reverseComplement(seq: string): string {
    const complement: Record<string, string> = { A: 'T', C: 'G', G: 'C', T: 'A', a: 't', c: 'g', g: 'c', t: 'a' };
    let rc = '';
    for (let i = seq.length - 1; i >= 0; i--) {
        const base = seq[i];
        rc += complement[base] ?? 'N';
    }
    return rc;
}

/**
 * Return the canonical form of a k‑mer (lexicographically smallest of forward and reverse‑complement).
 */
function canonicalKmer(kmer: string): string {
    const rc = reverseComplement(kmer);
    return kmer < rc ? kmer : rc;
}

/**
 * 64‑bit FNV‑1a hash returning a bigint.
 */
function fnv1a64(str: string): bigint {
    const FNV_OFFSET_BASIS = 14695981039346656037n;
    const FNV_PRIME = 1099511628211n;
    const MOD64 = (1n << 64n) - 1n;

    let hash = FNV_OFFSET_BASIS;
    for (let i = 0; i < str.length; i++) {
        hash ^= BigInt(str.charCodeAt(i));
        hash = (hash * FNV_PRIME) & MOD64;
    }
    return hash;
}

/**
 * Generate all canonical k‑mers of a sequence.
 */
function* generateKmers(seq: string, k: number): Generator<string> {
    if (k <= 0 || seq.length < k) return;
    for (let i = 0; i <= seq.length - k; i++) {
        const kmer = seq.slice(i, i + k);
        if (/^[ACGTacgt]+$/.test(kmer)) {
            yield canonicalKmer(kmer);
        }
    }
}

/**
 * Compute a MinHash sketch of a sequence.
 * @param seq DNA sequence (A/C/G/T, case‑insensitive)
 * @param k k‑mer length
 * @param sketchSize number of minimum hashes to retain
 * @returns sorted array of the smallest hash values (ascending)
 */
export function computeSketch(seq: string, k: number, sketchSize: number): Sketch {
    if (sketchSize <= 0) throw new Error('sketchSize must be positive');
    const sketch: bigint[] = [];

    for (const kmer of generateKmers(seq, k)) {
        const h = fnv1a64(kmer);
        if (sketch.length < sketchSize) {
            sketch.push(h);
            if (sketch.length === sketchSize) sketch.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
        } else if (h < sketch[sketchSize - 1]) {
            // replace the largest element
            sketch[sketchSize - 1] = h;
            // bubble the new element up to keep sorted order
            let i = sketchSize - 1;
            while (i > 0 && sketch[i] < sketch[i - 1]) {
                const tmp = sketch[i];
                sketch[i] = sketch[i - 1];
                sketch[i - 1] = tmp;
                i--;
            }
        }
    }
    return sketch;
}

/**
 * Estimate Jaccard index from two sketches of equal size.
 */
export function estimateJaccard(a: Sketch, b: Sketch): number {
    if (a.length !== b.length) throw new Error('Sketches must be of equal size');
    const n = a.length;
    if (n === 0) return 0;
    let i = 0, j = 0, intersect = 0;
    while (i < n && j < n) {
        if (a[i] === b[j]) {
            intersect++;
            i++; j++;
        } else if (a[i] < b[j]) {
            i++;
        } else {
            j++;
        }
    }
    return intersect / n;
}

/**
 * Convert Jaccard index to Mash distance.
 * D = (1/k) * ln( (2 * J) / (1 + J) )
 * Returns Infinity when J == 0 (no shared k‑mers).
 */
export function mashDistance(jaccard: number, k: number): number {
    if (k <= 0) throw new Error('k must be positive');
    if (jaccard <= 0) return Infinity;
    const numerator = 2 * jaccard;
    const denominator = 1 + jaccard;
    const ratio = numerator / denominator;
    return (1 / k) * Math.log(ratio);
}

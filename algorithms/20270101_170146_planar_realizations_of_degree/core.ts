export type DegreeSequence = number[];

/**
 * Checks if a degree sequence is graphic using the Erdős–Gallai theorem.
 * @param seq Degree sequence (array of non‑negative integers).
 * @returns true iff the sequence is graphic.
 */
export function isGraphic(seq: DegreeSequence): boolean {
    const n = seq.length;
    if (n === 0) return true;

    // All degrees must be between 0 and n‑1
    for (const d of seq) {
        if (d < 0 || d > n - 1) return false;
    }

    // Sum of degrees must be even
    const sum = seq.reduce((a, b) => a + b, 0);
    if (sum % 2 !== 0) return false;

    // Sort descending for the theorem
    const d = [...seq].sort((a, b) => b - a);
    const prefix = new Array(n + 1).fill(0);
    for (let i = 1; i <= n; i++) {
        prefix[i] = prefix[i - 1] + d[i - 1];
    }

    // Erdős–Gallai inequality
    for (let k = 1; k <= n; k++) {
        const left = prefix[k];
        // right = k*(k‑1) + Σ_{i=k+1}^{n} min(d_i, k)
        let right = k * (k - 1);
        for (let i = k + 1; i <= n; i++) {
            right += Math.min(d[i - 1], k);
        }
        if (left > right) return false;
    }
    return true;
}

/**
 * Checks if a graphic degree sequence can be realized as a planar graph.
 * Implements necessary conditions:
 *   – graphic (Erdős–Gallai)
 *   – edge bound m ≤ 3n‑6 (for n ≥ 3)
 *   – excludes the two minimal non‑planar degree sequences K5 and K3,3.
 * @param seq Degree sequence.
 * @returns true iff the sequence satisfies the necessary planar conditions.
 */
export function isPlanarGraphic(seq: DegreeSequence): boolean {
    const n = seq.length;
    if (n === 0) return true;
    if (!isGraphic(seq)) return false;

    const m = seq.reduce((a, b) => a + b, 0) / 2; // number of edges

    // Edge bound for planar graphs
    if (n >= 3 && m > 3 * n - 6) return false;

    // Exclude K5 and K3,3 degree sequences (minimal non‑planar)
    const sorted = [...seq].sort((a, b) => b - a);
    const k5 = [4, 4, 4, 4, 4];
    const k33 = [3, 3, 3, 3, 3, 3];
    if (arraysEqual(sorted, k5) || arraysEqual(sorted, k33)) return false;

    return true;
}

/**
 * Checks if a graphic degree sequence can be realized as an outerplanar graph.
 * Uses the stricter edge bound m ≤ 2n‑3 (valid for n ≥ 2) together with graphicness.
 * @param seq Degree sequence.
 * @returns true iff the sequence satisfies outerplanar necessary conditions.
 */
export function isOuterplanarGraphic(seq: DegreeSequence): boolean {
    const n = seq.length;
    if (n === 0) return true;
    if (!isGraphic(seq)) return false;

    const m = seq.reduce((a, b) => a + b, 0) / 2;

    // Edge bound for outerplanar graphs
    if (n >= 2 && m > 2 * n - 3) return false;

    // K4 is the smallest non‑outerplanar planar graph; its degree seq is [3,3,3,3]
    const sorted = [...seq].sort((a, b) => b - a);
    const k4 = [3, 3, 3, 3];
    if (arraysEqual(sorted, k4)) return false;

    return true;
}

/**
 * Utility: shallow equality of two number arrays after sorting descending.
 */
function arraysEqual(a: number[], b: number[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return false;
    }
    return true;
}

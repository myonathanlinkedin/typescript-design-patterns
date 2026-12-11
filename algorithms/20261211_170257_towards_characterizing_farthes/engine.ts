import { Point, Edge, Graph } from "./types";

/**
 * Compute the squared Euclidean distance between two points.
 * Returns Infinity if dimensions differ (invalid input).
 */
function distanceSq(a: Point, b: Point): number {
    if (a.length !== b.length) {
        return Infinity;
    }
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
        const d = a[i] - b[i];
        sum += d * d;
    }
    return sum;
}

/**
 * Build the directed farthest‑neighbor graph (FNG) for a set of points.
 *
 * For each point `p_i` we locate the maximal distance `maxDist_i` to any other point.
 * All points `p_j` achieving that distance become outgoing neighbours of `p_i`.
 *
 * Time   : Θ(n²) – we examine every unordered pair once.
 * Space  : Θ(n + e) where `e` is the number of directed edges (≤ n·(n‑1)).
 *
 * @param points Array of points (each a numeric coordinate vector).
 * @returns A `Graph` object containing the original points and directed edges.
 */
export function computeFarthestNeighborGraph(points: Point[]): Graph {
    const n = points.length;
    const edges: Edge[] = [];

    // Edge case: 0 or 1 point → no edges.
    if (n <= 1) {
        return { nodes: points.slice(), edges };
    }

    // For each source point, track its farthest distance and the list of destinations.
    for (let i = 0; i < n; i++) {
        let maxDist = -1;
        const farthestIndices: number[] = [];

        for (let j = 0; j < n; j++) {
            if (i === j) continue;
            const d = distanceSq(points[i], points[j]);

            if (d > maxDist) {
                maxDist = d;
                farthestIndices.length = 0; // reset list
                farthestIndices.push(j);
            } else if (d === maxDist) {
                farthestIndices.push(j);
            }
        }

        // Record directed edges from i to each farthest neighbour.
        for (const j of farthestIndices) {
            edges.push({ from: i, to: j, distanceSq: maxDist });
        }
    }

    return { nodes: points.slice(), edges };
}

/**
 * Convert a directed farthest‑neighbor graph into an undirected version.
 * An undirected edge exists iff at least one directed edge connects the two vertices.
 *
 * @param directed Directed graph produced by `computeFarthestNeighborGraph`.
 * @returns Undirected graph where each unordered pair appears at most once.
 */
export function symmetrizeGraph(directed: Graph): Graph {
    const n = directed.nodes.length;
    const edgeMap = new Map<string, Edge>(); // key = `${min}-${max}`

    for (const e of directed.edges) {
        const a = Math.min(e.from, e.to);
        const b = Math.max(e.from, e.to);
        const key = `${a}-${b}`;
        const existing = edgeMap.get(key);
        if (!existing || e.distanceSq > existing.distanceSq) {
            // Keep the larger distance (should be equal for true farthest pairs,
            // but we guard against numerical quirks).
            edgeMap.set(key, { from: a, to: b, distanceSq: e.distanceSq });
        }
    }

    const undirectedEdges = Array.from(edgeMap.values());
    return { nodes: directed.nodes.slice(), edges: undirectedEdges };
}

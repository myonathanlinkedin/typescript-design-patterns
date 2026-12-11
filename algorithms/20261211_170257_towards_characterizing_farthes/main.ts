import { Point, Graph } from "./types";
import { computeFarthestNeighborGraph, symmetrizeGraph } from "./engine";

/* Simple assertion helper – throws on failure */
function assert(condition: boolean, message?: string): void {
    if (!condition) {
        throw new Error(message ?? "Assertion failed");
    }
}

/* Helper to compare two numbers with tolerance (for floating‑point safety) */
function approxEqual(a: number, b: number, eps = 1e-9): boolean {
    return Math.abs(a - b) < eps;
}

/* ==== Unit Tests ==== */

/* Test 0 – empty input */
{
    const pts: Point[] = [];
    const g = computeFarthestNeighborGraph(pts);
    assert(g.nodes.length === 0, "Empty input should yield 0 nodes");
    assert(g.edges.length === 0, "Empty input should yield 0 edges");
}

/* Test 1 – single point */
{
    const pts: Point[] = [[0, 0]];
    const g = computeFarthestNeighborGraph(pts);
    assert(g.nodes.length === 1, "Single point should preserve node count");
    assert(g.edges.length === 0, "Single point should have no edges");
}

/* Test 2 – two points */
{
    const pts: Point[] = [[0, 0], [1, 0]];
    const g = computeFarthestNeighborGraph(pts);
    assert(g.nodes.length === 2, "Two points – node count");
    assert(g.edges.length === 2, "Two points – each points to the other");
    // Verify distances
    for (const e of g.edges) {
        assert(e.distanceSq === 1, "Distance between (0,0) and (1,0) should be 1");
    }
    // Undirected version should have exactly one edge
    const ug = symmetrizeGraph(g);
    assert(ug.edges.length === 1, "Undirected graph of two points should have one edge");
}

/* Test 3 – triangle (non‑collinear) */
{
    const pts: Point[] = [[0, 0], [1, 0], [0, 1]];
    const g = computeFarthestNeighborGraph(pts);
    // Expected:
    // 0 -> 1 and 2 (both distance 1)
    // 1 -> 2 (distance 2)
    // 2 -> 1 (distance 2)
    assert(g.edges.length === 4, "Triangle should produce 4 directed edges");
    const edgeMap = new Map<string, number>();
    for (const e of g.edges) {
        edgeMap.set(`${e.from}->${e.to}`, e.distanceSq);
    }
    assert(edgeMap.get("0->1") === 1, "0->1 distanceSq");
    assert(edgeMap.get("0->2") === 1, "0->2 distanceSq");
    assert(edgeMap.get("1->2") === 2, "1->2 distanceSq (sqrt2 squared)");
    assert(edgeMap.get("2->1") === 2, "2->1 distanceSq");
}

/* Test 4 – duplicate points */
{
    const pts: Point[] = [[0, 0], [0, 0], [1, 0]];
    const g = computeFarthestNeighborGraph(pts);
    // For point 0 and 1, farthest is point 2 (dist 1)
    // For point 2, farthest are points 0 and 1 (dist 1)
    assert(g.edges.length === 4, "Duplicate points should yield 4 directed edges");
    const counts = new Map<number, number>();
    for (const e of g.edges) {
        counts.set(e.from, (counts.get(e.from) ?? 0) + 1);
        assert(approxEqual(e.distanceSq, 1), "All farthest distances should be 1");
    }
    assert(counts.get(0) === 1 && counts.get(1) === 1 && counts.get(2) === 2,
        "Outgoing edge counts mismatch for duplicate scenario");
}

/* Test 5 – higher dimensional points */
{
    const pts: Point[] = [
        [0, 0, 0],
        [1, 2, 2],
        [-3, 4, 0],
        [5, -1, -1],
    ];
    const g = computeFarthestNeighborGraph(pts);
    // Verify each node has at least one outgoing edge and distances are maximal.
    for (let i = 0; i < pts.length; i++) {
        const outgoing = g.edges.filter(e => e.from === i);
        assert(outgoing.length >= 1, `Node ${i} must have at least one outgoing edge`);
        // Compute true max distance for sanity check
        let trueMax = -Infinity;
        for (let j = 0; j < pts.length; j++) {
            if (i === j) continue;
            const d = distanceSq(pts[i], pts[j]);
            if (d > trueMax) trueMax = d;
        }
        for (const e of outgoing) {
            assert(approxEqual(e.distanceSq, trueMax), `Edge from ${i} does not have maximal distance`);
        }
    }
}

/* ==== Demonstration ==== */
{
    const demoPoints: Point[] = [
        [0, 0],
        [2, 0],
        [1, Math.sqrt(3)], // forms an equilateral triangle of side length 2
        [5, 5],
    ];
    const directed = computeFarthestNeighborGraph(demoPoints);
    const undirected = symmetrizeGraph(directed);

    console.log("=== Demo: Points ===");
    demoPoints.forEach((p, idx) => console.log(`  ${idx}: (${p.join(", ")})`));

    console.log("\n=== Directed Farthest‑Neighbor Graph ===");
    directed.edges.forEach(e => {
        const dist = Math.sqrt(e.distanceSq).toFixed(3);
        console.log(`  ${e.from} → ${e.to} (dist = ${dist})`);
    });

    console.log("\n=== Undirected Version (symmetrized) ===");
    undirected.edges.forEach(e => {
        const dist = Math.sqrt(e.distanceSq).toFixed(3);
        console.log(`  ${e.from} — ${e.to} (dist = ${dist})`);
    });
}

/* End of tests – if no assertion failed, all is well. */

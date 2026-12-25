/**
 * Unit‑test suite for the T‑free graph implementation.
 * All tests are self‑contained and use plain assertions.
 */

import { Graph, isTFree, rootTree } from "./core.ts";

/* Simple assertion helper */
function assert(condition: boolean, message?: string): void {
    if (!condition) {
        throw new Error(message ?? "Assertion failed");
    }
}

/* Helper to build a graph from edge list */
function buildGraph(edges: [number, number][], isolated: number[] = []): Graph {
    const g = new Graph();
    for (const v of isolated) g.addVertex(v);
    for (const [u, v] of edges) g.addEdge(u, v);
    return g;
}

/* ---------- Test Cases ---------- */

/* 1. Empty host graph, non‑empty pattern → host is T‑free */
(() => {
    const host = new Graph(); // no vertices
    const pattern = buildGraph([[0, 1], [1, 2]]); // path of length 2 (3 vertices)
    const result = isTFree(host, pattern, 0);
    assert(result === true, "Empty host should be T‑free for any non‑empty pattern");
})();

/* 2. Host contains the pattern (simple path) */
(() => {
    const host = buildGraph([[0, 1], [1, 2], [2, 3]]);
    const pattern = buildGraph([[10, 11], [11, 12]]); // path of 3 vertices
    const result = isTFree(host, pattern, 10);
    assert(result === false, "Host contains a 3‑vertex path, should not be T‑free");
})();

/* 3. Host does NOT contain the pattern (star vs path) */
(() => {
    const host = buildGraph([[0, 1], [0, 2], [0, 3]]); // star K1,3
    const pattern = buildGraph([[10, 11], [11, 12]]); // path of 3 vertices
    const result = isTFree(host, pattern, 10);
    assert(result === true, "Star does not contain a 3‑vertex path as a subgraph");
})();

/* 4. Pattern is a single vertex → host is never T‑free */
(() => {
    const host = buildGraph([[0, 1], [1, 2]]);
    const pattern = new Graph();
    pattern.addVertex(42);
    const result = isTFree(host, pattern, 42);
    assert(result === false, "Any non‑empty host contains a single‑vertex pattern");
})();

/* 5. Pattern larger than host → host is T‑free */
(() => {
    const host = buildGraph([[0, 1]]);
    const pattern = buildGraph([[10, 11], [11, 12], [12, 13]]); // 4‑vertex path
    const result = isTFree(host, pattern, 10);
    assert(result === true, "Host smaller than pattern must be T‑free");
})();

/* 6. Disconnected host, pattern fits in one component */
(() => {
    const host = buildGraph([[0, 1]], [2, 3, 4]); // component {0,1} plus isolated vertices
    const pattern = buildGraph([[10, 11]]); // single edge
    const result = isTFree(host, pattern, 10);
    assert(result === false, "Pattern edge exists in component {0,1}");
})();

/* 7. Verify rootTree throws on non‑tree */
(() => {
    const notTree = buildGraph([[0, 1], [1, 2], [2, 0]]); // triangle
    let threw = false;
    try {
        rootTree(notTree, 0);
    } catch {
        threw = true;
    }
    assert(threw, "rootTree must reject non‑tree graphs");
})();

/* 8. Larger random test (deterministic) */
(() => {
    // Host: a 5‑cycle plus a chord (0‑2)
    const host = buildGraph([[0,1],[1,2],[2,3],[3,4],[4,0],[0,2]]);
    // Pattern: a "V" shape (path of length 2)
    const pattern = buildGraph([[10,11],[11,12]]);
    const result = isTFree(host, pattern, 10);
    assert(result === false, "Cycle with chord contains a 3‑vertex path");
})();

/* ---------- Benchmark (optional, not part of assertions) ---------- */
function benchmark(): void {
    const n = 2000;
    const host = new Graph();
    // Build a dense random-like graph (but still simple)
    for (let i = 0; i < n; i++) host.addVertex(i);
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < Math.min(i + 5, n); j++) {
            host.addEdge(i, j);
        }
    }
    // Pattern: a small binary tree of 5 vertices
    const pattern = new Graph();
    pattern.addEdge(0,1);
    pattern.addEdge(0,2);
    pattern.addEdge(1,3);
    pattern.addEdge(1,4);
    const start = Date.now();
    const tfree = isTFree(host, pattern, 0);
    const elapsed = Date.now() - start;
    console.log(`Benchmark: host ${n} vertices, pattern size 5 → T‑free = ${tfree}, time = ${elapsed} ms`);
}

// Run benchmark only when this file is executed directly (Node.js)
if (typeof require !== "undefined" && require.main === module) {
    benchmark();
}

// If all assertions pass, print a success message.
console.log("All T‑free graph unit tests passed.");

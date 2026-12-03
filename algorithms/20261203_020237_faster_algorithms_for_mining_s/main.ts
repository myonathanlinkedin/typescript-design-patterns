import { TimeEvolvingGraph } from "./core";

/* Simple assertion helper */
function assert(condition: boolean, message?: string): void {
    if (!condition) {
        throw new Error(message ?? "Assertion failed");
    }
}

/* Unit tests */
function runTests(): void {
    const g = new TimeEvolvingGraph();

    // Basic graph construction
    g.addEdge(1, 2, 1);
    g.addEdge(2, 3, 2);
    g.addEdge(1, 3, 4);

    // Shortest path 1 → 3 should be 1→2→3 = 3
    assert(g.shortestPath(1, 3) === 3, "Test 1 failed");

    // Cache reuse (no mutation)
    const d1 = g.shortestPath(1, 3);
    const d2 = g.shortestPath(1, 3);
    assert(d1 === d2 && d1 === 3, "Cache reuse failed");

    // Edge removal invalidates cache
    g.removeEdge(2, 3);
    assert(g.shortestPath(1, 3) === 4, "Edge removal failed");

    // Disconnected query
    assert(g.shortestPath(3, 1) === Infinity, "Disconnected query failed");

    // Zero‑weight edge
    g.addEdge(3, 1, 0);
    assert(g.shortestPath(3, 1) === 0, "Zero‑weight edge failed");

    // Multiple sources caching
    g.addEdge(4, 5, 5);
    g.addEdge(5, 6, 1);
    g.addEdge(4, 6, 10);
    assert(g.shortestPath(4, 6) === 6, "Multi‑source cache 1 failed");
    // Re‑query same source should hit cache
    assert(g.shortestPath(4, 5) === 5, "Multi‑source cache 2 failed");

    // Mutation after caching another source
    g.addEdge(5, 6, 2); // weight increase, should affect source 4
    assert(g.shortestPath(4, 6) === 7, "Cache invalidation after mutation failed");

    // Self‑loop handling
    g.addEdge(7, 7, 3);
    assert(g.shortestPath(7, 7) === 0, "Self‑loop distance should be zero");

    console.log("All tests passed.");
}

/* Entry point */
runTests();

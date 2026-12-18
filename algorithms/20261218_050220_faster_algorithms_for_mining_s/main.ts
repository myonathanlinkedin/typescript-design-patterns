import { DynamicGraph } from "./core";

/** Simple assertion helper throwing on failure. */
function assert(condition: boolean, message?: string): void {
    if (!condition) {
        throw new Error(message ?? "Assertion failed");
    }
}

/** Run a suite of unit tests; any uncaught error aborts execution. */
function runTests(): void {
    // Test 1: Basic weighted shortest path.
    const g1 = new DynamicGraph();
    g1.addEdge(0, 1, 5);
    g1.addEdge(1, 2, 3);
    const d01 = g1.shortestPath(0, 1);
    const d02 = g1.shortestPath(0, 2);
    assert(d01 === 5, "Test1: distance 0->1 should be 5");
    assert(d02 === 8, "Test1: distance 0->2 should be 8");

    // Test 2: Edge removal makes destination unreachable.
    g1.removeEdge(1, 2);
    const d02After = g1.shortestPath(0, 2);
    assert(d02After === null, "Test2: distance 0->2 should be null after removal");

    // Test 3: Alternative path overrides removed edge.
    g1.addEdge(0, 2, 10);
    const d02Alt = g1.shortestPath(0, 2);
    assert(d02Alt === 8, "Test3: distance 0->2 should remain 8 via 0-1-2 (still present)");
    g1.removeEdge(0, 1);
    const d02AfterAlt = g1.shortestPath(0, 2);
    assert(d02AfterAlt === 10, "Test3: distance 0->2 should be 10 after removing 0-1");

    // Test 4: Batch shortest paths from multiple sources.
    const g2 = new DynamicGraph();
    g2.addEdge(0, 1, 2);
    g2.addEdge(0, 2, 4);
    g2.addEdge(1, 2, 1);
    g2.addEdge(2, 3, 3);
    const batch = g2.batchShortestPaths([0, 1]);
    assert(batch.get("0-1") === 2, "Batch: 0->1 distance");
    assert(batch.get("0-2") === 3, "Batch: 0->2 distance via 0-1-2");
    assert(batch.get("0-3") === 6, "Batch: 0->3 distance");
    assert(batch.get("1-2") === 1, "Batch: 1->2 distance");
    assert(batch.get("1-3") === 4, "Batch: 1->3 distance");

    // Test 5: Unreachable nodes return null.
    const g3 = new DynamicGraph();
    g3.addEdge(5, 6, 1);
    const unreachable = g3.shortestPath(5, 7);
    assert(unreachable === null, "Test5: unreachable should be null");

    // Test 6: Self‑distance is zero.
    const selfDist = g3.shortestPath(5, 5);
    assert(selfDist === 0, "Test6: self distance should be zero");

    console.log("All unit tests passed.");
}

/** Simple benchmark measuring average query time on a moderate graph. */
function benchmark(): void {
    const N = 500; // nodes
    const g = new DynamicGraph();
    // Create a dense random graph (but deterministic seed via simple formula)
    for (let u = 0; u < N; u++) {
        for (let v = u + 1; v < Math.min(N, u + 5); v++) {
            const w = ((u * 31 + v * 17) % 10) + 1; // deterministic weight 1..10
            g.addEdge(u, v, w);
            g.addEdge(v, u, w);
        }
    }

    const queries = 1000;
    const start = Date.now();
    let sum = 0;
    for (let i = 0; i < queries; i++) {
        const src = i % N;
        const dst = (i * 7) % N;
        const d = g.shortestPath(src, dst);
        if (d !== null) sum += d;
    }
    const elapsed = Date.now() - start;
    console.log(`Benchmark: ${queries} queries on ${N} nodes took ${elapsed} ms (avg ${elapsed / queries} ms).`);
}

// Execute tests and benchmark when run as a script.
runTests();
benchmark();

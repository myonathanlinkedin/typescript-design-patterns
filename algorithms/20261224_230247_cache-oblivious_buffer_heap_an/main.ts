import { buildGraph, dijkstra } from "./engine";
import { Graph, NodeId } from "./types";

/** Simple assertion helper. Throws on failure. */
function assert(condition: boolean, message?: string): void {
    if (!condition) {
        throw new Error(message ?? "Assertion failed");
    }
}

/** Deep equality check for Maps of numbers. */
function assertMapsEqual(actual: Map<NodeId, number>, expected: Map<NodeId, number>, testName: string): void {
    assert(actual.size === expected.size, `${testName}: Map sizes differ`);
    for (const [key, expVal] of expected.entries()) {
        const actVal = actual.get(key);
        assert(actVal !== undefined, `${testName}: Missing key ${key}`);
        // Use a tolerance for floating point sums.
        const epsilon = 1e-9;
        assert(Math.abs(actVal! - expVal) < epsilon, `${testName}: Value mismatch for key ${key}: expected ${expVal}, got ${actVal}`);
    }
}

/** Unit tests for BufferHeap (indirectly via Dijkstra). */
function testHeapBasic(): void {
    const heap = new (require("./engine").BufferHeap)(
        (a: any, b: any) => a - b,
        4
    );
    heap.push({ node: 1, dist: 5 });
    heap.push({ node: 2, dist: 3 });
    heap.push({ node: 3, dist: 4 });
    heap.push({ node: 4, dist: 1 });
    heap.push({ node: 5, dist: 2 }); // triggers buffer flush

    const order = [];
    while (heap.size() > 0) {
        order.push(heap.pop()!.dist);
    }
    assert(JSON.stringify(order) === JSON.stringify([1,2,3,4,5]), "Heap did not produce sorted order");
}

/** Test Dijkstra on a small directed weighted graph. */
function testDijkstraSimple(): void {
    const edges: Array<[NodeId, NodeId, number]> = [
        [0, 1, 4],
        [0, 2, 1],
        [2, 1, 2],
        [1, 3, 1],
        [2, 3, 5],
        [3, 4, 3],
    ];
    const graph = buildGraph(edges);
    const distances = dijkstra(graph, 0);
    const expected = new Map<NodeId, number>([
        [0, 0],
        [1, 3], // 0->2->1 = 1+2
        [2, 1],
        [3, 4], // 0->2->1->3 = 1+2+1
        [4, 7], // previous + 3
    ]);
    assertMapsEqual(distances, expected, "Simple Dijkstra");
}

/** Test Dijkstra on a graph with isolated node. */
function testDijkstraIsolated(): void {
    const edges: Array<[NodeId, NodeId, number]> = [
        [0, 1, 2],
        [1, 2, 2],
        // Node 3 is isolated
    ];
    const graph = buildGraph(edges);
    const distances = dijkstra(graph, 0);
    const expected = new Map<NodeId, number>([
        [0, 0],
        [1, 2],
        [2, 4],
        [3, Infinity],
    ]);
    assertMapsEqual(distances, expected, "Dijkstra with isolated node");
}

/** Test that negative weights raise an error. */
function testNegativeWeight(): void {
    const edges: Array<[NodeId, NodeId, number]> = [
        [0, 1, -1],
    ];
    const graph = buildGraph(edges);
    let caught = false;
    try {
        dijkstra(graph, 0);
    } catch (e) {
        caught = true;
    }
    assert(caught, "Negative weight should cause error");
}

/** Run all tests and report success. */
function runTests(): void {
    testHeapBasic();
    testDijkstraSimple();
    testDijkstraIsolated();
    testNegativeWeight();
    console.log("All tests passed.");
}

/** Demo: compute shortest paths on a sample graph and print results. */
function demo(): void {
    const edges: Array<[NodeId, NodeId, number]> = [
        [0, 1, 10],
        [0, 2, 3],
        [1, 2, 1],
        [1, 3, 2],
        [2, 1, 4],
        [2, 3, 8],
        [2, 4, 2],
        [3, 4, 7],
        [4, 3, 9],
    ];
    const graph = buildGraph(edges);
    const source = 0;
    const distances = dijkstra(graph, source);
    console.log(`Shortest distances from node ${source}:`);
    for (const [node, dist] of distances.entries()) {
        console.log(`  to ${node}: ${dist}`);
    }
}

// Execute driver
runTests();
demo();

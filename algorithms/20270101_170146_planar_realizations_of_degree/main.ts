import { isGraphic, isPlanarGraphic, isOuterplanarGraphic, DegreeSequence } from "./core";

/**
 * Simple assertion helper.
 */
function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error(`Assertion failed: ${message}`);
    }
}

/**
 * Runs a suite of unit tests covering typical and edge cases.
 */
function runTests(): void {
    // Helper to test a sequence against expected outcomes
    function test(seq: DegreeSequence, expectGraphic: boolean, expectPlanar: boolean, expectOuter: boolean, label: string): void {
        const g = isGraphic(seq);
        const p = isPlanarGraphic(seq);
        const o = isOuterplanarGraphic(seq);
        assert(g === expectGraphic, `${label}: graphic expected ${expectGraphic}, got ${g}`);
        assert(p === expectPlanar, `${label}: planar expected ${expectPlanar}, got ${p}`);
        assert(o === expectOuter, `${label}: outerplanar expected ${expectOuter}, got ${o}`);
    }

    // Empty sequence
    test([], true, true, true, "empty");

    // Single isolated vertex
    test([0], true, true, true, "single isolated");

    // Single edge (two vertices)
    test([1, 1], true, true, true, "single edge");

    // Star K1,3 (planar, outerplanar)
    test([3, 1, 1, 1], true, true, true, "star K1,3");

    // Cycle C5 (planar, outerplanar)
    test([2, 2, 2, 2, 2], true, true, true, "cycle C5");

    // Complete graph K4 (planar, not outerplanar)
    test([3, 3, 3, 3], true, true, false, "K4");

    // Complete graph K5 (non‑planar)
    test([4, 4, 4, 4, 4], true, false, false, "K5");

    // Complete bipartite K3,3 (non‑planar)
    test([3, 3, 3, 3, 3, 3], true, false, false, "K3,3");

    // Non‑graphic sequence
    test([4, 1, 1], false, false, false, "non‑graphic");

    // Tree with 6 vertices (planar, outerplanar)
    test([3, 2, 1, 1, 1, 0], true, true, true, "tree 6 vertices");

    // Maximal planar graph on 5 vertices (triangulation, planar)
    // Degree sequence of a maximal planar graph on 5 vertices: [4,4,3,3,2] (edges=9)
    test([4, 4, 3, 3, 2], true, true, false, "maximal planar n=5");

    console.log("All tests passed.");
}

/**
 * Entry point.
 */
runTests();

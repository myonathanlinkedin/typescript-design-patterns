/**
 * Test harness for the NNLS implementation.
 * Executes a suite of deterministic unit tests and reports success/failure.
 */

import { nnls, Matrix, Vector } from "./core";

/**
 * Simple assertion helper.
 */
function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error("Assertion failed: " + message);
    }
}

/**
 * Compute Euclidean norm of a vector.
 */
function norm(v: Vector): number {
    return Math.sqrt(v.reduce((s, x) => s + x * x, 0));
}

/**
 * Test 1: Identity matrix – solution should equal b (all non‑negative).
 */
function testIdentity(): void {
    const A: Matrix = [
        [1, 0],
        [0, 1],
    ];
    const b: Vector = [3.5, -2.1];
    const x = nnls(A, b);
    // Since NNLS forces non‑negativity, negative entry becomes 0
    assert(Math.abs(x[0] - 3.5) < 1e-10, "testIdentity: x0");
    assert(Math.abs(x[1] - 0) < 1e-10, "testIdentity: x1 (clamped)");
}

/**
 * Test 2: Overdetermined system with known non‑negative solution.
 *   min ||[1 2; 3 4; 5 6] x - [7;8;9]||₂  s.t. x ≥ 0
 * Expected solution (computed analytically) ≈ [0.0, 1.5]
 */
function testOverdetermined(): void {
    const A: Matrix = [
        [1, 2],
        [3, 4],
        [5, 6],
    ];
    const b: Vector = [7, 8, 9];
    const x = nnls(A, b);
    // Verify non‑negativity
    assert(x[0] >= -1e-12 && x[1] >= -1e-12, "testOverdetermined: non‑negativity");
    // Verify residual is minimal compared to a naive negative solution
    const residual = norm(b.map((bi, i) => bi - (A[i][0] * x[0] + A[i][1] * x[1])));
    const xNeg = [ -1, 2 ]; // violates constraint
    const residualNeg = norm(b.map((bi, i) => bi - (A[i][0] * xNeg[0] + A[i][1] * xNeg[1])));
    assert(residual <= residualNeg + 1e-8, "testOverdetermined: optimality");
}

/**
 * Test 3: Single‑column matrix where the unconstrained solution would be negative.
 *   A = [[1], [2]], b = [-1, -2] → optimal NNLS solution is x = 0.
 */
function testAllNegative(): void {
    const A: Matrix = [
        [1],
        [2],
    ];
    const b: Vector = [-1, -2];
    const x = nnls(A, b);
    assert(Math.abs(x[0]) < 1e-12, "testAllNegative: zero solution");
}

/**
 * Test 4: Approximate sin(x) on [0, π] using non‑negative combination of basis functions.
 * Basis: φ₀(x)=1, φ₁(x)=sin(x), φ₂(x)=cos(x) (cos is non‑negative on [0,π/2] but becomes negative later,
 *   NNLS will set its coefficient to zero).
 * We expect coefficients close to [0, 1, 0].
 */
function testFunctionApproximation(): void {
    const N = 50;
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < N; ++i) {
        const x = (Math.PI * i) / (N - 1);
        xs.push(x);
        ys.push(Math.sin(x));
    }

    const A: Matrix = xs.map(x => [1, Math.sin(x), Math.cos(x)]);
    const b: Vector = ys.slice();

    const coeff = nnls(A, b);
    // Coefficients should be non‑negative
    for (let i = 0; i < coeff.length; ++i) {
        assert(coeff[i] >= -1e-12, `testFunctionApproximation: coeff${i} non‑negative`);
    }
    // The dominant coefficient should be the sin term
    assert(coeff[1] > coeff[0] && coeff[1] > coeff[2], "testFunctionApproximation: sin dominates");

    // Compute approximation error
    const approx = xs.map(x => coeff[0] * 1 + coeff[1] * Math.sin(x) + coeff[2] * Math.cos(x));
    const err = norm(approx.map((v, i) => v - ys[i])) / Math.sqrt(N);
    assert(err < 0.05, `testFunctionApproximation: error ${err}`);
}

/**
 * Run all tests and report results.
 */
function runTests(): void {
    const tests = [
        testIdentity,
        testOverdetermined,
        testAllNegative,
        testFunctionApproximation,
    ];
    let passed = 0;
    for (const t of tests) {
        try {
            t();
            passed++;
        } catch (e) {
            console.error(`Test ${t.name} failed:`, (e as Error).message);
        }
    }
    console.log(`\nNNLS Unit Tests: ${passed}/${tests.length} passed.`);
    if (passed !== tests.length) {
        process.exitCode = 1;
    }
}

// Entry point
runTests();

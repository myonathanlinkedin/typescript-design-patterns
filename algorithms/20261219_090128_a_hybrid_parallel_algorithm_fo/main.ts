import { SparseMatrixCSR, Vector } from "./types";
import {
    spmv,
    spmvChunked,
    splitRows,
    jacobiPreconditioner,
    conjugateGradient,
    norm,
} from "./engine";

/**
 * Utility to create a CSR matrix from dense 2‑D array.
 * Used only in test harnesses.
 */
function denseToCSR(dense: number[][]): SparseMatrixCSR {
    const nRows = dense.length;
    const nCols = dense[0].length;
    const values: number[] = [];
    const colIndices: number[] = [];
    const rowPtr: number[] = [0];
    for (let i = 0; i < nRows; ++i) {
        for (let j = 0; j < nCols; ++j) {
            const val = dense[i][j];
            if (val !== 0) {
                values.push(val);
                colIndices.push(j);
            }
        }
        rowPtr.push(values.length);
    }
    return { values, colIndices, rowPtr, nRows, nCols };
}

/**
 * Simple assertion helper.
 */
function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error(`Assertion failed: ${message}`);
    }
}

/**
 * Unit test 1: Solve a 5×5 SPD system with known solution.
 * Matrix is tridiagonal with 2 on diagonal and -1 on off‑diagonals.
 */
function testConjugateGradientBasic(): void {
    const n = 5;
    const dense: number[][] = Array.from({ length: n }, (_, i) => {
        const row = new Array(n).fill(0);
        row[i] = 2;
        if (i > 0) row[i - 1] = -1;
        if (i < n - 1) row[i + 1] = -1;
        return row;
    });
    const A = denseToCSR(dense);
    const xExact: Vector = [1, 2, 3, 4, 5];
    const b = spmv(A, xExact);
    const precond = jacobiPreconditioner(A);
    const result = conjugateGradient(A, b, 1e-10, 100, precond);
    const error = norm(subtractVectors(result.x, xExact));
    assert(error < 1e-8, `CG basic test error too large: ${error}`);
    console.log("testConjugateGradientBasic passed");
}

/**
 * Unit test 2: Verify that chunked multiplication yields the same result as monolithic.
 */
function testSpmvChunkedEquivalence(): void {
    const dense: number[][] = [
        [10, 0, 0, 2],
        [3, 9, 0, 0],
        [0, 7, 8, 0],
        [0, 0, 1, 5],
    ];
    const A = denseToCSR(dense);
    const x: Vector = [1, 2, 3, 4];
    const yFull = spmv(A, x);
    const chunks = splitRows(A, 2); // two chunks of 2 rows each
    const yChunked = spmvChunked(chunks, x);
    const diff = norm(subtractVectors(yFull, yChunked));
    assert(diff < 1e-12, `Chunked spmv mismatch: ${diff}`);
    console.log("testSpmvChunkedEquivalence passed");
}

/**
 * Unit test 3: Edge case – zero RHS vector should return zero solution.
 */
function testZeroRHS(): void {
    const dense: number[][] = [
        [4, 1],
        [1, 3],
    ];
    const A = denseToCSR(dense);
    const b: Vector = [0, 0];
    const result = conjugateGradient(A, b);
    const normX = norm(result.x);
    assert(normX < 1e-12, `Zero RHS produced non‑zero solution: ${normX}`);
    console.log("testZeroRHS passed");
}

/**
 * Unit test 4: Detect singular matrix (zero diagonal) when using Jacobi preconditioner.
 */
function testSingularPreconditioner(): void {
    const dense: number[][] = [
        [0, 1],
        [1, 2],
    ];
    const A = denseToCSR(dense);
    const b: Vector = [1, 1];
    let caught = false;
    try {
        const precond = jacobiPreconditioner(A);
        conjugateGradient(A, b, 1e-8, 50, precond);
    } catch (e) {
        caught = true;
    }
    assert(caught, "Singular preconditioner should raise an error");
    console.log("testSingularPreconditioner passed");
}

/**
 * Run all tests.
 */
function runAllTests(): void {
    testConjugateGradientBasic();
    testSpmvChunkedEquivalence();
    testZeroRHS();
    testSingularPreconditioner();
    console.log("All tests passed successfully.");
}

// Execute driver
runAllTests();

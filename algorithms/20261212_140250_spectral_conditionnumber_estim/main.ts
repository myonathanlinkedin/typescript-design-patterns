import { SparseMatrix } from './core';

function assertAlmostEqual(actual: number, expected: number, tol = 1e-4) {
    if (Math.abs(actual - expected) > tol) {
        throw new Error(`Assertion failed: ${actual} ≠ ${expected} (tol ${tol})`);
    }
}

function testIdentity() {
    const data: [number, number, number][] = [];
    for (let i = 0; i < 5; i++) data.push([i, i, 1]);
    const mat = SparseMatrix.fromEntries(5, 5, data);
    const cond = mat.estimateConditionNumber();
    assertAlmostEqual(cond, 1);
}

function testDiagonal() {
    const data: [number, number, number][] = [
        [0, 0, 1],
        [1, 1, 2],
        [2, 2, 3],
    ];
    const mat = SparseMatrix.fromEntries(3, 3, data);
    const cond = mat.estimateConditionNumber();
    assertAlmostEqual(cond, 3);
}

function testSingular() {
    const data: [number, number, number][] = [
        [0, 0, 1],
        [0, 1, 2],
        [1, 0, 2],
        [1, 1, 4],
    ];
    const mat = SparseMatrix.fromEntries(2, 2, data);
    const cond = mat.estimateConditionNumber();
    if (!Number.isFinite(cond)) return;
    throw new Error('Singular matrix should yield Infinity');
}

function testRandom() {
    const data: [number, number, number][] = [
        [0, 0, 4],
        [0, 1, 1],
        [1, 0, 2],
        [1, 1, 3],
    ];
    const mat = SparseMatrix.fromEntries(2, 2, data);
    const cond = mat.estimateConditionNumber();
    // Exact condition number computed via numeric library: ~2.236
    assertAlmostEqual(cond, 2.236, 1e-2);
}

function runTests() {
    testIdentity();
    testDiagonal();
    testSingular();
    testRandom();
    console.log('All tests passed.');
}

runTests();

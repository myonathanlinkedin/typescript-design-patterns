import { CacheObliviousTranspose } from './core';
import { performance } from 'perf_hooks';

/**
 * Produces a fresh matrix that is the transpose of `src`.
 *
 * @param src Input matrix in row‑major order.
 * @param n   Dimension of the square matrix.
 * @returns   New array containing the transposed matrix.
 */
function naiveTranspose(src: number[], n: number): number[] {
  const out = new Array<number>(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      out[j * n + i] = src[i * n + j];
    }
  }
  return out;
}

/**
 * Deep equality check for numeric arrays.
 */
function arraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Executes a single randomized test for a given matrix size.
 *
 * @param n Matrix dimension (must be a power of two).
 * @throws   If the in‑place transpose does not match the naive result.
 */
function testRandom(n: number): void {
  const size = n * n;
  const original = new Array<number>(size);
  for (let i = 0; i < size; i++) {
    original[i] = Math.floor(Math.random() * 1_000_000);
  }

  const work = original.slice(); // copy that will be mutated
  CacheObliviousTranspose.transposeInPlace(work, n);
  const expected = naiveTranspose(original, n);

  if (!arraysEqual(work, expected)) {
    throw new Error(`Transpose verification failed for n=${n}`);
  }
}

/**
 * Runs the full test suite covering a range of powers‑of‑two sizes.
 */
function runTests(): void {
  const sizes = [1, 2, 4, 8, 16, 32, 64, 128];
  for (const n of sizes) {
    testRandom(n);
  }
  console.log('✅ All unit tests passed.');
}

/**
 * Simple micro‑benchmark for a large power‑of‑two matrix.
 * The benchmark reports wall‑clock time in milliseconds.
 */
function benchmark(): void {
  const n = 1024; // 1024 × 1024 matrix (≈1 Mi elements)
  const size = n * n;
  const matrix = new Array<number>(size);
  for (let i = 0; i < size; i++) {
    matrix[i] = i; // deterministic content
  }

  const t0 = performance.now();
  CacheObliviousTranspose.transposeInPlace(matrix, n);
  const t1 = performance.now();

  console.log(
    `Cache‑oblivious in‑place transpose of ${n}×${n} took ${(t1 - t0).toFixed(
      2
    )} ms`
  );
}

// Entry point
runTests();
benchmark();

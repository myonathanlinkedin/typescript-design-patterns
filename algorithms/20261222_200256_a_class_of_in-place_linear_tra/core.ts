export class CacheObliviousTranspose {
  /**
   * In‑place transpose of a square matrix stored in row‑major order.
   * The matrix dimension `n` must be a power of two for the recursive
   * cache‑oblivious algorithm to guarantee O(n²) time and O(1) extra space.
   *
   * @param matrix Flat array containing n·n elements.
   * @param n      Dimension of the square matrix.
   * @throws       If the supplied array length does not match n·n.
   */
  static transposeInPlace(matrix: number[], n: number): void {
    if (matrix.length !== n * n) {
      throw new Error('Matrix length does not match n × n');
    }
    this.transposeRec(matrix, 0, 0, n, n);
  }

  /**
   * Recursive helper that transposes the sub‑matrix whose top‑left corner
   * is at (row, col) and whose size is `size`. `N` is the stride of the
   * original matrix (i.e., the original dimension) and remains constant
   * throughout recursion.
   *
   * The algorithm works as follows:
   *   1. Recursively transpose the two diagonal quadrants (they stay in place).
   *   2. Swap the off‑diagonal quadrants element‑wise.
   *
   * This divide‑and‑conquer strategy yields a cache‑oblivious algorithm:
   * it adapts automatically to any cache hierarchy without tuning parameters.
   *
   * @param matrix Flat matrix array.
   * @param row    Starting row index of the sub‑matrix.
   * @param col    Starting column index of the sub‑matrix.
   * @param size   Length of the sub‑matrix side (must be power of two).
   * @param N      Original matrix dimension (stride).
   */
  private static transposeRec(
    matrix: number[],
    row: number,
    col: number,
    size: number,
    N: number
  ): void {
    if (size <= 1) {
      return; // 1×1 block is already transposed.
    }

    const half = size >> 1; // size / 2

    // 1️⃣ Transpose the top‑left and bottom‑right quadrants (they lie on the diagonal).
    this.transposeRec(matrix, row, col, half, N);
    this.transposeRec(matrix, row + half, col + half, half, N);

    // 2️⃣ Swap the off‑diagonal quadrants.
    //    For each (i, j) in the upper‑right quadrant, exchange it with the
    //    corresponding element in the lower‑left quadrant.
    for (let i = 0; i < half; i++) {
      for (let j = 0; j < half; j++) {
        const idxA = (row + i) * N + (col + half + j); // upper‑right
        const idxB = (row + half + j) * N + (col + i); // lower‑left
        const tmp = matrix[idxA];
        matrix[idxA] = matrix[idxB];
        matrix[idxB] = tmp;
      }
    }
  }
}

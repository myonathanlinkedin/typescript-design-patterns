/**
 * Core module implementing a Nonnegative Least Squares (NNLS) solver
 * based on the Lawson‑Hanson active‑set algorithm.
 *
 * The implementation is pure TypeScript, uses only standard language features,
 * and provides deterministic, reproducible results.
 */

export type Matrix = number[][];
export type Vector = number[];

/**
 * Compute the transpose of a matrix.
 */
export function transpose(A: Matrix): Matrix {
    const rows = A.length;
    const cols = A[0].length;
    const AT: Matrix = Array.from({ length: cols }, () => new Array<number>(rows));
    for (let i = 0; i < rows; ++i) {
        for (let j = 0; j < cols; ++j) {
            AT[j][i] = A[i][j];
        }
    }
    return AT;
}

/**
 * Multiply matrix A (m×n) by matrix B (n×p) → result (m×p).
 */
export function matMul(A: Matrix, B: Matrix): Matrix {
    const m = A.length;
    const n = A[0].length;
    const p = B[0].length;
    const C: Matrix = Array.from({ length: m }, () => new Array<number>(p).fill(0));
    for (let i = 0; i < m; ++i) {
        for (let k = 0; k < n; ++k) {
            const aik = A[i][k];
            for (let j = 0; j < p; ++j) {
                C[i][j] += aik * B[k][j];
            }
        }
    }
    return C;
}

/**
 * Multiply matrix A (m×n) by vector v (n) → result vector (m).
 */
export function matVecMul(A: Matrix, v: Vector): Vector {
    const m = A.length;
    const n = A[0].length;
    const result: Vector = new Array<number>(m).fill(0);
    for (let i = 0; i < m; ++i) {
        let sum = 0;
        for (let j = 0; j < n; ++j) {
            sum += A[i][j] * v[j];
        }
        result[i] = sum;
    }
    return result;
}

/**
 * Compute dot product of two vectors.
 */
export function dot(u: Vector, v: Vector): number {
    let sum = 0;
    for (let i = 0; i < u.length; ++i) {
        sum += u[i] * v[i];
    }
    return sum;
}

/**
 * Solve a linear system M * x = y for x using Gaussian elimination
 * with partial pivoting. M must be square and nonsingular.
 * Throws if the matrix is singular.
 */
export function solveLinearSystem(M: Matrix, y: Vector): Vector {
    const n = M.length;
    // Deep copy to avoid mutating inputs
    const A: Matrix = M.map(row => row.slice());
    const b: Vector = y.slice();

    // Forward elimination
    for (let k = 0; k < n; ++k) {
        // Partial pivot
        let maxRow = k;
        let maxVal = Math.abs(A[k][k]);
        for (let i = k + 1; i < n; ++i) {
            const val = Math.abs(A[i][k]);
            if (val > maxVal) {
                maxVal = val;
                maxRow = i;
            }
        }
        if (maxVal < 1e-14) {
            throw new Error('Matrix is singular to working precision.');
        }
        if (maxRow !== k) {
            [A[k], A[maxRow]] = [A[maxRow], A[k]];
            [b[k], b[maxRow]] = [b[maxRow], b[k]];
        }

        // Eliminate below
        for (let i = k + 1; i < n; ++i) {
            const factor = A[i][k] / A[k][k];
            for (let j = k; j < n; ++j) {
                A[i][j] -= factor * A[k][j];
            }
            b[i] -= factor * b[k];
        }
    }

    // Back substitution
    const x: Vector = new Array<number>(n).fill(0);
    for (let i = n - 1; i >= 0; --i) {
        let sum = b[i];
        for (let j = i + 1; j < n; ++j) {
            sum -= A[i][j] * x[j];
        }
        x[i] = sum / A[i][i];
    }
    return x;
}

/**
 * Lawson‑Hanson NNLS solver.
 *
 * @param A   m×n matrix (m equations, n variables)
 * @param b   length‑m vector
 * @param tol tolerance for optimality (default 1e-12)
 * @returns   length‑n vector x that minimizes ||Ax - b||₂ subject to x ≥ 0
 *
 * Time complexity: O(m n²) in the worst case.
 * Space complexity: O(m n).
 */
export function nnls(A: Matrix, b: Vector, tol: number = 1e-12): Vector {
    const m = A.length;
    const n = A[0].length;

    // Initializations
    const x: Vector = new Array<number>(n).fill(0);
    const w: Vector = new Array<number>(n).fill(0);
    const AT = transpose(A);
    const passiveSet: boolean[] = new Array<boolean>(n).fill(false); // true ⇔ variable in P
    const maxIter = 3 * n; // theoretical bound

    // Compute initial gradient w = Aᵀ (b - A x) = Aᵀ b because x = 0
    const ATb = matVecMul(AT, b);
    for (let i = 0; i < n; ++i) w[i] = ATb[i];

    let iter = 0;
    while (true) {
        // Find index with maximal positive w among variables not in P
        let t = -1;
        let maxW = tol;
        for (let i = 0; i < n; ++i) {
            if (!passiveSet[i] && w[i] > maxW) {
                maxW = w[i];
                t = i;
            }
        }
        if (t === -1) break; // optimality condition satisfied

        // Move t from Z to P
        passiveSet[t] = true;

        // Solve the least‑squares problem on the passive set
        // Build submatrix A_P (m×p) where p = |P|
        const Pindices = passiveSet
            .map((flag, idx) => (flag ? idx : -1))
            .filter(idx => idx !== -1);
        const p = Pindices.length;

        // Extract columns of A corresponding to P
        const AP: Matrix = Array.from({ length: m }, () => new Array<number>(p));
        for (let i = 0; i < m; ++i) {
            for (let j = 0; j < p; ++j) {
                AP[i][j] = A[i][Pindices[j]];
            }
        }

        // Solve (A_Pᵀ A_P) z = A_Pᵀ b
        const ATAP = matMul(transpose(AP), AP);
        const ATbP = matVecMul(transpose(AP), b);
        let z: Vector;
        try {
            z = solveLinearSystem(ATAP, ATbP);
        } catch {
            // Singular subproblem – fall back to zero solution for this iteration
            z = new Array<number>(p).fill(0);
        }

        // Initialize full x vector with current solution on P, zeros elsewhere
        const xNew: Vector = new Array<number>(n).fill(0);
        for (let j = 0; j < p; ++j) {
            xNew[Pindices[j]] = z[j];
        }

        // Inner loop: enforce non‑negativity
        while (true) {
            // Identify any negative components in xNew that belong to P
            const negativeIdx = Pindices.find(idx => xNew[idx] < -tol);
            if (negativeIdx === undefined) {
                // All components non‑negative → accept
                for (let i = 0; i < n; ++i) x[i] = xNew[i];
                break;
            }

            // Compute step size alpha
            let alpha = Infinity;
            for (const idx of Pindices) {
                if (xNew[idx] < -tol) {
                    const xi = x[idx];
                    const zi = xNew[idx];
                    const candidate = xi / (xi - zi);
                    if (candidate < alpha) alpha = candidate;
                }
            }
            if (!isFinite(alpha)) alpha = 0; // safeguard

            // Update x = x + alpha * (xNew - x)
            for (let i = 0; i < n; ++i) {
                x[i] = x[i] + alpha * (xNew[i] - x[i]);
                // Clamp very small negatives to zero
                if (Math.abs(x[i]) < tol) x[i] = 0;
            }

            // Move any variables that hit zero back to Z
            for (let i = 0; i < n; ++i) {
                if (passiveSet[i] && Math.abs(x[i]) < tol) {
                    passiveSet[i] = false;
                }
            }

            // Re‑build Pindices and recompute subproblem
            const newP = passiveSet
                .map((flag, idx) => (flag ? idx : -1))
                .filter(idx => idx !== -1);
            const newp = newP.length;
            if (newp === 0) break; // nothing left in passive set

            // Re‑extract AP
            const newAP: Matrix = Array.from({ length: m }, () => new Array<number>(newp));
            for (let i = 0; i < m; ++i) {
                for (let j = 0; j < newp; ++j) {
                    newAP[i][j] = A[i][newP[j]];
                }
            }

            const newATAP = matMul(transpose(newAP), newAP);
            const newATbP = matVecMul(transpose(newAP), b);
            try {
                const newZ = solveLinearSystem(newATAP, newATbP);
                // Populate xNew again
                for (let i = 0; i < n; ++i) xNew[i] = 0;
                for (let j = 0; j < newp; ++j) {
                    xNew[newP[j]] = newZ[j];
                }
            } catch {
                // Singular – set remaining to zero
                for (let i = 0; i < n; ++i) xNew[i] = 0;
                break;
            }

            // Continue inner loop
        }

        // Update gradient w = Aᵀ (b - A x)
        const Ax = matVecMul(A, x);
        const residual = b.map((bi, i) => bi - Ax[i]);
        const wNew = matVecMul(AT, residual);
        for (let i = 0; i < n; ++i) w[i] = wNew[i];

        ++iter;
        if (iter > maxIter) {
            // Safeguard against infinite loops in pathological cases
            break;
        }
    }

    // Final clamp to non‑negative (numerical noise)
    for (let i = 0; i < n; ++i) {
        if (x[i] < 0) x[i] = 0;
    }
    return x;
}

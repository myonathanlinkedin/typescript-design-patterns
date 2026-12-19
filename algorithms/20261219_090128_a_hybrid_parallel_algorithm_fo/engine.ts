import { SparseMatrixCSR, Vector, SolverResult } from "./types";

/**
 * Sparse matrix‑vector multiplication (y = A * x).
 * Operates in O(nnz) time where nnz = number of stored values.
 */
export function spmv(A: SparseMatrixCSR, x: Vector): Vector {
    if (x.length !== A.nCols) {
        throw new Error(`Dimension mismatch: x.length (${x.length}) != A.nCols (${A.nCols})`);
    }
    const y: Vector = new Array(A.nRows).fill(0);
    for (let i = 0; i < A.nRows; ++i) {
        const rowStart = A.rowPtr[i];
        const rowEnd = A.rowPtr[i + 1];
        let sum = 0;
        for (let idx = rowStart; idx < rowEnd; ++idx) {
            sum += A.values[idx] * x[A.colIndices[idx]];
        }
        y[i] = sum;
    }
    return y;
}

/**
 * Dot product of two vectors.
 */
export function dot(a: Vector, b: Vector): number {
    if (a.length !== b.length) {
        throw new Error(`Dimension mismatch in dot product: ${a.length} vs ${b.length}`);
    }
    let acc = 0;
    for (let i = 0; i < a.length; ++i) {
        acc += a[i] * b[i];
    }
    return acc;
}

/**
 * Euclidean (L2) norm of a vector.
 */
export function norm(a: Vector): number {
    return Math.sqrt(dot(a, a));
}

/**
 * Jacobi (diagonal) preconditioner.
 * Returns M⁻¹ where M = diag(A). Zero diagonal entries produce Infinity,
 * which is later handled by the CG routine.
 */
export function jacobiPreconditioner(A: SparseMatrixCSR): Vector {
    const MInv: Vector = new Array(A.nRows).fill(0);
    for (let i = 0; i < A.nRows; ++i) {
        const rowStart = A.rowPtr[i];
        const rowEnd = A.rowPtr[i + 1];
        let diagFound = false;
        for (let idx = rowStart; idx < rowEnd; ++idx) {
            if (A.colIndices[idx] === i) {
                const diag = A.values[idx];
                if (diag === 0) {
                    MInv[i] = Infinity; // will cause early termination
                } else {
                    MInv[i] = 1 / diag;
                }
                diagFound = true;
                break;
            }
        }
        if (!diagFound) {
            MInv[i] = Infinity;
        }
    }
    return MInv;
}

/**
 * Apply diagonal preconditioner M⁻¹ to vector r (i.e., z = M⁻¹ * r).
 */
function applyPreconditioner(MInv: Vector, r: Vector): Vector {
    if (MInv.length !== r.length) {
        throw new Error(`Preconditioner dimension mismatch`);
    }
    const z: Vector = new Array(r.length);
    for (let i = 0; i < r.length; ++i) {
        const m = MInv[i];
        if (!isFinite(m)) {
            throw new Error(`Zero diagonal encountered in Jacobi preconditioner at index ${i}`);
        }
        z[i] = m * r[i];
    }
    return z;
}

/**
 * Split a CSR matrix into row‑wise chunks.
 * Each chunk shares the original column indices and values but has its own rowPtr.
 * This function does **not** copy data; it creates lightweight views.
 */
export function splitRows(A: SparseMatrixCSR, chunkSize: number): SparseMatrixCSR[] {
    if (chunkSize <= 0) {
        throw new Error(`Chunk size must be positive`);
    }
    const chunks: SparseMatrixCSR[] = [];
    for (let startRow = 0; startRow < A.nRows; startRow += chunkSize) {
        const endRow = Math.min(startRow + chunkSize, A.nRows);
        const rowPtrChunk = new Array(endRow - startRow + 1);
        const basePtr = A.rowPtr[startRow];
        for (let i = 0; i <= endRow - startRow; ++i) {
            rowPtrChunk[i] = A.rowPtr[startRow + i] - basePtr;
        }
        const chunk: SparseMatrixCSR = {
            values: A.values,
            colIndices: A.colIndices,
            rowPtr: rowPtrChunk,
            nRows: endRow - startRow,
            nCols: A.nCols,
        };
        chunks.push(chunk);
    }
    return chunks;
}

/**
 * Perform sparse matrix‑vector multiplication using pre‑split chunks.
 * The result is the sum of the partial products.
 */
export function spmvChunked(chunks: SparseMatrixCSR[], x: Vector): Vector {
    const y: Vector = new Array(chunks.reduce((s, c) => s + c.nRows, 0)).fill(0);
    let offset = 0;
    for (const chunk of chunks) {
        const partial = spmv(chunk, x);
        for (let i = 0; i < partial.length; ++i) {
            y[offset + i] = partial[i];
        }
        offset += chunk.nRows;
    }
    return y;
}

/**
 * Conjugate Gradient solver for symmetric positive‑definite (SPD) matrices.
 * Optionally accepts a diagonal preconditioner M⁻¹ (Jacobi).
 * Returns the approximate solution and diagnostic information.
 */
export function conjugateGradient(
    A: SparseMatrixCSR,
    b: Vector,
    tol: number = 1e-8,
    maxIter: number = 1000,
    preconditioner?: Vector
): SolverResult {
    if (A.nRows !== A.nCols) {
        throw new Error(`Matrix A must be square`);
    }
    if (b.length !== A.nRows) {
        throw new Error(`Dimension mismatch: b.length (${b.length}) != A.nRows (${A.nRows})`);
    }

    const n = A.nRows;
    let x: Vector = new Array(n).fill(0); // initial guess = zero vector
    let r = subtractVectors(b, spmv(A, x)); // r0 = b - A*x0
    let z: Vector;
    if (preconditioner) {
        z = applyPreconditioner(preconditioner, r);
    } else {
        z = r.slice(); // no preconditioning
    }
    let p = z.slice();
    let rsOld = dot(r, z);
    const bNorm = norm(b);
    if (bNorm === 0) {
        // Trivial system 0 = 0
        return { x, iterations: 0, residualNorm: 0 };
    }

    for (let iter = 1; iter <= maxIter; ++iter) {
        const Ap = spmv(A, p);
        const alpha = rsOld / dot(p, Ap);
        // x_{k+1} = x_k + alpha * p_k
        for (let i = 0; i < n; ++i) {
            x[i] += alpha * p[i];
        }
        // r_{k+1} = r_k - alpha * A * p_k
        for (let i = 0; i < n; ++i) {
            r[i] -= alpha * Ap[i];
        }
        const residual = norm(r);
        if (residual / bNorm < tol) {
            return { x, iterations: iter, residualNorm: residual };
        }
        // Apply preconditioner
        if (preconditioner) {
            z = applyPreconditioner(preconditioner, r);
        } else {
            z = r.slice();
        }
        const rsNew = dot(r, z);
        const beta = rsNew / rsOld;
        // p_{k+1} = z_{k+1} + beta * p_k
        for (let i = 0; i < n; ++i) {
            p[i] = z[i] + beta * p[i];
        }
        rsOld = rsNew;
    }
    // If we exit the loop, maxIter was reached without convergence.
    const finalResidual = norm(r);
    return { x, iterations: maxIter, residualNorm: finalResidual };
}

/**
 * Helper: vector subtraction a - b.
 */
function subtractVectors(a: Vector, b: Vector): Vector {
    if (a.length !== b.length) {
        throw new Error(`Dimension mismatch in vector subtraction`);
    }
    const out: Vector = new Array(a.length);
    for (let i = 0; i < a.length; ++i) {
        out[i] = a[i] - b[i];
    }
    return out;
}

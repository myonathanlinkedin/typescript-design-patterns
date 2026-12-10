export type ModelFunction = (params: number[], x: number) => number;

/**
 * Compute the residual vector r_i = y_i - f(p, x_i)
 */
export function computeResiduals(
    model: ModelFunction,
    params: number[],
    xs: number[],
    ys: number[]
): number[] {
    const n = xs.length;
    const res: number[] = new Array(n);
    for (let i = 0; i < n; i++) {
        res[i] = ys[i] - model(params, xs[i]);
    }
    return res;
}

/**
 * Approximate Jacobian J_{i,j} = -∂f/∂p_j evaluated at (p, x_i)
 * using forward finite differences.
 */
export function computeJacobian(
    model: ModelFunction,
    params: number[],
    xs: number[],
    epsilon = 1e-8
): number[][] {
    const m = xs.length;
    const n = params.length;
    const J: number[][] = Array.from({ length: m }, () => new Array(n));
    const f0 = xs.map((x) => model(params, x));

    for (let j = 0; j < n; j++) {
        const perturbed = params.slice();
        const h = Math.max(Math.abs(params[j]), 1) * epsilon;
        perturbed[j] += h;
        const f1 = xs.map((x) => model(perturbed, x));
        for (let i = 0; i < m; i++) {
            // derivative of model w.r.t param j (negative sign for residual)
            J[i][j] = -(f1[i] - f0[i]) / h;
        }
    }
    return J;
}

/**
 * Solve a linear system A * x = b where A is symmetric positive definite
 * using Cholesky decomposition.
 * Returns null if decomposition fails.
 */
export function solveSPD(A: number[][], b: number[]): number[] | null {
    const n = A.length;
    // Build lower triangular L such that A = L * L^T
    const L: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) {
        for (let j = 0; j <= i; j++) {
            let sum = A[i][j];
            for (let k = 0; k < j; k++) {
                sum -= L[i][k] * L[j][k];
            }
            if (i === j) {
                if (sum <= 0) return null; // not positive definite
                L[i][j] = Math.sqrt(sum);
            } else {
                L[i][j] = sum / L[j][j];
            }
        }
    }

    // Solve L * y = b
    const y: number[] = new Array(n);
    for (let i = 0; i < n; i++) {
        let sum = b[i];
        for (let k = 0; k < i; k++) {
            sum -= L[i][k] * y[k];
        }
        y[i] = sum / L[i][i];
    }

    // Solve L^T * x = y
    const x: number[] = new Array(n);
    for (let i = n - 1; i >= 0; i--) {
        let sum = y[i];
        for (let k = i + 1; k < n; k++) {
            sum -= L[k][i] * x[k];
        }
        x[i] = sum / L[i][i];
    }
    return x;
}

/**
 * Levenberg-Marquardt optimizer for nonlinear least squares.
 * Returns the estimated parameters.
 */
export function levenbergMarquardt(
    model: ModelFunction,
    xs: number[],
    ys: number[],
    initialParams: number[],
    options?: {
        maxIter?: number;
        tolParam?: number;
        tolRes?: number;
        lambdaInit?: number;
        lambdaFactor?: number;
    }
): { params: number[]; iterations: number; converged: boolean } {
    const maxIter = options?.maxIter ?? 100;
    const tolParam = options?.tolParam ?? 1e-8;
    const tolRes = options?.tolRes ?? 1e-8;
    let lambda = options?.lambdaInit ?? 1e-3;
    const lambdaFactor = options?.lambdaFactor ?? 10;

    let params = initialParams.slice();
    let residuals = computeResiduals(model, params, xs, ys);
    let prevCost = 0.5 * residuals.reduce((s, r) => s + r * r, 0);

    for (let iter = 0; iter < maxIter; iter++) {
        const J = computeJacobian(model, params, xs);
        const JT = transpose(J);
        const JTJ = multiplyMatrices(JT, J);
        const JTr = multiplyMatrixVector(JT, residuals);

        // Apply damping: (JTJ + λ·I) Δ = J^T r
        const n = params.length;
        const A: number[][] = JTJ.map((row, i) => {
            const copy = row.slice();
            copy[i] += lambda;
            return copy;
        });

        const delta = solveSPD(A, JTr);
        if (delta === null) {
            // fallback: increase damping and continue
            lambda *= lambdaFactor;
            continue;
        }

        const newParams = params.map((p, i) => p + delta[i]);
        const newResiduals = computeResiduals(model, newParams, xs, ys);
        const newCost = 0.5 * newResiduals.reduce((s, r) => s + r * r, 0);

        // Gain ratio
        const gainDenom = 0.5 * delta.reduce((s, d, i) => s + d * (lambda * d + JTr[i]), 0);
        const rho = (prevCost - newCost) / gainDenom;

        if (rho > 0) {
            // Accept step
            params = newParams;
            residuals = newResiduals;
            prevCost = newCost;
            lambda = lambda / Math.max(1, 3 * rho);
        } else {
            // Reject step
            lambda *= lambdaFactor;
        }

        // Convergence tests
        const maxDelta = Math.max(...delta.map((d) => Math.abs(d)));
        const maxRes = Math.max(...residuals.map((r) => Math.abs(r)));
        if (maxDelta < tolParam && maxRes < tolRes) {
            return { params, iterations: iter + 1, converged: true };
        }
    }
    return { params, iterations: maxIter, converged: false };
}

/* ---------- Linear‑algebra helpers ---------- */
function transpose(M: number[][]): number[][] {
    const rows = M.length;
    const cols = M[0].length;
    const T: number[][] = Array.from({ length: cols }, () => new Array(rows));
    for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
            T[j][i] = M[i][j];
        }
    }
    return T;
}

function multiplyMatrices(A: number[][], B: number[][]): number[][] {
    const aRows = A.length;
    const aCols = A[0].length;
    const bCols = B[0].length;
    const C: number[][] = Array.from({ length: aRows }, () => new Array(bCols).fill(0));
    for (let i = 0; i < aRows; i++) {
        for (let k = 0; k < aCols; k++) {
            const aik = A[i][k];
            for (let j = 0; j < bCols; j++) {
                C[i][j] += aik * B[k][j];
            }
        }
    }
    return C;
}

function multiplyMatrixVector(A: number[][], v: number[]): number[] {
    const rows = A.length;
    const cols = A[0].length;
    const result: number[] = new Array(rows).fill(0);
    for (let i = 0; i < rows; i++) {
        let sum = 0;
        for (let j = 0; j < cols; j++) {
            sum += A[i][j] * v[j];
        }
        result[i] = sum;
    }
    return result;
}

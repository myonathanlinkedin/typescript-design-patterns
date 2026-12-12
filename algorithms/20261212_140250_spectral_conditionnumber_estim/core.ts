export class SparseMatrix {
    readonly rows: number;
    readonly cols: number;
    private entries: Map<number, Map<number, number>>;

    constructor(rows: number, cols: number, entries?: Map<number, Map<number, number>>) {
        this.rows = rows;
        this.cols = cols;
        this.entries = entries ?? new Map();
    }

    static fromEntries(rows: number, cols: number, data: [number, number, number][]): SparseMatrix {
        const map = new Map<number, Map<number, number>>();
        for (const [r, c, v] of data) {
            if (!map.has(r)) map.set(r, new Map());
            map.get(r)!.set(c, v);
        }
        return new SparseMatrix(rows, cols, map);
    }

    multiplyVector(v: number[]): number[] {
        if (v.length !== this.cols) throw new Error('Dimension mismatch');
        const result = new Array(this.rows).fill(0);
        for (const [r, rowMap] of this.entries) {
            let sum = 0;
            for (const [c, val] of rowMap) {
                sum += val * v[c];
            }
            result[r] = sum;
        }
        return result;
    }

    transpose(): SparseMatrix {
        const trans = new Map<number, Map<number, number>>();
        for (const [r, rowMap] of this.entries) {
            for (const [c, val] of rowMap) {
                if (!trans.has(c)) trans.set(c, new Map());
                trans.get(c)!.set(r, val);
            }
        }
        return new SparseMatrix(this.cols, this.rows, trans);
    }

    toDense(): number[][] {
        const dense = Array.from({ length: this.rows }, () => new Array(this.cols).fill(0));
        for (const [r, rowMap] of this.entries) {
            for (const [c, val] of rowMap) {
                dense[r][c] = val;
            }
        }
        return dense;
    }

    private static normalize(v: number[]): number[] {
        const norm = Math.hypot(...v);
        if (norm === 0) return v;
        return v.map(x => x / norm);
    }

    private static dot(u: number[], v: number[]): number {
        return u.reduce((sum, ui, i) => sum + ui * v[i], 0);
    }

    private static solveLinearSystem(A: number[][], b: number[]): number[] {
        const n = A.length;
        const M = A.map(row => row.slice());
        const B = b.slice();

        for (let i = 0; i < n; i++) {
            // Partial pivot
            let maxRow = i;
            for (let k = i + 1; k < n; k++) {
                if (Math.abs(M[k][i]) > Math.abs(M[maxRow][i])) maxRow = k;
            }
            if (Math.abs(M[maxRow][i]) < 1e-12) throw new Error('Matrix is singular');
            [M[i], M[maxRow]] = [M[maxRow], M[i]];
            [B[i], B[maxRow]] = [B[maxRow], B[i]];

            // Eliminate
            for (let k = i + 1; k < n; k++) {
                const factor = M[k][i] / M[i][i];
                for (let j = i; j < n; j++) {
                    M[k][j] -= factor * M[i][j];
                }
                B[k] -= factor * B[i];
            }
        }

        // Back substitution
        const x = new Array(n).fill(0);
        for (let i = n - 1; i >= 0; i--) {
            let sum = B[i];
            for (let j = i + 1; j < n; j++) {
                sum -= M[i][j] * x[j];
            }
            x[i] = sum / M[i][i];
        }
        return x;
    }

    private static powerIteration(A: number[][], maxIter: number, tol: number): { eigenvalue: number; eigenvector: number[] } {
        const n = A.length;
        let x = Array.from({ length: n }, () => Math.random());
        x = SparseMatrix.normalize(x);
        let eigenvalue = 0;
        for (let iter = 0; iter < maxIter; iter++) {
            const y = A.map(row => SparseMatrix.dot(row, x));
            const yNorm = Math.hypot(...y);
            if (yNorm === 0) break;
            const xNew = y.map(v => v / yNorm);
            const lambda = SparseMatrix.dot(xNew, A.map(row => SparseMatrix.dot(row, xNew)));
            if (Math.abs(lambda - eigenvalue) < tol) {
                return { eigenvalue: lambda, eigenvector: xNew };
            }
            x = xNew;
            eigenvalue = lambda;
        }
        return { eigenvalue, eigenvector: x };
    }

    private static inversePowerIteration(A: number[][], maxIter: number, tol: number): { eigenvalue: number; eigenvector: number[] } {
        const n = A.length;
        let x = Array.from({ length: n }, () => Math.random());
        x = SparseMatrix.normalize(x);
        let eigenvalue = 0;
        for (let iter = 0; iter < maxIter; iter++) {
            const y = SparseMatrix.solveLinearSystem(A, x);
            const yNorm = Math.hypot(...y);
            if (yNorm === 0) break;
            const xNew = y.map(v => v / yNorm);
            const lambda = SparseMatrix.dot(xNew, A.map(row => SparseMatrix.dot(row, xNew)));
            if (Math.abs(lambda - eigenvalue) < tol) {
                return { eigenvalue: lambda, eigenvector: xNew };
            }
            x = xNew;
            eigenvalue = lambda;
        }
        return { eigenvalue, eigenvector: x };
    }

    estimateConditionNumber(maxIter = 1000, tol = 1e-6): number {
        const At = this.transpose();
        const M = this.multiplyMatrix(At); // M = A^T * A
        const denseM = M.toDense();

        const { eigenvalue: lambdaMax } = SparseMatrix.powerIteration(denseM, maxIter, tol);
        let lambdaMin: number;
        try {
            const { eigenvalue: lambdaInv } = SparseMatrix.inversePowerIteration(denseM, maxIter, tol);
            lambdaMin = 1 / lambdaInv;
        } catch {
            return Infinity;
        }

        if (lambdaMin === 0) return Infinity;
        const sigmaMax = Math.sqrt(lambdaMax);
        const sigmaMin = Math.sqrt(lambdaMin);
        return sigmaMax / sigmaMin;
    }

    private multiplyMatrix(other: SparseMatrix): SparseMatrix {
        if (this.cols !== other.rows) throw new Error('Dimension mismatch for multiplication');
        const resultEntries = new Map<number, Map<number, number>>();
        for (const [i, rowMap] of this.entries) {
            for (const [k, valA] of rowMap) {
                const rowB = other.entries.get(k);
                if (!rowB) continue;
                for (const [j, valB] of rowB) {
                    const current = resultEntries.get(i)?.get(j) ?? 0;
                    const newVal = current + valA * valB;
                    if (!resultEntries.has(i)) resultEntries.set(i, new Map());
                    resultEntries.get(i)!.set(j, newVal);
                }
            }
        }
        return new SparseMatrix(this.rows, other.cols, resultEntries);
    }
}

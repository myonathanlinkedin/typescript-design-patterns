export interface SparseMatrixCSR {
    /** Non-zero values of the matrix, stored row-wise */
    values: number[];
    /** Column index for each value in `values` */
    colIndices: number[];
    /** Row pointer: rowPtr[i] is the index in `values` where row i starts */
    rowPtr: number[];
    /** Number of rows in the matrix */
    nRows: number;
    /** Number of columns in the matrix */
    nCols: number;
}

/** Dense vector type */
export type Vector = number[];

/** Result of an iterative linear solver */
export interface SolverResult {
    /** Approximate solution vector */
    x: Vector;
    /** Number of iterations performed */
    iterations: number;
    /** Euclidean norm of the final residual */
    residualNorm: number;
}

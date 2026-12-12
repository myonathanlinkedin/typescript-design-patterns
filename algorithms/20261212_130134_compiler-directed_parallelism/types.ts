export interface Constraints {
    /** Maximum allowed total execution time in milliseconds */
    readonly maxTimeMs: number;
    /** Maximum allowed total energy consumption in joules */
    readonly maxEnergyJ: number;
    /** Base (idle) energy consumption per worker per millisecond (J/ms) */
    readonly baseEnergyPerMs: number;
    /** Energy consumption per millisecond of actual work (J/ms) */
    readonly workEnergyPerMs: number;
    /** Optional hard cap on number of workers; defaults to total work (ms) */
    readonly maxWorkers?: number;
}

export interface ParallelismResult {
    /** All worker counts that satisfy the constraints (sorted ascending) */
    readonly feasibleWorkers: readonly number[];
    /** Minimum feasible worker count, or null if none */
    readonly minWorkers: number | null;
    /** Maximum feasible worker count, or null if none */
    readonly maxWorkers: number | null;
}

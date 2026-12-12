import { Constraints, ParallelismResult } from "./types";

/**
 * Computes the set of integer worker counts that satisfy both time and energy constraints.
 *
 * The model assumes:
 *  - Tasks are independent and perfectly parallelizable.
 *  - Load is evenly distributed, so each worker runs for `ceil(totalWork / workers)` ms.
 *  - Energy consists of a base idle component (per worker per time) and a work component
 *    proportional to total work, independent of parallelism.
 *
 * @param taskDurationsMs Array of task durations in milliseconds.
 * @param constraints Performance and energy limits.
 * @returns ParallelismResult describing feasible worker counts.
 */
export function computeFeasibleParallelism(
    taskDurationsMs: readonly number[],
    constraints: Constraints
): ParallelismResult {
    // Defensive validation (pure, no side‑effects)
    if (constraints.maxTimeMs < 0) {
        throw new Error("maxTimeMs must be non‑negative");
    }
    if (constraints.maxEnergyJ < 0) {
        throw new Error("maxEnergyJ must be non‑negative");
    }
    if (constraints.baseEnergyPerMs < 0 || constraints.workEnergyPerMs < 0) {
        throw new Error("Energy rates must be non‑negative");
    }

    const totalWork = taskDurationsMs.reduce((a, b) => a + b, 0); // in ms

    // Edge case: no work at all → zero time, zero energy.
    if (totalWork === 0) {
        const upper = constraints.maxWorkers ?? 1;
        const workers = Array.from({ length: upper }, (_, i) => i + 1);
        return {
            feasibleWorkers: workers,
            minWorkers: workers.length > 0 ? workers[0] : null,
            maxWorkers: workers.length > 0 ? workers[workers.length - 1] : null,
        };
    }

    const maxWorkersCap = constraints.maxWorkers ?? totalWork; // at most one ms per worker
    const maxWorkers = Math.max(1, Math.floor(maxWorkersCap));

    const feasible: number[] = [];

    for (let w = 1; w <= maxWorkers; ++w) {
        // Makespan with perfect load balancing (ceil for integer ms)
        const makespan = Math.ceil(totalWork / w); // ms

        // Energy model:
        //   base energy = w * baseRate * makespan
        //   work energy = totalWork * workRate
        const totalEnergy =
            w * constraints.baseEnergyPerMs * makespan +
            totalWork * constraints.workEnergyPerMs; // joules

        if (makespan <= constraints.maxTimeMs && totalEnergy <= constraints.maxEnergyJ) {
            feasible.push(w);
        }
    }

    return {
        feasibleWorkers: feasible,
        minWorkers: feasible.length > 0 ? feasible[0] : null,
        maxWorkers: feasible.length > 0 ? feasible[feasible.length - 1] : null,
    };
}

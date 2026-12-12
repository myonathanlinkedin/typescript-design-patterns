import { computeFeasibleParallelism } from "./engine";
import { Constraints } from "./types";

/**
 * Simple assertion helper that throws on failure.
 */
function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error(`Assertion failed: ${message}`);
    }
}

/**
 * Runs a suite of deterministic unit tests covering typical and edge scenarios.
 */
function runTests(): void {
    // Test 1: Loose constraints – all worker counts feasible.
    {
        const tasks = [100, 200, 300]; // totalWork = 600 ms
        const constraints: Constraints = {
            maxTimeMs: 600,
            maxEnergyJ: 1000,
            baseEnergyPerMs: 0.1,
            workEnergyPerMs: 0.5,
        };
        const result = computeFeasibleParallelism(tasks, constraints);
        assert(result.minWorkers === 1, "Test1 minWorkers should be 1");
        assert(result.maxWorkers === 600, "Test1 maxWorkers should equal totalWork (default cap)");
        assert(result.feasibleWorkers.length === 600, "Test1 should have 600 feasible workers");
    }

    // Test 2: Tight time constraint – only higher parallelism works.
    {
        const tasks = [100, 200, 300]; // totalWork = 600 ms
        const constraints: Constraints = {
            maxTimeMs: 250,
            maxEnergyJ: 1000,
            baseEnergyPerMs: 0.1,
            workEnergyPerMs: 0.5,
        };
        const result = computeFeasibleParallelism(tasks, constraints);
        // Required workers >= ceil(600 / 250) = 3
        assert(result.minWorkers === 3, "Test2 minWorkers should be 3");
        assert(result.maxWorkers === 600, "Test2 maxWorkers should be 600");
        assert(result.feasibleWorkers[0] === 3, "Test2 first feasible worker should be 3");
    }

    // Test 3: Impossible energy budget – no feasible workers.
    {
        const tasks = [100, 200, 300]; // totalWork = 600 ms
        const constraints: Constraints = {
            maxTimeMs: 1000,
            maxEnergyJ: 200, // too low
            baseEnergyPerMs: 0.1,
            workEnergyPerMs: 0.5,
        };
        const result = computeFeasibleParallelism(tasks, constraints);
        assert(result.feasibleWorkers.length === 0, "Test3 should have zero feasible workers");
        assert(result.minWorkers === null, "Test3 minWorkers should be null");
        assert(result.maxWorkers === null, "Test3 maxWorkers should be null");
    }

    // Test 4: Zero work – any worker count up to explicit cap is feasible.
    {
        const tasks: number[] = []; // totalWork = 0
        const constraints: Constraints = {
            maxTimeMs: 0,
            maxEnergyJ: 0,
            baseEnergyPerMs: 0.1,
            workEnergyPerMs: 0.5,
            maxWorkers: 5,
        };
        const result = computeFeasibleParallelism(tasks, constraints);
        assert(result.feasibleWorkers.length === 5, "Test4 should have 5 feasible workers");
        assert(result.minWorkers === 1, "Test4 minWorkers should be 1");
        assert(result.maxWorkers === 5, "Test4 maxWorkers should be 5");
    }

    // Test 5: Verify monotonicity – as workers increase, makespan never increases.
    {
        const tasks = [400, 200]; // totalWork = 600 ms
        const constraints: Constraints = {
            maxTimeMs: 600,
            maxEnergyJ: 5000,
            baseEnergyPerMs: 0.05,
            workEnergyPerMs: 0.2,
        };
        const result = computeFeasibleParallelism(tasks, constraints);
        // Ensure the list is strictly increasing by 1 (no gaps) up to maxWorkers
        for (let i = 1; i < result.feasibleWorkers.length; ++i) {
            assert(
                result.feasibleWorkers[i] === result.feasibleWorkers[i - 1] + 1,
                "Test5 feasible workers should be consecutive"
            );
        }
    }

    console.log("All tests passed.");
}

/**
 * Demonstration driver – prints a sample computation.
 */
function demo(): void {
    const tasks = [120, 80, 200, 150]; // totalWork = 550 ms
    const constraints: Constraints = {
        maxTimeMs: 300,
        maxEnergyJ: 400,
        baseEnergyPerMs: 0.08,
        workEnergyPerMs: 0.4,
        maxWorkers: 10,
    };
    const result = computeFeasibleParallelism(tasks, constraints);
    console.log("Demo:");
    console.log(`  Total work: ${tasks.reduce((a, b) => a + b, 0)} ms`);
    console.log(`  Constraints: time ≤ ${constraints.maxTimeMs} ms, energy ≤ ${constraints.maxEnergyJ} J`);
    console.log(`  Feasible workers: ${result.feasibleWorkers.join(", ") || "none"}`);
    if (result.minWorkers !== null) {
        console.log(`  Minimum feasible workers: ${result.minWorkers}`);
        console.log(`  Maximum feasible workers: ${result.maxWorkers}`);
    } else {
        console.log("  No feasible parallelism configuration found.");
    }
}

// Execute tests then demo
runTests();
demo();

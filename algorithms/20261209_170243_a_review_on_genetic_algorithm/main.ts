import { GAParams } from "./types";
import { runGA } from "./engine";

/**
 * Fitness function for the classic OneMax problem:
 * count the number of 1‑bits in the chromosome.
 */
function oneMaxFitness(chrom: Uint8Array): number {
    let sum = 0;
    for (let i = 0; i < chrom.length; i++) {
        sum += chrom[i];
    }
    return sum;
}

/**
 * Helper to create a GA parameter set with sensible defaults.
 */
function defaultParams(overrides?: Partial<GAParams>): GAParams {
    const base: GAParams = {
        populationSize: 30,
        chromosomeLength: 20,
        crossoverRate: 0.7,
        mutationRate: 0.01,
        generations: 50,
        tournamentSize: 3,
        seed: 42,
    };
    return { ...base, ...overrides };
}

/* ==========================
   Unit‑test suite (deterministic)
   ========================== */

function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error("Assertion failed: " + message);
    }
}

// Test 1: Standard configuration should converge to optimal fitness (20) for OneMax.
(() => {
    const params = defaultParams({ generations: 100, seed: 12345 });
    const best = runGA(params, oneMaxFitness);
    assert(best.fitness === params.chromosomeLength,
        `Standard GA did not reach optimal fitness. Expected ${params.chromosomeLength}, got ${best.fitness}`);
})();

// Test 2: Zero mutation rate – algorithm should still improve via crossover but may stall.
(() => {
    const params = defaultParams({ mutationRate: 0, generations: 30, seed: 7 });
    const best = runGA(params, oneMaxFitness);
    // With zero mutation, the best fitness cannot exceed the initial maximum.
    const initialMax = Math.max(...runGA({ ...params, generations: 0 }, oneMaxFitness).fitness);
    assert(best.fitness >= initialMax,
        `Zero‑mutation GA produced fitness lower than initial maximum.`);
})();

// Test 3: Population size of 1 – algorithm reduces to hill climbing via mutation.
(() => {
    const params = defaultParams({ populationSize: 1, generations: 200, mutationRate: 0.2, seed: 99 });
    const best = runGA(params, oneMaxFitness);
    assert(best.fitness === params.chromosomeLength,
        `Single‑individual GA failed to reach optimum. Got ${best.fitness}`);
})();

// Test 4: Chromosome length zero – fitness is trivially zero and algorithm must not error.
(() => {
    const params = defaultParams({ chromosomeLength: 0, generations: 10, seed: 1 });
    const best = runGA(params, oneMaxFitness);
    assert(best.fitness === 0, `Zero‑length chromosome should have fitness 0, got ${best.fitness}`);
})();

// Test 5: Crossover rate 0 – only mutation drives evolution.
(() => {
    const params = defaultParams({ crossoverRate: 0, generations: 150, mutationRate: 0.05, seed: 2021 });
    const best = runGA(params, oneMaxFitness);
    assert(best.fitness === params.chromosomeLength,
        `GA with no crossover failed to reach optimum. Got ${best.fitness}`);
})();

console.log("All GA unit tests passed.");

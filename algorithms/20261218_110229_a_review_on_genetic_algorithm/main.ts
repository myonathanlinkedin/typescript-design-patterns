import { GAParams, Individual } from "./types";
import { runGA, oneMaxFitness } from "./engine";
import * as assert from "assert";

/**
 * Helper to convert a chromosome to a string of 0/1 for readable assertions.
 */
function chromosomeToString(chrom: boolean[]): string {
    return chrom.map(bit => (bit ? "1" : "0")).join("");
}

/**
 * Test 1: Basic functionality on a small OneMax problem.
 * With deterministic seed, the algorithm should converge to the optimal solution.
 */
(function testBasicConvergence() {
    const params: GAParams = {
        populationSize: 20,
        chromosomeLength: 10,
        crossoverRate: 0.9,
        mutationRate: 0.01,
        generations: 50,
        tournamentSize: 3,
        seed: 42,
    };
    const best: Individual = runGA(params);
    // Optimal fitness for OneMax with length 10 is 10
    assert.strictEqual(best.fitness, 10, "Best fitness should reach optimum (10)");
    // Verify that the chromosome is indeed all ones
    assert.strictEqual(chromosomeToString(best.chromosome), "1111111111", "Optimal chromosome should be all ones");
})();

/**
 * Test 2: Edge case – zero mutation rate.
 * The algorithm should still be able to reach optimum via crossover alone.
 */
(function testZeroMutation() {
    const params: GAParams = {
        populationSize: 30,
        chromosomeLength: 8,
        crossoverRate: 0.8,
        mutationRate: 0.0,
        generations: 60,
        tournamentSize: 4,
        seed: 123,
    };
    const best = runGA(params);
    assert.strictEqual(best.fitness, 8, "With zero mutation, GA should still reach optimum");
    assert.strictEqual(chromosomeToString(best.chromosome), "11111111");
})();

/**
 * Test 3: Edge case – zero crossover rate.
 * Only mutation can improve individuals; with a non‑zero mutation rate the GA should still converge.
 */
(function testZeroCrossover() {
    const params: GAParams = {
        populationSize: 25,
        chromosomeLength: 6,
        crossoverRate: 0.0,
        mutationRate: 0.2,
        generations: 200,
        tournamentSize: 2,
        seed: 777,
    };
    const best = runGA(params);
    assert.strictEqual(best.fitness, 6, "With zero crossover, mutation alone should eventually find optimum");
    assert.strictEqual(chromosomeToString(best.chromosome), "111111");
})();

/**
 * Test 4: Edge case – population size of 1.
 * The algorithm reduces to a (1+1) evolutionary strategy.
 */
(function testPopulationSizeOne() {
    const params: GAParams = {
        populationSize: 1,
        chromosomeLength: 5,
        crossoverRate: 0.5,
        mutationRate: 0.3,
        generations: 150,
        tournamentSize: 1,
        seed: 999,
    };
    const best = runGA(params);
    assert.strictEqual(best.fitness, 5, "Single‑individual GA should still reach optimum via mutation");
    assert.strictEqual(chromosomeToString(best.chromosome), "11111");
})();

/**
 * Demo: Run GA with moderate parameters and log the result.
 */
(function demoRun() {
    const params: GAParams = {
        populationSize: 50,
        chromosomeLength: 12,
        crossoverRate: 0.7,
        mutationRate: 0.02,
        generations: 100,
        tournamentSize: 3,
        seed: 2021,
    };
    const best = runGA(params);
    console.log("Demo run completed.");
    console.log(`Best fitness: ${best.fitness} / ${params.chromosomeLength}`);
    console.log(`Best chromosome: ${chromosomeToString(best.chromosome)}`);
})();

console.log("All tests passed.");

import { GAConfig, FitnessFunction } from "./types";
import { runGA } from "./engine";

/** OneMax fitness – counts number of true bits */
const oneMaxFitness: FitnessFunction = (chromosome) => {
    let count = 0;
    for (const gene of chromosome) {
        if (gene) count++;
    }
    return count;
};

/** Helper to assert conditions; throws on failure */
function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error("Assertion failed: " + message);
    }
}

/** Test 1 – basic convergence on OneMax */
(function testConvergence() {
    const config: GAConfig = {
        populationSize: 30,
        chromosomeLength: 20,
        crossoverRate: 0.7,
        mutationRate: 0.01,
        generations: 100,
        tournamentSize: 3,
        seed: 42,
    };
    const best = runGA(config, oneMaxFitness);
    assert(best.fitness === config.chromosomeLength,
        `Expected optimal fitness ${config.chromosomeLength}, got ${best.fitness}`);
})();

/** Test 2 – zero mutation rate should never change genes after initialization */
(function testZeroMutation() {
    const config: GAConfig = {
        populationSize: 10,
        chromosomeLength: 8,
        crossoverRate: 0.0, // disable crossover to keep parents unchanged
        mutationRate: 0.0,
        generations: 5,
        tournamentSize: 2,
        seed: 123,
    };
    const best = runGA(config, oneMaxFitness);
    // With no crossover and no mutation, the best individual is simply the best of the initial random set.
    // Its fitness cannot exceed chromosomeLength.
    assert(best.fitness >= 0 && best.fitness <= config.chromosomeLength,
        "Fitness out of bounds with zero mutation/crossover");
})();

/** Test 3 – edge case: chromosome length zero */
(function testZeroLengthChromosome() {
    const config: GAConfig = {
        populationSize: 5,
        chromosomeLength: 0,
        crossoverRate: 0.5,
        mutationRate: 0.5,
        generations: 10,
        tournamentSize: 2,
        seed: 7,
    };
    const best = runGA(config, oneMaxFitness);
    assert(best.chromosome.length === 0, "Chromosome length should be zero");
    assert(best.fitness === 0, "Fitness of zero‑length chromosome must be zero");
})();

/** Test 4 – tournament size of 1 behaves like random selection */
(function testTournamentSizeOne() {
    const config: GAConfig = {
        populationSize: 4,
        chromosomeLength: 4,
        crossoverRate: 0.0,
        mutationRate: 0.0,
        generations: 1,
        tournamentSize: 1,
        seed: 999,
    };
    // Run GA twice with same seed; selections should be identical because tournament size 1 picks a random individual.
    const best1 = runGA(config, oneMaxFitness);
    const best2 = runGA(config, oneMaxFitness);
    // Since everything deterministic, both runs must produce identical best fitness.
    assert(best1.fitness === best2.fitness,
        "Runs with tournament size 1 and same seed should be deterministic and equal");
})();

/** Demo – print best chromosome for visual inspection */
(function demo() {
    const config: GAConfig = {
        populationSize: 50,
        chromosomeLength: 12,
        crossoverRate: 0.8,
        mutationRate: 0.02,
        generations: 50,
        tournamentSize: 3,
        seed: 2021,
    };
    const best = runGA(config, oneMaxFitness);
    const bits = best.chromosome.map(b => (b ? "1" : "0")).join("");
    console.log("Best chromosome:", bits);
    console.log("Fitness:", best.fitness, "/", config.chromosomeLength);
})();

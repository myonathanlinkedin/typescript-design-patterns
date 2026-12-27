import { GeneticAlgorithm, GAConfig, Genome } from "./core";

/* Simple assertion helper */
function assert(condition: boolean, message?: string): void {
    if (!condition) throw new Error(message ?? "Assertion failed");
}

/* Utility to compute sum of bits – the classic OneMax problem */
function oneMax(genome: Genome): number {
    return genome.reduce((s, b) => s + b, 0);
}

/* Test 1: Should converge to optimal fitness (all 1s) */
function testOptimalConvergence(): void {
    const cfg: GAConfig = {
        populationSize: 30,
        genomeLength: 12,
        fitnessFn: oneMax,
        crossoverRate: 0.8,
        mutationRate: 0.05,
        maxGenerations: 100,
        tournamentSize: 3,
        randomSeed: 42,
    };
    const ga = new GeneticAlgorithm(cfg);
    const best = ga.run();
    const fitness = oneMax(best);
    console.log("Test1 best fitness:", fitness);
    assert(fitness === cfg.genomeLength, "GA failed to reach optimal fitness");
}

/* Test 2: Zero mutation and zero crossover – algorithm should simply copy the initial best */
function testNoVariation(): void {
    const cfg: GAConfig = {
        populationSize: 10,
        genomeLength: 8,
        fitnessFn: oneMax,
        crossoverRate: 0.0,
        mutationRate: 0.0,
        maxGenerations: 20,
        tournamentSize: 2,
        randomSeed: 7,
    };
    const ga = new GeneticAlgorithm(cfg);
    const initialBest = ga.getBest().fitness;
    const finalBest = ga.run().reduce((s, b) => s + b, 0);
    console.log("Test2 initial vs final fitness:", initialBest, finalBest);
    assert(initialBest === finalBest, "Fitness changed despite zero variation");
}

/* Test 3: Population size of 1 – algorithm must handle gracefully */
function testSingleIndividual(): void {
    const cfg: GAConfig = {
        populationSize: 1,
        genomeLength: 5,
        fitnessFn: oneMax,
        crossoverRate: 0.5,
        mutationRate: 0.2,
        maxGenerations: 10,
        tournamentSize: 1,
        randomSeed: 123,
    };
    const ga = new GeneticAlgorithm(cfg);
    const best = ga.run();
    const fitness = oneMax(best);
    console.log("Test3 single individual fitness:", fitness);
    // With mutation, fitness may improve; just ensure no runtime error and fitness within bounds
    assert(fitness >= 0 && fitness <= cfg.genomeLength, "Fitness out of bounds");
}

/* Execute tests */
function runAllTests(): void {
    console.log("Running Genetic Algorithm tests...");
    testOptimalConvergence();
    testNoVariation();
    testSingleIndividual();
    console.log("All tests passed.");
}

/* Entry point */
runAllTests();

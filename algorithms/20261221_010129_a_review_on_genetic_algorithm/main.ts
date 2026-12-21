import { GeneticAlgorithm, GAConfig, Individual } from './core';
import { strict as assert } from 'assert';

// Simple fitness: count of ones
function countOnes(chrom: Uint8Array): number {
    let sum = 0;
    for (const bit of chrom) sum += bit;
    return sum;
}

// Configuration for a deterministic run
const config: GAConfig = {
    populationSize: 30,
    chromosomeLength: 20,
    crossoverRate: 0.7,
    mutationRate: 0.01,
    maxGenerations: 50,
    tournamentSize: 3,
    seed: 12345,
    fitnessFn: countOnes,
};

// Unit Tests
function testInitialization(): void {
    const ga = new GeneticAlgorithm(config);
    const pop = ga.getPopulation();
    assert.equal(pop.length, config.populationSize, 'Population size mismatch');
    for (const ind of pop) {
        assert.equal(ind.chromosome.length, config.chromosomeLength, 'Chromosome length mismatch');
        assert.ok(ind.fitness >= 0 && ind.fitness <= config.chromosomeLength, 'Fitness out of bounds');
    }
}
function testSelectionDeterminism(): void {
    const ga = new GeneticAlgorithm(config);
    const sel1 = ga['tournamentSelect']();
    const sel2 = ga['tournamentSelect']();
    // With deterministic PRNG, repeated calls produce reproducible results
    const ga2 = new GeneticAlgorithm(config);
    const sel1b = ga2['tournamentSelect']();
    const sel2b = ga2['tournamentSelect']();
    assert.deepEqual(sel1.chromosome, sel1b.chromosome);
    assert.deepEqual(sel2.chromosome, sel2b.chromosome);
}
function testCrossoverProbability(): void {
    const ga = new GeneticAlgorithm({ ...config, crossoverRate: 0 });
    const parentA = new Uint8Array([0, 0, 0, 0]);
    const parentB = new Uint8Array([1, 1, 1, 1]);
    const [c1, c2] = ga['crossover'](parentA, parentB);
    assert.deepEqual(c1, parentA);
    assert.deepEqual(c2, parentB);
}
function testMutationEdgeCases(): void {
    const ga = new GeneticAlgorithm({ ...config, mutationRate: 0 });
    const chrom = new Uint8Array([0, 1, 0, 1]);
    const copy = new Uint8Array(chrom);
    ga['mutate'](chrom);
    assert.deepEqual(chrom, copy, 'Mutation with rate 0 should not change chromosome');

    const gaFull = new GeneticAlgorithm({ ...config, mutationRate: 1 });
    const chrom2 = new Uint8Array([0, 1, 0, 1]);
    gaFull['mutate'](chrom2);
    for (let i = 0; i < chrom2.length; i++) {
        assert.equal(chrom2[i], chrom[i] ^ 1, 'Mutation with rate 1 should flip all bits');
    }
}
function testGAImprovement(): void {
    const ga = new GeneticAlgorithm(config);
    const initialBest = ga.getPopulation().reduce((a, b) => (b.fitness > a.fitness ? b : a)).fitness;
    const finalBestInd = ga.run();
    assert.ok(finalBestInd.fitness >= initialBest, 'GA should not degrade best fitness');
    // For this simple problem, optimal fitness equals chromosomeLength
    assert.ok(finalBestInd.fitness <= config.chromosomeLength, 'Fitness exceeds maximum possible');
}

// Execute Tests
function runTests(): void {
    testInitialization();
    testSelectionDeterminism();
    testCrossoverProbability();
    testMutationEdgeCases();
    testGAImprovement();
    console.log('All tests passed.');
}

// Demonstration
function demo(): void {
    const ga = new GeneticAlgorithm(config);
    const best = ga.run();
    console.log('Best fitness:', best.fitness, '/', config.chromosomeLength);
    console.log('Best chromosome:', Array.from(best.chromosome).join(''));
}

// Run
runTests();
demo();

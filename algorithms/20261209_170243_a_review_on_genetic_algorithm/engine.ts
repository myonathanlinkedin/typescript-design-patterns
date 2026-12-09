import { Chromosome, Individual, GAParams } from "./types";

/**
 * Simple linear congruential generator (LCG) for deterministic randomness.
 * Produces values in the half‑open interval [0, 1).
 */
export class PRNG {
    private state: number;
    private readonly a = 1664525;
    private readonly c = 1013904223;
    private readonly m = 0x100000000; // 2^32

    constructor(seed: number) {
        // Ensure seed is a 32‑bit unsigned integer
        this.state = seed >>> 0;
    }

    /** Return next floating‑point number in [0,1) */
    next(): number {
        this.state = (this.a * this.state + this.c) % this.m;
        return this.state / this.m;
    }

    /** Return integer in [0, max) */
    nextInt(max: number): number {
        return Math.floor(this.next() * max);
    }

    /** Return boolean with probability p of being true */
    nextBool(p: number): boolean {
        return this.next() < p;
    }
}

/**
 * Create a random chromosome of given length.
 */
function randomChromosome(length: number, rng: PRNG): Chromosome {
    const arr = new Uint8Array(length);
    for (let i = 0; i < length; i++) {
        arr[i] = rng.nextBool(0.5) ? 1 : 0;
    }
    return arr;
}

/**
 * Initialise a population with random chromosomes.
 */
export function initialisePopulation(params: GAParams, rng: PRNG, fitnessFn: (c: Chromosome) => number): Individual[] {
    const pop: Individual[] = [];
    for (let i = 0; i < params.populationSize; i++) {
        const chrom = randomChromosome(params.chromosomeLength, rng);
        pop.push({ chromosome: chrom, fitness: fitnessFn(chrom) });
    }
    return pop;
}

/**
 * Tournament selection: pick the best individual among k randomly chosen.
 */
export function tournamentSelect(pop: Individual[], params: GAParams, rng: PRNG): Individual {
    const k = Math.max(1, params.tournamentSize);
    let best = pop[rng.nextInt(pop.length)];
    for (let i = 1; i < k; i++) {
        const contender = pop[rng.nextInt(pop.length)];
        if (contender.fitness > best.fitness) {
            best = contender;
        }
    }
    // Return a shallow copy to avoid accidental mutation of the original
    return { chromosome: new Uint8Array(best.chromosome), fitness: best.fitness };
}

/**
 * Single‑point crossover. Returns two offspring.
 */
export function crossover(parent1: Individual, parent2: Individual, params: GAParams, rng: PRNG, fitnessFn: (c: Chromosome) => number): [Individual, Individual] {
    const length = parent1.chromosome.length;
    if (length === 0 || !rng.nextBool(params.crossoverRate)) {
        // No crossover; clone parents
        const off1: Individual = { chromosome: new Uint8Array(parent1.chromosome), fitness: parent1.fitness };
        const off2: Individual = { chromosome: new Uint8Array(parent2.chromosome), fitness: parent2.fitness };
        return [off1, off2];
    }

    const point = rng.nextInt(length); // crossover point in [0, length)
    const child1Chrom = new Uint8Array(length);
    const child2Chrom = new Uint8Array(length);
    for (let i = 0; i < length; i++) {
        if (i < point) {
            child1Chrom[i] = parent1.chromosome[i];
            child2Chrom[i] = parent2.chromosome[i];
        } else {
            child1Chrom[i] = parent2.chromosome[i];
            child2Chrom[i] = parent1.chromosome[i];
        }
    }
    const child1: Individual = { chromosome: child1Chrom, fitness: fitnessFn(child1Chrom) };
    const child2: Individual = { chromosome: child2Chrom, fitness: fitnessFn(child2Chrom) };
    return [child1, child2];
}

/**
 * Bit‑flip mutation.
 */
export function mutate(ind: Individual, params: GAParams, rng: PRNG, fitnessFn: (c: Chromosome) => number): void {
    const length = ind.chromosome.length;
    for (let i = 0; i < length; i++) {
        if (rng.nextBool(params.mutationRate)) {
            ind.chromosome[i] = ind.chromosome[i] ^ 1; // flip 0↔1
        }
    }
    ind.fitness = fitnessFn(ind.chromosome);
}

/**
 * Run the genetic algorithm and return the best individual found.
 */
export function runGA(params: GAParams, fitnessFn: (c: Chromosome) => number): Individual {
    const rng = new PRNG(params.seed);
    let population = initialisePopulation(params, rng, fitnessFn);

    let bestEver = population.reduce((best, cur) => (cur.fitness > best.fitness ? cur : best));
    for (let gen = 0; gen < params.generations; gen++) {
        const newPop: Individual[] = [];

        while (newPop.length < params.populationSize) {
            // Selection
            const parent1 = tournamentSelect(population, params, rng);
            const parent2 = tournamentSelect(population, params, rng);

            // Crossover
            const [offspring1, offspring2] = crossover(parent1, parent2, params, rng, fitnessFn);

            // Mutation
            mutate(offspring1, params, rng, fitnessFn);
            mutate(offspring2, params, rng, fitnessFn);

            newPop.push(offspring1);
            if (newPop.length < params.populationSize) {
                newPop.push(offspring2);
            }
        }

        population = newPop;
        const genBest = population.reduce((best, cur) => (cur.fitness > best.fitness ? cur : best));
        if (genBest.fitness > bestEver.fitness) {
            bestEver = genBest;
        }
    }
    return bestEver;
}

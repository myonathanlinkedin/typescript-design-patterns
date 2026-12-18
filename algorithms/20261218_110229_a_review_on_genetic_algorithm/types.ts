export type Chromosome = boolean[];

export interface Individual {
    chromosome: Chromosome;
    fitness: number;
}

export interface GAParams {
    /** Number of individuals in the population */
    populationSize: number;
    /** Length of each chromosome (number of genes) */
    chromosomeLength: number;
    /** Probability (0‑1) that two parents will crossover */
    crossoverRate: number;
    /** Probability (0‑1) that a gene will mutate */
    mutationRate: number;
    /** Number of generations to evolve */
    generations: number;
    /** Number of individuals sampled in tournament selection */
    tournamentSize: number;
    /** Seed for deterministic pseudo‑random number generator */
    seed: number;
}

/**
 * Deterministic linear congruential generator (LCG).
 * Parameters are from Numerical Recipes.
 */
export class PRNG {
    private modulus = 0x100000000; // 2^32
    private multiplier = 1664525;
    private increment = 1013904223;
    private state: number;

    constructor(seed: number) {
        this.state = seed >>> 0; // force unsigned 32‑bit
    }

    /** Returns a floating point number in [0, 1) */
    next(): number {
        this.state = (this.multiplier * this.state + this.increment) % this.modulus;
        return this.state / this.modulus;
    }

    /** Returns an integer in [0, max) */
    nextInt(max: number): number {
        return Math.floor(this.next() * max);
    }
}

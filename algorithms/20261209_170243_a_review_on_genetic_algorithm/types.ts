export type Chromosome = Uint8Array;

export interface Individual {
    chromosome: Chromosome;
    fitness: number;
}

export interface GAParams {
    /** Number of individuals in the population */
    populationSize: number;
    /** Length of each chromosome (number of bits) */
    chromosomeLength: number;
    /** Probability (0‑1) that two parents will crossover */
    crossoverRate: number;
    /** Probability (0‑1) that a bit will be flipped during mutation */
    mutationRate: number;
    /** Number of generations to evolve */
    generations: number;
    /** Number of individuals competing in tournament selection */
    tournamentSize: number;
    /** Seed for deterministic pseudo‑random number generator */
    seed: number;
}

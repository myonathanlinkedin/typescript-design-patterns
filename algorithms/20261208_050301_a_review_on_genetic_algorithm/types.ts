export type Chromosome = boolean[];

export interface Individual {
    chromosome: Chromosome;
    fitness: number;
}

export type FitnessFunction = (chromosome: Chromosome) => number;

export interface GAConfig {
    /** Number of individuals in the population */
    populationSize: number;
    /** Length of each chromosome (number of genes) */
    chromosomeLength: number;
    /** Probability (0..1) that two parents will crossover */
    crossoverRate: number;
    /** Probability (0..1) that a gene will mutate */
    mutationRate: number;
    /** Number of generations to evolve */
    generations: number;
    /** Number of individuals sampled in tournament selection */
    tournamentSize: number;
    /** Seed for deterministic pseudo‑random number generator */
    seed: number;
}

import { Chromosome, Individual, GAParams, PRNG } from "./types";

/**
 * Fitness function for the classic OneMax problem:
 * counts the number of true bits.
 */
export function oneMaxFitness(chromosome: Chromosome): number {
    let count = 0;
    for (const gene of chromosome) {
        if (gene) count++;
    }
    return count;
}

/**
 * Creates a random chromosome using the supplied PRNG.
 */
export function randomChromosome(length: number, rng: PRNG): Chromosome {
    const chromosome: Chromosome = new Array(length);
    for (let i = 0; i < length; i++) {
        chromosome[i] = rng.next() < 0.5;
    }
    return chromosome;
}

/**
 * Initializes a population of individuals with random chromosomes.
 */
export function initializePopulation(params: GAParams, rng: PRNG): Individual[] {
    const population: Individual[] = [];
    for (let i = 0; i < params.populationSize; i++) {
        const chromosome = randomChromosome(params.chromosomeLength, rng);
        const fitness = oneMaxFitness(chromosome);
        population.push({ chromosome, fitness });
    }
    return population;
}

/**
 * Evaluates fitness for all individuals in the population.
 */
export function evaluatePopulation(population: Individual[]): void {
    for (const ind of population) {
        ind.fitness = oneMaxFitness(ind.chromosome);
    }
}

/**
 * Tournament selection: randomly pick `tournamentSize` individuals,
 * return the one with highest fitness.
 */
export function tournamentSelect(population: Individual[], params: GAParams, rng: PRNG): Individual {
    const candidates: Individual[] = [];
    const popSize = population.length;
    for (let i = 0; i < params.tournamentSize; i++) {
        const idx = rng.nextInt(popSize);
        candidates.push(population[idx]);
    }
    // Return a deep copy to avoid accidental mutation of the original individual
    const best = candidates.reduce((prev, cur) => (cur.fitness > prev.fitness ? cur : prev));
    return {
        chromosome: best.chromosome.slice(),
        fitness: best.fitness,
    };
}

/**
 * Single‑point crossover. Returns two offspring.
 */
export function crossover(parent1: Chromosome, parent2: Chromosome, params: GAParams, rng: PRNG): [Chromosome, Chromosome] {
    const length = parent1.length;
    if (length === 0) {
        return [[], []];
    }
    if (rng.next() >= params.crossoverRate) {
        // No crossover; clone parents
        return [parent1.slice(), parent2.slice()];
    }
    const point = rng.nextInt(length); // crossover point in [0, length)
    const offspring1 = parent1.slice(0, point).concat(parent2.slice(point));
    const offspring2 = parent2.slice(0, point).concat(parent1.slice(point));
    return [offspring1, offspring2];
}

/**
 * Bit‑flip mutation.
 */
export function mutate(chromosome: Chromosome, params: GAParams, rng: PRNG): Chromosome {
    const mutated = chromosome.slice();
    for (let i = 0; i < mutated.length; i++) {
        if (rng.next() < params.mutationRate) {
            mutated[i] = !mutated[i];
        }
    }
    return mutated;
}

/**
 * Runs the genetic algorithm and returns the best individual found.
 */
export function runGA(params: GAParams): Individual {
    const rng = new PRNG(params.seed);
    let population = initializePopulation(params, rng);
    evaluatePopulation(population);

    let bestOverall = population.reduce((prev, cur) => (cur.fitness > prev.fitness ? cur : prev));

    for (let gen = 0; gen < params.generations; gen++) {
        const newPopulation: Individual[] = [];

        while (newPopulation.length < params.populationSize) {
            // Selection
            const parentA = tournamentSelect(population, params, rng);
            const parentB = tournamentSelect(population, params, rng);

            // Crossover
            const [childChrom1, childChrom2] = crossover(parentA.chromosome, parentB.chromosome, params, rng);

            // Mutation
            const child1 = mutate(childChrom1, params, rng);
            const child2 = mutate(childChrom2, params, rng);

            // Evaluate fitness
            newPopulation.push({ chromosome: child1, fitness: oneMaxFitness(child1) });
            if (newPopulation.length < params.populationSize) {
                newPopulation.push({ chromosome: child2, fitness: oneMaxFitness(child2) });
            }
        }

        population = newPopulation;
        const genBest = population.reduce((prev, cur) => (cur.fitness > prev.fitness ? cur : prev));
        if (genBest.fitness > bestOverall.fitness) {
            bestOverall = { chromosome: genBest.chromosome.slice(), fitness: genBest.fitness };
        }
    }

    return bestOverall;
}

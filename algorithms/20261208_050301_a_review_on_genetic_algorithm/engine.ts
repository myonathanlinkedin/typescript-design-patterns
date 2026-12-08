import { Chromosome, Individual, FitnessFunction, GAConfig } from "./types";

/**
 * Simple linear congruential generator (LCG) for deterministic randomness.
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

/** Create a random chromosome of given length */
function randomChromosome(length: number, rng: PRNG): Chromosome {
    const chromosome: Chromosome = new Array(length);
    for (let i = 0; i < length; i++) {
        chromosome[i] = rng.next() < 0.5;
    }
    return chromosome;
}

/** Initialise a population with random chromosomes */
export function initialisePopulation(config: GAConfig, rng: PRNG): Individual[] {
    const pop: Individual[] = [];
    for (let i = 0; i < config.populationSize; i++) {
        const chromosome = randomChromosome(config.chromosomeLength, rng);
        pop.push({ chromosome, fitness: 0 });
    }
    return pop;
}

/** Evaluate fitness for every individual using supplied fitness function */
export function evaluatePopulation(pop: Individual[], fitnessFn: FitnessFunction): void {
    for (const ind of pop) {
        ind.fitness = fitnessFn(ind.chromosome);
    }
}

/** Tournament selection – returns a copy of the selected individual's chromosome */
export function selectParent(pop: Individual[], config: GAConfig, rng: PRNG): Chromosome {
    const tournament: Individual[] = [];
    const popSize = pop.length;
    for (let i = 0; i < config.tournamentSize; i++) {
        const idx = rng.nextInt(popSize);
        tournament.push(pop[idx]);
    }
    // Choose the individual with highest fitness (break ties by first encountered)
    let best = tournament[0];
    for (const cand of tournament) {
        if (cand.fitness > best.fitness) {
            best = cand;
        }
    }
    // Return a shallow copy to avoid accidental mutation of the original
    return best.chromosome.slice();
}

/** Single‑point crossover */
export function crossover(parent1: Chromosome, parent2: Chromosome, config: GAConfig, rng: PRNG): [Chromosome, Chromosome] {
    const length = parent1.length;
    if (length === 0 || rng.next() >= config.crossoverRate) {
        // No crossover – return clones
        return [parent1.slice(), parent2.slice()];
    }
    // Choose crossover point in [1, length‑1] to ensure mixing
    const point = rng.nextInt(length - 1) + 1;
    const child1 = parent1.slice(0, point).concat(parent2.slice(point));
    const child2 = parent2.slice(0, point).concat(parent1.slice(point));
    return [child1, child2];
}

/** Bit‑flip mutation */
export function mutate(chromosome: Chromosome, config: GAConfig, rng: PRNG): Chromosome {
    const mutated = chromosome.slice();
    for (let i = 0; i < mutated.length; i++) {
        if (rng.next() < config.mutationRate) {
            mutated[i] = !mutated[i];
        }
    }
    return mutated;
}

/** Core GA loop – returns the best individual after all generations */
export function runGA(config: GAConfig, fitnessFn: FitnessFunction): Individual {
    const rng = new PRNG(config.seed);
    let population = initialisePopulation(config, rng);
    evaluatePopulation(population, fitnessFn);

    let bestOverall: Individual = { chromosome: [], fitness: -Infinity };

    for (let gen = 0; gen < config.generations; gen++) {
        const newPopulation: Individual[] = [];

        while (newPopulation.length < config.populationSize) {
            // Selection
            const parent1 = selectParent(population, config, rng);
            const parent2 = selectParent(population, config, rng);

            // Crossover
            const [offspring1, offspring2] = crossover(parent1, parent2, config, rng);

            // Mutation
            const child1 = mutate(offspring1, config, rng);
            const child2 = mutate(offspring2, config, rng);

            // Push children (may exceed size by 1; truncate later)
            newPopulation.push({ chromosome: child1, fitness: 0 });
            if (newPopulation.length < config.populationSize) {
                newPopulation.push({ chromosome: child2, fitness: 0 });
            }
        }

        // Evaluate new generation
        evaluatePopulation(newPopulation, fitnessFn);
        population = newPopulation;

        // Track best
        for (const ind of population) {
            if (ind.fitness > bestOverall.fitness) {
                bestOverall = { chromosome: ind.chromosome.slice(), fitness: ind.fitness };
            }
        }
    }

    // Final evaluation in case generations == 0
    if (config.generations === 0) {
        evaluatePopulation(population, fitnessFn);
        for (const ind of population) {
            if (ind.fitness > bestOverall.fitness) {
                bestOverall = { chromosome: ind.chromosome.slice(), fitness: ind.fitness };
            }
        }
    }

    return bestOverall;
}

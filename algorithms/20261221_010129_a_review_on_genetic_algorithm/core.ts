export type Chromosome = Uint8Array; // binary representation

export interface Individual {
    chromosome: Chromosome;
    fitness: number;
}

export interface GAConfig {
    populationSize: number;
    chromosomeLength: number;
    crossoverRate: number; // [0,1]
    mutationRate: number;  // per bit [0,1]
    maxGenerations: number;
    tournamentSize: number;
    seed: number; // deterministic seed
    fitnessFn: (chrom: Chromosome) => number;
}

class PRNG {
    private state: number;
    constructor(seed: number) {
        this.state = seed >>> 0;
        if (this.state === 0) this.state = 0xdeadbeef;
    }
    // returns float in [0,1)
    next(): number {
        // xorshift32
        let x = this.state;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        this.state = x >>> 0;
        return (this.state >>> 0) / 0x100000000;
    }
    // returns integer in [0, max)
    nextInt(max: number): number {
        return Math.floor(this.next() * max);
    }
}

export class GeneticAlgorithm {
    private config: GAConfig;
    private rng: PRNG;
    private population: Individual[] = [];

    constructor(config: GAConfig) {
        this.config = config;
        this.rng = new PRNG(config.seed);
        this.initializePopulation();
    }

    private randomChromosome(): Chromosome {
        const arr = new Uint8Array(this.config.chromosomeLength);
        for (let i = 0; i < arr.length; i++) {
            arr[i] = this.rng.next() < 0.5 ? 0 : 1;
        }
        return arr;
    }

    private initializePopulation(): void {
        this.population = [];
        for (let i = 0; i < this.config.populationSize; i++) {
            const chrom = this.randomChromosome();
            const fit = this.config.fitnessFn(chrom);
            this.population.push({ chromosome: chrom, fitness: fit });
        }
    }

    private evaluatePopulation(): void {
        for (const ind of this.population) {
            ind.fitness = this.config.fitnessFn(ind.chromosome);
        }
    }

    private tournamentSelect(): Individual {
        const candidates: Individual[] = [];
        for (let i = 0; i < this.config.tournamentSize; i++) {
            const idx = this.rng.nextInt(this.population.length);
            candidates.push(this.population[idx]);
        }
        candidates.sort((a, b) => b.fitness - a.fitness);
        return candidates[0];
    }

    private crossover(parentA: Chromosome, parentB: Chromosome): [Chromosome, Chromosome] {
        if (this.rng.next() >= this.config.crossoverRate) {
            // no crossover, clone parents
            return [new Uint8Array(parentA), new Uint8Array(parentB)];
        }
        const point = this.rng.nextInt(this.config.chromosomeLength);
        const child1 = new Uint8Array(this.config.chromosomeLength);
        const child2 = new Uint8Array(this.config.chromosomeLength);
        for (let i = 0; i < this.config.chromosomeLength; i++) {
            if (i < point) {
                child1[i] = parentA[i];
                child2[i] = parentB[i];
            } else {
                child1[i] = parentB[i];
                child2[i] = parentA[i];
            }
        }
        return [child1, child2];
    }

    private mutate(chrom: Chromosome): void {
        for (let i = 0; i < chrom.length; i++) {
            if (this.rng.next() < this.config.mutationRate) {
                chrom[i] = chrom[i] ^ 1; // flip bit
            }
        }
    }

    private createNextGeneration(): void {
        const newPop: Individual[] = [];
        while (newPop.length < this.population.length) {
            const parent1 = this.tournamentSelect().chromosome;
            const parent2 = this.tournamentSelect().chromosome;
            const [offspring1, offspring2] = this.crossover(parent1, parent2);
            this.mutate(offspring1);
            this.mutate(offspring2);
            newPop.push({ chromosome: offspring1, fitness: 0 });
            if (newPop.length < this.population.length) {
                newPop.push({ chromosome: offspring2, fitness: 0 });
            }
        }
        this.population = newPop;
        this.evaluatePopulation();
    }

    public run(): Individual {
        this.evaluatePopulation();
        let best = this.population[0];
        for (let gen = 0; gen < this.config.maxGenerations; gen++) {
            this.createNextGeneration();
            const currentBest = this.population.reduce((a, b) => (b.fitness > a.fitness ? b : a));
            if (currentBest.fitness > best.fitness) best = currentBest;
        }
        return best;
    }

    // Expose for testing
    public getPopulation(): ReadonlyArray<Individual> {
        return this.population;
    }
}

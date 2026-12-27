export type Genome = number[]; // binary genome (0 or 1)

export interface GAConfig {
    populationSize: number;
    genomeLength: number;
    fitnessFn: (genome: Genome) => number;
    crossoverRate: number; // [0,1]
    mutationRate: number;  // per gene probability [0,1]
    maxGenerations: number;
    tournamentSize?: number; // default 3
    randomSeed?: number; // deterministic seed
}

class Random {
    private seed: number;
    constructor(seed: number) {
        this.seed = seed >>> 0;
    }
    /** Returns float in [0,1) */
    next(): number {
        // LCG parameters from Numerical Recipes
        this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
        return this.seed / 0x100000000;
    }
    /** Returns integer in [0, max) */
    nextInt(max: number): number {
        return Math.floor(this.next() * max);
    }
}

/**
 * Classic Genetic Algorithm with tournament selection,
 * single‑point crossover and per‑gene bit‑flip mutation.
 */
export class GeneticAlgorithm {
    private readonly cfg: GAConfig;
    private readonly rand: Random;
    private population: Genome[] = [];
    private fitnesses: number[] = [];

    constructor(cfg: GAConfig) {
        if (cfg.populationSize <= 0) throw new Error("populationSize must be > 0");
        if (cfg.genomeLength <= 0) throw new Error("genomeLength must be > 0");
        if (cfg.crossoverRate < 0 || cfg.crossoverRate > 1) throw new Error("crossoverRate out of range");
        if (cfg.mutationRate < 0 || cfg.mutationRate > 1) throw new Error("mutationRate out of range");
        this.cfg = {
            tournamentSize: 3,
            randomSeed: 12345,
            ...cfg,
        };
        this.rand = new Random(this.cfg.randomSeed!);
        this.initialize();
    }

    /** Initialise random population */
    private initialize(): void {
        const { populationSize, genomeLength } = this.cfg;
        this.population = new Array(populationSize);
        for (let i = 0; i < populationSize; i++) {
            const genome: Genome = new Array(genomeLength);
            for (let j = 0; j < genomeLength; j++) {
                genome[j] = this.rand.next() < 0.5 ? 0 : 1;
            }
            this.population[i] = genome;
        }
        this.evaluate();
    }

    /** Compute fitness for all individuals */
    private evaluate(): void {
        this.fitnesses = this.population.map(this.cfg.fitnessFn);
    }

    /** Tournament selection (with replacement) */
    private selectParent(): Genome {
        const tSize = this.cfg.tournamentSize!;
        let bestIdx = this.rand.nextInt(this.population.length);
        let bestFit = this.fitnesses[bestIdx];
        for (let i = 1; i < tSize; i++) {
            const idx = this.rand.nextInt(this.population.length);
            const fit = this.fitnesses[idx];
            if (fit > bestFit) {
                bestFit = fit;
                bestIdx = idx;
            }
        }
        // Return a copy to avoid accidental mutation of the pool
        return this.population[bestIdx].slice();
    }

    /** Single‑point crossover */
    private crossover(p1: Genome, p2: Genome): [Genome, Genome] {
        const len = p1.length;
        if (len !== p2.length) throw new Error("Genome length mismatch");
        if (this.rand.next() >= this.cfg.crossoverRate) {
            // No crossover; return clones
            return [p1.slice(), p2.slice()];
        }
        const point = this.rand.nextInt(len - 1) + 1; // 1 .. len-1
        const child1 = p1.slice(0, point).concat(p2.slice(point));
        const child2 = p2.slice(0, point).concat(p1.slice(point));
        return [child1, child2];
    }

    /** Per‑gene bit‑flip mutation */
    private mutate(genome: Genome): Genome {
        const mutated = genome.slice();
        for (let i = 0; i < mutated.length; i++) {
            if (this.rand.next() < this.cfg.mutationRate) {
                mutated[i] = mutated[i] ^ 1; // flip 0↔1
            }
        }
        return mutated;
    }

    /** Run the GA for the configured number of generations */
    run(): Genome {
        for (let gen = 0; gen < this.cfg.maxGenerations; gen++) {
            const newPop: Genome[] = [];
            while (newPop.length < this.population.length) {
                const parent1 = this.selectParent();
                const parent2 = this.selectParent();
                let [offspring1, offspring2] = this.crossover(parent1, parent2);
                offspring1 = this.mutate(offspring1);
                offspring2 = this.mutate(offspring2);
                newPop.push(offspring1);
                if (newPop.length < this.population.length) newPop.push(offspring2);
            }
            this.population = newPop;
            this.evaluate();
        }
        return this.getBest().genome;
    }

    /** Retrieve the best individual seen in the current population */
    getBest(): { genome: Genome; fitness: number } {
        let bestIdx = 0;
        let bestFit = this.fitnesses[0];
        for (let i = 1; i < this.fitnesses.length; i++) {
            if (this.fitnesses[i] > bestFit) {
                bestFit = this.fitnesses[i];
                bestIdx = i;
            }
        }
        return { genome: this.population[bestIdx].slice(), fitness: bestFit };
    }
}

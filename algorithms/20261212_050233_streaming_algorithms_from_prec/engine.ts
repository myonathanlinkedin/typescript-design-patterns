import { Item, PrecisionSamplingSketch, PrecisionSamplingSketchOptions } from "./types";

/** Simple linear congruential generator for deterministic pseudo‑random numbers */
class LCG {
  private state: number;
  constructor(seed: number) {
    // Parameters from Numerical Recipes
    this.state = seed >>> 0;
  }
  /** Return a pseudo‑random number in [0,1) */
  next(): number {
    // 32‑bit LCG
    this.state = (1664525 * this.state + 1013904223) >>> 0;
    return this.state / 4294967296;
  }
}

export class PrecisionSamplingSketchImpl implements PrecisionSamplingSketch {
  private readonly levels: number;
  private readonly probabilities: number[];
  private readonly counters: Map<Item, number>[];
  private readonly rng: LCG;
  private readonly itemsSeen: Set<Item>;

  constructor(options: PrecisionSamplingSketchOptions) {
    if (options.levels <= 0) {
      throw new Error("levels must be positive");
    }
    this.levels = options.levels;
    this.probabilities = Array.from({ length: this.levels }, (_, i) => 1 / Math.pow(2, i));
    this.counters = Array.from({ length: this.levels }, () => new Map<Item, number>());
    this.rng = new LCG(options.seed ?? 0);
    this.itemsSeen = new Set<Item>();
  }

  add(item: Item): void {
    this.itemsSeen.add(item);
    for (let i = 0; i < this.levels; i++) {
      if (this.rng.next() < this.probabilities[i]) {
        const counter = this.counters[i];
        counter.set(item, (counter.get(item) ?? 0) + 1);
      }
    }
  }

  estimate(item: Item): number {
    let estimate = 0;
    for (let i = 0; i < this.levels; i++) {
      const counter = this.counters[i];
      const count = counter.get(item) ?? 0;
      estimate += count / this.probabilities[i];
    }
    return estimate;
  }

  getHeavyHitters(threshold: number): Item[] {
    const heavy: Item[] = [];
    for (const item of this.itemsSeen) {
      if (this.estimate(item) >= threshold) {
        heavy.push(item);
      }
    }
    return heavy;
  }
}

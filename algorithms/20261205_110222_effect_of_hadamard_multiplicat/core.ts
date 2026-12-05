export class BloomFilter {
    private readonly bits: Uint8Array;
    private readonly m: number; // number of bits
    private readonly k: number; // number of hash functions
    private readonly seeds: number[];

    constructor(m: number, k: number, seeds?: number[]) {
        if (m <= 0) throw new Error("Bit array size must be positive");
        if (k <= 0) throw new Error("Number of hash functions must be positive");
        this.m = m;
        this.k = k;
        // each bit stored as a byte (0 or 1) for simplicity
        this.bits = new Uint8Array(m);
        // deterministic seeds for hash functions
        this.seeds = seeds ?? this.generateSeeds(k);
        if (this.seeds.length !== k) {
            throw new Error("Seed count must equal number of hash functions");
        }
    }

    /** Simple 32‑bit FNV‑1a hash, mixed with a seed */
    private hash(item: string, seed: number): number {
        let hash = 2166136261 ^ seed;
        for (let i = 0; i < item.length; i++) {
            hash ^= item.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
        // Ensure non‑negative 32‑bit integer
        return (hash >>> 0);
    }

    /** Set the bits for an element */
    add(item: string): void {
        for (let i = 0; i < this.k; i++) {
            const idx = this.hash(item, this.seeds[i]) % this.m;
            this.bits[idx] = 1;
        }
    }

    /** Test membership (may yield false positives, never false negatives) */
    contains(item: string): boolean {
        for (let i = 0; i < this.k; i++) {
            const idx = this.hash(item, this.seeds[i]) % this.m;
            if (this.bits[idx] === 0) return false;
        }
        return true;
    }

    /** Return a copy of the underlying bit array (read‑only) */
    getBitArray(): Uint8Array {
        return this.bits.slice();
    }

    /** Hadamard (element‑wise) multiplication – logical AND of bits */
    static hadamard(a: BloomFilter, b: BloomFilter): BloomFilter {
        if (a.m !== b.m) throw new Error("Mismatched filter sizes");
        if (a.k !== b.k) throw new Error("Mismatched hash counts");
        const result = new BloomFilter(a.m, a.k, a.seeds.slice());
        for (let i = 0; i < a.m; i++) {
            result.bits[i] = a.bits[i] & b.bits[i];
        }
        return result;
    }

    /** Estimate false‑positive probability given n inserted items */
    static theoreticalFpp(m: number, k: number, n: number): number {
        const load = 1 - Math.exp(-k * n / m);
        return Math.pow(load, k);
    }

    /** Helper to generate k distinct seeds */
    private generateSeeds(k: number): number[] {
        const seeds: number[] = [];
        let cur = 0x12345678;
        while (seeds.length < k) {
            cur = (cur * 0x5bd1e995) >>> 0;
            seeds.push(cur);
        }
        return seeds;
    }
}

/** Double Bloom Filter – two independent Bloom filters combined */
export class DoubleBloomFilter {
    private readonly filterA: BloomFilter;
    private readonly filterB: BloomFilter;

    constructor(m: number, k: number, seedsA?: number[], seedsB?: number[]) {
        this.filterA = new BloomFilter(m, k, seedsA);
        this.filterB = new BloomFilter(m, k, seedsB);
    }

    add(item: string): void {
        this.filterA.add(item);
        this.filterB.add(item);
    }

    /** Membership requires presence in *both* component filters */
    contains(item: string): boolean {
        return this.filterA.contains(item) && this.filterB.contains(item);
    }

    /** Hadamard product applied independently to each component */
    static hadamard(a: DoubleBloomFilter, b: DoubleBloomFilter): DoubleBloomFilter {
        const m = a.filterA.getBitArray().length;
        const k = a.filterA['k']; // access private via bracket (allowed in same module)
        const result = new DoubleBloomFilter(m, k);
        // Replace internal filters with the Hadamard results
        (result as any).filterA = BloomFilter.hadamard(a.filterA, b.filterA);
        (result as any).filterB = BloomFilter.hadamard(a.filterB, b.filterB);
        return result;
    }

    /** Expose component filters for testing */
    getComponents(): [BloomFilter, BloomFilter] {
        return [this.filterA, this.filterB];
    }
}

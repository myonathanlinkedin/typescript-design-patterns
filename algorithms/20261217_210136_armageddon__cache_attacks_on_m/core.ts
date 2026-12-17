export type Address = number;

interface CacheLine {
    tag: number;
    lastUsed: number; // monotonic counter for LRU
}

export class Cache {
    readonly size: number;          // total number of lines
    readonly lineSize: number;      // bytes per line (unused in simulation)
    readonly associativity: number; // lines per set
    private readonly sets: CacheLine[][];
    private accessCounter: number = 0;

    constructor(size: number, lineSize: number, associativity: number) {
        if (size <= 0) throw new Error('Cache size must be positive');
        if (lineSize <= 0) throw new Error('Line size must be positive');
        if (associativity <= 0) throw new Error('Associativity must be positive');
        if (size % associativity !== 0) throw new Error('Size must be multiple of associativity');

        this.size = size;
        this.lineSize = lineSize;
        this.associativity = associativity;
        const setCount = size / associativity;
        this.sets = Array.from({ length: setCount }, () => [] as CacheLine[]);
    }

    /** Access an address. Returns true on hit, false on miss. */
    access(addr: Address): boolean {
        this.accessCounter++;
        const setIdx = this.setIndex(addr);
        const tag = this.tag(addr);
        const set = this.sets[setIdx];

        // Search for tag
        for (const line of set) {
            if (line.tag === tag) {
                line.lastUsed = this.accessCounter;
                return true; // hit
            }
        }

        // Miss: bring line into cache (LRU replacement if needed)
        if (set.length >= this.associativity) {
            // Evict LRU line
            let lruIdx = 0;
            let lruAge = set[0].lastUsed;
            for (let i = 1; i < set.length; i++) {
                if (set[i].lastUsed < lruAge) {
                    lruAge = set[i].lastUsed;
                    lruIdx = i;
                }
            }
            set.splice(lruIdx, 1);
        }
        set.push({ tag, lastUsed: this.accessCounter });
        return false; // miss
    }

    /** Reset cache contents (useful between attacks). */
    flush(): void {
        for (const set of this.sets) set.length = 0;
        this.accessCounter = 0;
    }

    /** Compute set index from address. */
    private setIndex(addr: Address): number {
        const lineNumber = Math.floor(addr / this.lineSize);
        return lineNumber % (this.size / this.associativity);
    }

    /** Compute tag from address. */
    private tag(addr: Address): number {
        const lineNumber = Math.floor(addr / this.lineSize);
        return Math.floor(lineNumber / (this.size / this.associativity));
    }
}

/** Simulates a Prime+Probe attack on the above cache model. */
export class PrimeProbeSimulator {
    private readonly cache: Cache;
    private readonly secretAddr: Address;
    private readonly primeSet: Address[];

    /**
     * @param cache The cache to attack.
     * @param secretAddr The address the victim accesses (the secret).
     * @param primeSet A set of attacker-controlled addresses used for priming/probing.
     */
    constructor(cache: Cache, secretAddr: Address, primeSet: Address[]) {
        this.cache = cache;
        this.secretAddr = secretAddr;
        this.primeSet = primeSet.slice(); // defensive copy
    }

    /** Perform the prime phase: load all attacker addresses into cache. */
    prime(): void {
        for (const a of this.primeSet) this.cache.access(a);
    }

    /** Simulate victim activity: accesses the secret address exactly once. */
    victimAccess(): void {
        this.cache.access(this.secretAddr);
    }

    /**
     * Perform the probe phase: re-access attacker addresses and record hits.
     * @returns Array of booleans where true = hit, false = miss.
     */
    probe(): boolean[] {
        const results: boolean[] = [];
        for (const a of this.primeSet) results.push(this.cache.access(a));
        return results;
    }

    /**
     * Run a full Prime+Probe attack and return true if the secret caused any eviction.
     * The detection criterion is: at least one miss during probe.
     */
    runAttack(): boolean {
        this.cache.flush();
        this.prime();
        this.victimAccess();
        const probeResults = this.probe();
        return probeResults.includes(false);
    }
}

export class Xor8Filter {
    private readonly blockLength: number;
    private readonly fingerprints: Uint8Array;
    private readonly seed: bigint;

    private constructor(blockLength: number, fingerprints: Uint8Array, seed: bigint) {
        this.blockLength = blockLength;
        this.fingerprints = fingerprints;
        this.seed = seed;
    }

    /** Build a static Xor8 filter from an array of strings. */
    static build(keys: string[]): Xor8Filter {
        if (keys.length === 0) {
            return new Xor8Filter(0, new Uint8Array(0), 0n);
        }

        const seed = 0x9e3779b97f4a7c15n; // arbitrary non‑zero seed
        const hashes = keys.map(k => Xor8Filter.fnv1a64(k, seed));

        // ---- allocate blocks -------------------------------------------------
        const size = Xor8Filter.nextPowerOfTwo(Math.ceil(keys.length * 1.23));
        const blockLength = size / 3;
        const capacity = blockLength * 3;
        const mask = blockLength - 1;

        const t2count = new Uint8Array(capacity);
        const t2hash = new Uint32Array(capacity); // store low 32 bits of hash xor

        // ---- first pass: count & xor -----------------------------------------
        for (const h of hashes) {
            const h0 = Number(h & BigInt(mask));
            const h1 = Number((h >> 21n) & BigInt(mask)) + blockLength;
            const h2 = Number((h >> 42n) & BigInt(mask)) + 2 * blockLength;
            t2count[h0]++; t2hash[h0] ^= Number(h & 0xFFFFFFFFn);
            t2count[h1]++; t2hash[h1] ^= Number(h & 0xFFFFFFFFn);
            t2count[h2]++; t2hash[h2] ^= Number(h & 0xFFFFFFFFn);
        }

        // ---- peel order ------------------------------------------------------
        const order: {keyIdx: number; pos: number}[] = new Array(keys.length);
        const stack: number[] = [];
        for (let i = 0; i < capacity; i++) {
            if (t2count[i] === 1) stack.push(i);
        }

        const removed = new Uint8Array(keys.length); // 0 = present, 1 = removed

        let orderPos = 0;
        while (stack.length) {
            const i = stack.pop() as number;
            if (t2count[i] === 0) continue; // already processed

            // find the unique key that contributed to this cell
            let keyIdx = -1;
            for (let k = 0; k < hashes.length; k++) {
                if (removed[k]) continue;
                const h = hashes[k];
                const h0 = Number(h & BigInt(mask));
                const h1 = Number((h >> 21n) & BigInt(mask)) + blockLength;
                const h2 = Number((h >> 42n) & BigInt(mask)) + 2 * blockLength;
                if (h0 === i || h1 === i || h2 === i) {
                    // because count==1, this must be the key
                    keyIdx = k;
                    break;
                }
            }
            if (keyIdx === -1) throw new Error('Peeling failed – inconsistent state');

            order[orderPos++] = {keyIdx, pos: i};
            removed[keyIdx] = 1;

            // remove key from the three cells
            const h = hashes[keyIdx];
            const h0 = Number(h & BigInt(mask));
            const h1 = Number((h >> 21n) & BigInt(mask)) + blockLength;
            const h2 = Number((h >> 42n) & BigInt(mask)) + 2 * blockLength;
            for (const idx of [h0, h1, h2]) {
                t2count[idx]--;
                t2hash[idx] ^= Number(h & 0xFFFFFFFFn);
                if (t2count[idx] === 1) stack.push(idx);
            }
        }

        if (orderPos !== keys.length) {
            // In practice this should be extremely rare; re‑hash with new seed would be needed.
            throw new Error('Failed to construct Xor8 filter – rehash required');
        }

        // ---- assign fingerprints ---------------------------------------------
        const fingerprints = new Uint8Array(capacity);
        for (let idx = keys.length - 1; idx >= 0; idx--) {
            const {keyIdx, pos} = order[idx];
            const h = hashes[keyIdx];
            const fp = Number((h >> 56n) & 0xFFn); // 8‑bit fingerprint

            const h0 = Number(h & BigInt(mask));
            const h1 = Number((h >> 21n) & BigInt(mask)) + blockLength;
            const h2 = Number((h >> 42n) & BigInt(mask)) + 2 * blockLength;

            // xor of the other two fingerprints
            const other = (pos === h0 ? fingerprints[h1] ^ fingerprints[h2] :
                          pos === h1 ? fingerprints[h0] ^ fingerprints[h2] :
                                       fingerprints[h0] ^ fingerprints[h1]);

            fingerprints[pos] = fp ^ other;
        }

        return new Xor8Filter(blockLength, fingerprints, seed);
    }

    /** Test membership of a key. */
    contains(key: string): boolean {
        if (this.blockLength === 0) return false;
        const h = Xor8Filter.fnv1a64(key, this.seed);
        const mask = this.blockLength - 1;
        const h0 = Number(h & BigInt(mask));
        const h1 = Number((h >> 21n) & BigInt(mask)) + this.blockLength;
        const h2 = Number((h >> 42n) & BigInt(mask)) + 2 * this.blockLength;
        const fp = Number((h >> 56n) & 0xFFn);
        const calc = this.fingerprints[h0] ^ this.fingerprints[h1] ^ this.fingerprints[h2];
        return calc === fp;
    }

    // ---- helpers ------------------------------------------------------------
    private static fnv1a64(str: string, seed: bigint): bigint {
        let hash = 0xcbf29ce484222325n ^ seed;
        for (let i = 0; i < str.length; i++) {
            hash ^= BigInt(str.charCodeAt(i));
            hash = (hash * 0x100000001b3n) & 0xFFFFFFFFFFFFFFFFn;
        }
        return hash;
    }

    private static nextPowerOfTwo(v: number): number {
        if (v <= 1) return 1;
        let p = 1;
        while (p < v) p <<= 1;
        return p;
    }
}

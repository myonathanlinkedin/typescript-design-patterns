import { HashEntry, HashFunction } from "./types";

export class MicaHashMap<K extends string | number, V> {
    private table: Array<HashEntry<K, V> | undefined>;
    private _size: number = 0;
    private readonly loadFactor: number = 0.7;
    private readonly hashFn: HashFunction<K>;

    constructor(initialCapacity: number = 16, hashFn?: HashFunction<K>) {
        const capacity = this.nextPowerOfTwo(initialCapacity);
        this.table = new Array<HashEntry<K, V> | undefined>(capacity);
        this.hashFn = hashFn ?? (this.defaultHash as HashFunction<K>);
    }

    /** Current number of live entries */
    get size(): number {
        return this._size;
    }

    /** Current capacity of the internal table */
    get capacity(): number {
        return this.table.length;
    }

    /** Insert or update a key/value pair */
    set(key: K, value: V): void {
        if ((this._size + 1) / this.capacity > this.loadFactor) {
            this.resize(this.capacity * 2);
        }
        const idx = this.findSlot(key, true);
        const entry = this.table[idx];
        if (!entry || entry.deleted) {
            this.table[idx] = { key, value, deleted: false };
            this._size++;
        } else {
            // Update existing live entry
            entry.value = value;
        }
    }

    /** Retrieve the value for a key, or undefined if absent */
    get(key: K): V | undefined {
        const idx = this.findSlot(key, false);
        const entry = this.table[idx];
        if (entry && !entry.deleted) {
            return entry.value;
        }
        return undefined;
    }

    /** Delete a key from the map. Returns true if the key existed */
    delete(key: K): boolean {
        const idx = this.findSlot(key, false);
        const entry = this.table[idx];
        if (entry && !entry.deleted) {
            entry.deleted = true;
            this._size--;
            return true;
        }
        return false;
    }

    /** Returns true if the key exists in the map */
    has(key: K): boolean {
        const idx = this.findSlot(key, false);
        const entry = this.table[idx];
        return !!entry && !entry.deleted;
    }

    /** Clear all entries */
    clear(): void {
        this.table = new Array<HashEntry<K, V> | undefined>(this.capacity);
        this._size = 0;
    }

    /** Internal: locate slot index for a key.
     *  If `forInsert` is true, returns the first suitable slot for insertion
     *  (preferring a previously deleted slot). Otherwise returns the slot where the key resides
     *  or the first empty slot where it would be inserted.
     */
    private findSlot(key: K, forInsert: boolean): number {
        const capacity = this.capacity;
        const hash = this.normalizeHash(this.hashFn(key));
        let firstDeleted: number | null = null;

        for (let i = 0; i < capacity; i++) {
            const idx = (hash + i) % capacity;
            const entry = this.table[idx];

            if (!entry) {
                // Empty slot
                return forInsert ? (firstDeleted !== null ? firstDeleted : idx) : idx;
            }

            if (entry.deleted) {
                if (firstDeleted === null) {
                    firstDeleted = idx;
                }
                // Continue probing – a live entry with the same key might be further.
                continue;
            }

            if (this.keysEqual(entry.key, key)) {
                // Found the key
                return idx;
            }
        }

        // Table is full (should never happen because we resize before reaching this state)
        return forInsert && firstDeleted !== null ? firstDeleted : -1;
    }

    /** Resize the internal table to a new capacity (must be power of two) */
    private resize(newCapacity: number): void {
        const oldTable = this.table;
        this.table = new Array<HashEntry<K, V> | undefined>(newCapacity);
        this._size = 0;

        for (const entry of oldTable) {
            if (entry && !entry.deleted) {
                this.set(entry.key, entry.value);
            }
        }
    }

    /** Default hash function supporting string and number keys */
    private defaultHash(key: string | number): number {
        if (typeof key === "number") {
            // Simple integer hash – ensure 32‑bit unsigned
            let h = key | 0;
            h = ((h >>> 16) ^ h) * 0x45d9f3b;
            h = ((h >>> 16) ^ h) * 0x45d9f3b;
            h = (h >>> 16) ^ h;
            return h >>> 0;
        } else {
            // FNV‑1a 32‑bit hash for strings
            let hash = 0x811c9dc5;
            for (let i = 0; i < key.length; i++) {
                hash ^= key.charCodeAt(i);
                hash = (hash * 0x01000193) >>> 0;
            }
            return hash;
        }
    }

    /** Convert raw hash to a non‑negative integer within table bounds */
    private normalizeHash(hash: number): number {
        // Table size is always power of two → mask lower bits
        return hash & (this.capacity - 1);
    }

    /** Equality check for keys (handles both string and number) */
    private keysEqual(a: K, b: K): boolean {
        return a === b;
    }

    /** Compute the next power of two >= n (n > 0) */
    private nextPowerOfTwo(n: number): number {
        let v = n - 1;
        v |= v >>> 1;
        v |= v >>> 2;
        v |= v >>> 4;
        v |= v >>> 8;
        v |= v >>> 16;
        return v + 1;
    }
}

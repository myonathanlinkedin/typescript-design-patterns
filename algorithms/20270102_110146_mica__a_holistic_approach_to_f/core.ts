export type Hashable = string | number;

interface Entry<K extends Hashable, V> {
    key: K;
    value: V;
    next: number; // index of next entry in bucket chain, -1 if none
}

/**
 * MicaKVStore - a fast in‑memory key‑value store inspired by the MICA design.
 * It uses a pre‑allocated entry pool to minimise allocations and a separate
 * bucket array for O(1) average operations. The implementation is single‑threaded
 * but deterministic and fully typed.
 */
export class MicaKVStore<K extends Hashable, V> {
    // Load factor threshold before rehash
    private static readonly LOAD_FACTOR = 0.75;
    // Initial capacities
    private static readonly INITIAL_BUCKETS = 64;
    private static readonly INITIAL_POOL = 256;

    private buckets: Int32Array; // stores head index of each bucket chain
    private entries: Entry<K, V>[];
    private freeList: number; // head index of free entries, -1 if none
    private _size: number; // number of live key‑value pairs

    constructor() {
        this.buckets = new Int32Array(MicaKVStore.INITIAL_BUCKETS).fill(-1);
        this.entries = new Array(MicaKVStore.INITIAL_POOL);
        this.freeList = -1;
        this._size = 0;
        this.initializePool(MicaKVStore.INITIAL_POOL);
    }

    /** Number of stored key‑value pairs */
    get size(): number {
        return this._size;
    }

    /** Insert or update a key with a value */
    set(key: K, value: V): void {
        const bucketIdx = this.bucketIndex(key);
        let entryIdx = this.buckets[bucketIdx];
        while (entryIdx !== -1) {
            const entry = this.entries[entryIdx];
            if (this.keysEqual(entry.key, key)) {
                entry.value = value; // update
                return;
            }
            entryIdx = entry.next;
        }
        // not found – allocate new entry
        const newIdx = this.allocateEntry(key, value);
        // prepend to bucket chain
        this.entries[newIdx].next = this.buckets[bucketIdx];
        this.buckets[bucketIdx] = newIdx;
        this._size++;

        if (this._size > this.buckets.length * MicaKVStore.LOAD_FACTOR) {
            this.rehash(this.buckets.length * 2);
        }
    }

    /** Retrieve the value for a key, or undefined if absent */
    get(key: K): V | undefined {
        const bucketIdx = this.bucketIndex(key);
        let entryIdx = this.buckets[bucketIdx];
        while (entryIdx !== -1) {
            const entry = this.entries[entryIdx];
            if (this.keysEqual(entry.key, key)) {
                return entry.value;
            }
            entryIdx = entry.next;
        }
        return undefined;
    }

    /** Test existence of a key */
    has(key: K): boolean {
        return this.get(key) !== undefined;
    }

    /** Delete a key, returning true if it existed */
    delete(key: K): boolean {
        const bucketIdx = this.bucketIndex(key);
        let prevIdx = -1;
        let entryIdx = this.buckets[bucketIdx];
        while (entryIdx !== -1) {
            const entry = this.entries[entryIdx];
            if (this.keysEqual(entry.key, key)) {
                // unlink
                if (prevIdx === -1) {
                    this.buckets[bucketIdx] = entry.next;
                } else {
                    this.entries[prevIdx].next = entry.next;
                }
                this.freeEntry(entryIdx);
                this._size--;
                return true;
            }
            prevIdx = entryIdx;
            entryIdx = entry.next;
        }
        return false;
    }

    /** Remove all entries */
    clear(): void {
        this.buckets.fill(-1);
        this.initializePool(this.entries.length);
        this._size = 0;
    }

    /** Internal: compute bucket index from key */
    private bucketIndex(key: K): number {
        const hash = this.hashKey(key);
        // mask with power‑of‑two bucket length for speed
        return hash & (this.buckets.length - 1);
    }

    /** Internal: allocate a fresh entry from the pool */
    private allocateEntry(key: K, value: V): number {
        if (this.freeList === -1) {
            // pool exhausted – grow
            this.growPool(this.entries.length * 2);
        }
        const idx = this.freeList;
        const entry = this.entries[idx];
        this.freeList = entry.next; // next free
        entry.key = key;
        entry.value = value;
        entry.next = -1;
        return idx;
    }

    /** Internal: return entry to free list */
    private freeEntry(idx: number): void {
        const entry = this.entries[idx];
        entry.next = this.freeList;
        // key/value are left as‑is; they will be overwritten on reuse
        this.freeList = idx;
    }

    /** Internal: initialise or reset the entry pool */
    private initializePool(capacity: number): void {
        this.entries = new Array(capacity);
        for (let i = 0; i < capacity; i++) {
            this.entries[i] = { key: undefined as any, value: undefined as any, next: i + 1 };
        }
        this.entries[capacity - 1].next = -1;
        this.freeList = 0;
    }

    /** Internal: expand the entry pool */
    private growPool(newCapacity: number): void {
        const oldCap = this.entries.length;
        this.entries.length = newCapacity;
        for (let i = oldCap; i < newCapacity; i++) {
            this.entries[i] = { key: undefined as any, value: undefined as any, next: i + 1 };
        }
        this.entries[newCapacity - 1].next = this.freeList;
        this.freeList = oldCap;
    }

    /** Internal: rehash into a larger bucket array */
    private rehash(newBucketCount: number): void {
        const oldBuckets = this.buckets;
        this.buckets = new Int32Array(newBucketCount).fill(-1);
        // re‑insert all live entries
        for (let i = 0; i < this.entries.length; i++) {
            const entry = this.entries[i];
            // skip free entries (identified by next pointing into free list)
            // A free entry's key is undefined (our generic constraint allows any)
            if (entry.key === undefined) continue;
            const bucketIdx = this.bucketIndex(entry.key);
            entry.next = this.buckets[bucketIdx];
            this.buckets[bucketIdx] = i;
        }
    }

    /** Internal: simple FNV‑1a 32‑bit hash for strings and numbers */
    private hashKey(key: K): number {
        if (typeof key === 'number') {
            // Mix the bits of the number (IEEE‑754 double) into 32‑bit integer
            const buffer = new ArrayBuffer(8);
            new DataView(buffer).setFloat64(0, key);
            const hi = new DataView(buffer).getUint32(0);
            const lo = new DataView(buffer).getUint32(4);
            return this.fnv1a32(hi ^ lo);
        }
        // string case
        let hash = 0x811c9dc5;
        for (let i = 0; i < key.length; i++) {
            hash ^= key.charCodeAt(i);
            hash = (hash * 0x01000193) >>> 0;
        }
        return hash;
    }

    private fnv1a32(val: number): number {
        let hash = 0x811c9dc5 ^ val;
        hash = (hash * 0x01000193) >>> 0;
        return hash;
    }

    /** Internal: equality test for supported key types */
    private keysEqual(a: K, b: K): boolean {
        return a === b;
    }
}

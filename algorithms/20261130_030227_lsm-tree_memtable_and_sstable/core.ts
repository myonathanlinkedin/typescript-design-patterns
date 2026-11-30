export type Key = string;
export type Value = string | null; // null represents a tombstone (deletion)

export interface Entry {
    key: Key;
    value: Value;
}

/**
 * In‑memory mutable table. Provides O(1) writes and O(log n) reads via binary search on flush.
 */
export class MemTable {
    private map: Map<Key, Value>;

    constructor() {
        this.map = new Map();
    }

    /** Insert or update a key. */
    set(key: Key, value: Value): void {
        this.map.set(key, value);
    }

    /** Retrieve a value if present, otherwise undefined. */
    get(key: Key): Value | undefined {
        return this.map.get(key);
    }

    /** Number of distinct keys stored. */
    size(): number {
        return this.map.size;
    }

    /** Produce a sorted immutable snapshot and clear the memtable. */
    flush(): SSTable {
        const entries: Entry[] = Array.from(this.map.entries())
            .map(([k, v]) => ({ key: k, value: v }))
            .sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
        this.map.clear();
        return new SSTable(entries);
    }
}

/**
 * Immutable on‑disk sorted string table (simulated in memory).
 * Provides O(log n) point lookups via binary search.
 */
export class SSTable {
    readonly entries: ReadonlyArray<Entry>;

    constructor(entries: Entry[]) {
        // Assume caller provides already sorted, deduplicated entries.
        this.entries = entries;
    }

    /** Binary search for a key. Returns undefined if not found. */
    get(key: Key): Value | undefined {
        let lo = 0;
        let hi = this.entries.length - 1;
        while (lo <= hi) {
            const mid = (lo + hi) >>> 1;
            const midKey = this.entries[mid].key;
            if (midKey === key) return this.entries[mid].value;
            if (midKey < key) lo = mid + 1;
            else hi = mid - 1;
        }
        return undefined;
    }
}

/**
 * Minimal LSM‑Tree engine supporting writes, reads, automatic flushes,
 * and explicit compaction. All operations are pure and deterministic.
 */
export class LSMTree {
    private memTable: MemTable;
    private sstables: SSTable[];
    private readonly memTableFlushThreshold: number;
    private readonly maxSSTablesBeforeCompaction: number;

    constructor(
        memTableFlushThreshold: number = 4,
        maxSSTablesBeforeCompaction: number = 4
    ) {
        this.memTable = new MemTable();
        this.sstables = [];
        this.memTableFlushThreshold = memTableFlushThreshold;
        this.maxSSTablesBeforeCompaction = maxSSTablesBeforeCompaction;
    }

    /** Insert or update a key. */
    put(key: Key, value: Value): void {
        this.memTable.set(key, value);
        if (this.memTable.size() >= this.memTableFlushThreshold) {
            this.flushMemTable();
        }
    }

    /** Delete a key (writes a tombstone). */
    del(key: Key): void {
        this.put(key, null);
    }

    /** Retrieve the most recent value for a key, respecting tombstones. */
    get(key: Key): Value | undefined {
        const memVal = this.memTable.get(key);
        if (memVal !== undefined) return memVal; // includes null tombstone

        for (let i = this.sstables.length - 1; i >= 0; i--) {
            const v = this.sstables[i].get(key);
            if (v !== undefined) return v; // may be null
        }
        return undefined;
    }

    /** Force a memtable flush (used internally and by tests). */
    flushMemTable(): void {
        if (this.memTable.size() === 0) return;
        const newSSTable = this.memTable.flush();
        this.sstables.push(newSSTable);
        if (this.sstables.length > this.maxSSTablesBeforeCompaction) {
            this.compactAll();
        }
    }

    /** Merge all existing SSTables into a single one, discarding obsolete entries. */
    compactAll(): void {
        if (this.sstables.length <= 1) return;
        // Merge from newest to oldest, keeping the first occurrence of each key.
        const merged: Entry[] = [];
        const seen = new Set<Key>();

        // Process tables in reverse order (newest first)
        for (let i = this.sstables.length - 1; i >= 0; i--) {
            const table = this.sstables[i];
            for (const entry of table.entries) {
                if (!seen.has(entry.key)) {
                    seen.add(entry.key);
                    merged.push(entry);
                }
            }
        }

        // Result must be sorted ascending by key
        merged.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
        this.sstables = [new SSTable(merged)];
    }

    /** Expose internal state for testing purposes only. */
    _debugState(): { memSize: number; sstableCount: number; sstableSizes: number[] } {
        return {
            memSize: this.memTable.size(),
            sstableCount: this.sstables.length,
            sstableSizes: this.sstables.map(t => t.entries.length),
        };
    }
}

/**
 * Fast Multiprocessor Memory Allocation and Garbage Collection
 * Pure TypeScript implementation suitable for deterministic unit testing.
 */

type RefHolder = { refs: number[] };

interface Allocated<T> {
    readonly id: number;
    get(): T;
    retain(): void;
    release(): void;
}

/** Internal representation of a memory block */
class MemoryBlock<T> {
    public refCount: number = 1; // starts with one reference from the allocator
    public marked: boolean = false;
    constructor(public readonly id: number, public value: T) {}
}

/** Central manager that owns all blocks and a global free list */
export class MemoryManager<T> {
    private static globalId: number = 1;
    private blocks: Map<number, MemoryBlock<T>> = new Map();
    private freeList: number[] = [];

    /** Allocate a new block (or reuse from free list) */
    allocate(value: T): MemoryBlock<T> {
        let id: number;
        if (this.freeList.length > 0) {
            id = this.freeList.pop()!;
            const blk = new MemoryBlock<T>(id, value);
            this.blocks.set(id, blk);
            return blk;
        }
        id = MemoryManager.globalId++;
        const blk = new MemoryBlock<T>(id, value);
        this.blocks.set(id, blk);
        return blk;
    }

    /** Retrieve a block by id */
    getBlock(id: number): MemoryBlock<T> | undefined {
        return this.blocks.get(id);
    }

    /** Increment reference count */
    retain(id: number): void {
        const blk = this.blocks.get(id);
        if (!blk) throw new Error(`retain: invalid id ${id}`);
        blk.refCount++;
    }

    /** Decrement reference count; if zero, move to free list */
    release(id: number): void {
        const blk = this.blocks.get(id);
        if (!blk) throw new Error(`release: invalid id ${id}`);
        blk.refCount--;
        if (blk.refCount < 0) throw new Error(`release: negative refCount for id ${id}`);
        if (blk.refCount === 0) {
            this.freeList.push(id);
        }
    }

    /** Mark phase for GC */
    private mark(id: number, visited: Set<number>): void {
        if (visited.has(id)) return;
        const blk = this.blocks.get(id);
        if (!blk) return;
        visited.add(id);
        blk.marked = true;
        const val = blk.value as any;
        if (val && typeof val === 'object' && Array.isArray(val.refs)) {
            for (const childId of (val as RefHolder).refs) {
                this.mark(childId, visited);
            }
        }
    }

    /** Sweep phase: collect unmarked blocks */
    sweep(): void {
        for (const [id, blk] of this.blocks.entries()) {
            if (!blk.marked) {
                // unreachable: ensure refCount is zero before freeing
                if (blk.refCount !== 0) {
                    // Force zero to avoid leaks in deterministic tests
                    blk.refCount = 0;
                }
                this.freeList.push(id);
                this.blocks.delete(id);
            } else {
                blk.marked = false; // reset for next GC cycle
            }
        }
    }

    /** Public GC entry point */
    collect(roots: Set<number>): void {
        const visited = new Set<number>();
        for (const rootId of roots) {
            this.mark(rootId, visited);
        }
        this.sweep();
    }

    /** For testing: expose current allocated ids */
    allocatedIds(): number[] {
        return Array.from(this.blocks.keys());
    }
}

/** Per‑processor allocator that delegates to the shared MemoryManager */
export class ProcessorAllocator<T> {
    constructor(private readonly manager: MemoryManager<T>) {}

    allocate(value: T): Allocated<T> {
        const blk = this.manager.allocate(value);
        const self = this;
        return {
            id: blk.id,
            get(): T {
                const b = self.manager.getBlock(blk.id);
                if (!b) throw new Error(`get: block ${blk.id} reclaimed`);
                return b.value;
            },
            retain(): void {
                self.manager.retain(blk.id);
            },
            release(): void {
                self.manager.release(blk.id);
            },
        };
    }
}

/** Simple deterministic garbage collector */
export class GarbageCollector<T> {
    constructor(private readonly manager: MemoryManager<T>) {}

    /** Run collection given a set of root ids */
    collect(roots: Set<number>): void {
        this.manager.collect(roots);
    }
}

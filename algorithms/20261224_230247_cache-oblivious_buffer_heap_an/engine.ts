import { Graph, Edge, NodeId, Comparator, HeapItem } from "./types";

/**
 * Cache-Oblivious Buffer Heap (simplified version).
 * This implementation uses a two-level buffering strategy:
 * - A small in-memory buffer (`buffer`) that accumulates insertions.
 * - When the buffer reaches capacity, its contents are merged into the main binary heap (`heap`).
 *
 * The design mimics the cache-oblivious property by ensuring that bulk operations
 * (merge of the buffer) are performed in a cache-friendly sequential manner.
 *
 * Time Complexity:
 *   insert:   O(1) amortized (buffered) + O(log n) when flushing.
 *   extractMin: O(log n) (standard binary heap pop).
 * Space Complexity: O(n) for stored items.
 */
export class BufferHeap {
    private readonly comparator: Comparator<HeapItem>;
    private readonly bufferCapacity: number;
    private buffer: HeapItem[] = [];
    private heap: HeapItem[] = []; // binary min-heap stored in array (0-indexed)

    constructor(comparator: Comparator<HeapItem>, bufferCapacity: number = 32) {
        if (bufferCapacity <= 0) {
            throw new Error("bufferCapacity must be positive");
        }
        this.comparator = comparator;
        this.bufferCapacity = bufferCapacity;
    }

    /** Insert an item into the heap (buffered). */
    public push(item: HeapItem): void {
        this.buffer.push(item);
        if (this.buffer.length >= this.bufferCapacity) {
            this.flushBuffer();
        }
    }

    /** Return the smallest item without removing it. */
    public peek(): HeapItem | undefined {
        this.ensureBufferFlushed();
        if (this.heap.length === 0) return undefined;
        return this.heap[0];
    }

    /** Remove and return the smallest item. */
    public pop(): HeapItem | undefined {
        this.ensureBufferFlushed();
        if (this.heap.length === 0) return undefined;
        const min = this.heap[0];
        const last = this.heap.pop()!;
        if (this.heap.length > 0) {
            this.heap[0] = last;
            this.siftDown(0);
        }
        return min;
    }

    /** Number of elements currently stored (including buffered). */
    public size(): number {
        return this.heap.length + this.buffer.length;
    }

    /** Flush buffered items into the main heap in a batch. */
    private flushBuffer(): void {
        if (this.buffer.length === 0) return;
        // Sort buffer according to comparator to enable linear merge.
        this.buffer.sort(this.comparator);
        // Merge sorted buffer into heap using repeated insert (still O(k log n) but with good locality).
        for (const item of this.buffer) {
            this.heapPush(item);
        }
        this.buffer = [];
    }

    /** Ensure that any pending buffered items are merged before heap operations. */
    private ensureBufferFlushed(): void {
        if (this.buffer.length > 0) {
            this.flushBuffer();
        }
    }

    /** Insert directly into the binary heap (no buffering). */
    private heapPush(item: HeapItem): void {
        this.heap.push(item);
        this.siftUp(this.heap.length - 1);
    }

    /** Sift-up operation for binary heap. */
    private siftUp(idx: number): void {
        while (idx > 0) {
            const parent = (idx - 1) >> 1;
            if (this.comparator(this.heap[idx], this.heap[parent]) < 0) {
                [this.heap[idx], this.heap[parent]] = [this.heap[parent], this.heap[idx]];
                idx = parent;
            } else {
                break;
            }
        }
    }

    /** Sift-down operation for binary heap. */
    private siftDown(idx: number): void {
        const n = this.heap.length;
        while (true) {
            const left = idx * 2 + 1;
            const right = left + 1;
            let smallest = idx;

            if (left < n && this.comparator(this.heap[left], this.heap[smallest]) < 0) {
                smallest = left;
            }
            if (right < n && this.comparator(this.heap[right], this.heap[smallest]) < 0) {
                smallest = right;
            }
            if (smallest !== idx) {
                [this.heap[idx], this.heap[smallest]] = [this.heap[smallest], this.heap[idx]];
                idx = smallest;
            } else {
                break;
            }
        }
    }
}

/**
 * Dijkstra's algorithm using BufferHeap as the priority queue.
 * Returns a map from each node to its shortest distance from the source.
 *
 * Preconditions:
 *   - All edge weights are non-negative.
 *   - The graph may be disconnected; unreachable nodes will have distance Infinity.
 *
 * Complexity:
 *   - Time: O((E + V) log V) amortized, where the log factor stems from heap operations.
 *   - Space: O(V) for distance map and heap storage.
 */
export function dijkstra(graph: Graph, source: NodeId): Map<NodeId, number> {
    const dist = new Map<NodeId, number>();
    const visited = new Set<NodeId>();

    // Initialize distances to Infinity, except source.
    for (const node of graph.adjacency.keys()) {
        dist.set(node, Infinity);
    }
    dist.set(source, 0);

    const heap = new BufferHeap(
        (a: HeapItem, b: HeapItem) => a.dist - b.dist,
        64 // buffer size tuned for typical cache lines
    );

    heap.push({ node: source, dist: 0 });

    while (heap.size() > 0) {
        const { node: u, dist: du } = heap.pop()!;
        if (visited.has(u)) continue;
        visited.add(u);

        const edges = graph.adjacency.get(u) ?? [];
        for (const { to: v, weight } of edges) {
            if (weight < 0) {
                throw new Error("Dijkstra does not support negative edge weights");
            }
            const alt = du + weight;
            if (alt < (dist.get(v) ?? Infinity)) {
                dist.set(v, alt);
                heap.push({ node: v, dist: alt });
            }
        }
    }

    return dist;
}

/**
 * Utility function to create a Graph from an edge list.
 * Edge list entries are tuples: [from, to, weight].
 */
export function buildGraph(edgeList: Array<[NodeId, NodeId, number]>): Graph {
    const adjacency = new Map<NodeId, Edge[]>();
    for (const [from, to, weight] of edgeList) {
        if (!adjacency.has(from)) adjacency.set(from, []);
        adjacency.get(from)!.push({ to, weight });
        // Ensure all nodes appear in the map (including isolated ones)
        if (!adjacency.has(to)) adjacency.set(to, []);
    }
    return { adjacency };
}

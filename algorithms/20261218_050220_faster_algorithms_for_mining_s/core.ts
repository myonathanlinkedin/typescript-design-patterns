export type NodeId = number;

interface Edge {
    to: NodeId;
    weight: number;
}

/**
 * A binary min-heap implementation for generic items.
 * The heap property is defined by a comparator returning a negative number
 * when a < b, zero when equal, and positive when a > b.
 */
class MinHeap<T> {
    private data: T[] = [];
    constructor(private compare: (a: T, b: T) => number) {}

    size(): number {
        return this.data.length;
    }

    isEmpty(): boolean {
        return this.data.length === 0;
    }

    push(item: T): void {
        this.data.push(item);
        this.bubbleUp(this.data.length - 1);
    }

    pop(): T | undefined {
        if (this.data.length === 0) return undefined;
        const top = this.data[0];
        const end = this.data.pop()!;
        if (this.data.length > 0) {
            this.data[0] = end;
            this.sinkDown(0);
        }
        return top;
    }

    private bubbleUp(idx: number): void {
        const element = this.data[idx];
        while (idx > 0) {
            const parentIdx = Math.floor((idx - 1) / 2);
            const parent = this.data[parentIdx];
            if (this.compare(element, parent) >= 0) break;
            this.data[parentIdx] = element;
            this.data[idx] = parent;
            idx = parentIdx;
        }
    }

    private sinkDown(idx: number): void {
        const length = this.data.length;
        const element = this.data[idx];
        while (true) {
            let leftIdx = 2 * idx + 1;
            let rightIdx = 2 * idx + 2;
            let swapIdx: number | null = null;

            if (leftIdx < length) {
                const left = this.data[leftIdx];
                if (this.compare(left, element) < 0) {
                    swapIdx = leftIdx;
                }
            }
            if (rightIdx < length) {
                const right = this.data[rightIdx];
                if (
                    (swapIdx === null && this.compare(right, element) < 0) ||
                    (swapIdx !== null && this.compare(right, this.data[swapIdx]) < 0)
                ) {
                    swapIdx = rightIdx;
                }
            }
            if (swapIdx === null) break;
            this.data[idx] = this.data[swapIdx];
            this.data[swapIdx] = element;
            idx = swapIdx;
        }
    }
}

/**
 * DynamicGraph supports incremental edge insertions and deletions
 * on a weighted directed graph and provides exact shortest‑path queries.
 * All operations are deterministic and run in worst‑case polynomial time.
 */
export class DynamicGraph {
    private adjacency: Map<NodeId, Edge[]> = new Map();

    /** Ensure a node exists in the adjacency map. */
    private ensureNode(node: NodeId): void {
        if (!this.adjacency.has(node)) {
            this.adjacency.set(node, []);
        }
    }

    /** Add a node (idempotent). */
    addNode(node: NodeId): void {
        this.ensureNode(node);
    }

    /**
     * Add a directed edge u → v with a positive weight.
     * If the edge already exists, its weight is updated.
     */
    addEdge(u: NodeId, v: NodeId, weight: number = 1): void {
        if (weight <= 0) throw new Error("Edge weight must be positive");
        this.ensureNode(u);
        this.ensureNode(v);
        const edges = this.adjacency.get(u)!;
        const existing = edges.find(e => e.to === v);
        if (existing) {
            existing.weight = weight;
        } else {
            edges.push({ to: v, weight });
        }
    }

    /** Remove a directed edge u → v if it exists. */
    removeEdge(u: NodeId, v: NodeId): void {
        const edges = this.adjacency.get(u);
        if (!edges) return;
        const idx = edges.findIndex(e => e.to === v);
        if (idx !== -1) edges.splice(idx, 1);
    }

    /**
     * Compute the shortest‑path distance from src to dst using Dijkstra.
     * Returns null if dst is unreachable from src.
     */
    shortestPath(src: NodeId, dst: NodeId): number | null {
        if (src === dst) return 0;
        if (!this.adjacency.has(src) || !this.adjacency.has(dst)) return null;

        const dist = new Map<NodeId, number>();
        const visited = new Set<NodeId>();
        const heap = new MinHeap<[number, NodeId]>((a, b) => a[0] - b[0]);

        dist.set(src, 0);
        heap.push([0, src]);

        while (!heap.isEmpty()) {
            const [curDist, u] = heap.pop()!;
            if (visited.has(u)) continue;
            visited.add(u);
            if (u === dst) return curDist;

            const edges = this.adjacency.get(u) ?? [];
            for (const { to: v, weight } of edges) {
                if (visited.has(v)) continue;
                const newDist = curDist + weight;
                const oldDist = dist.get(v);
                if (oldDist === undefined || newDist < oldDist) {
                    dist.set(v, newDist);
                    heap.push([newDist, v]);
                }
            }
        }
        return null;
    }

    /**
     * Compute distances from each source in `sources` to all reachable nodes.
     * Returns a map keyed by "src-dst" strings to distance numbers.
     */
    batchShortestPaths(sources: NodeId[]): Map<string, number> {
        const result = new Map<string, number>();
        for (const src of sources) {
            if (!this.adjacency.has(src)) continue;
            const dist = this.singleSourceDijkstra(src);
            for (const [dst, d] of dist.entries()) {
                if (src !== dst) {
                    result.set(`${src}-${dst}`, d);
                }
            }
        }
        return result;
    }

    /** Internal helper: Dijkstra returning full distance map from src. */
    private singleSourceDijkstra(src: NodeId): Map<NodeId, number> {
        const dist = new Map<NodeId, number>();
        const visited = new Set<NodeId>();
        const heap = new MinHeap<[number, NodeId]>((a, b) => a[0] - b[0]);

        dist.set(src, 0);
        heap.push([0, src]);

        while (!heap.isEmpty()) {
            const [curDist, u] = heap.pop()!;
            if (visited.has(u)) continue;
            visited.add(u);

            const edges = this.adjacency.get(u) ?? [];
            for (const { to: v, weight } of edges) {
                if (visited.has(v)) continue;
                const newDist = curDist + weight;
                const oldDist = dist.get(v);
                if (oldDist === undefined || newDist < oldDist) {
                    dist.set(v, newDist);
                    heap.push([newDist, v]);
                }
            }
        }
        return dist;
    }
}

export type Edge = { to: number; weight: number };

class MinHeap<T> {
    private heap: { key: number; value: T }[] = [];

    private swap(i: number, j: number): void {
        const tmp = this.heap[i];
        this.heap[i] = this.heap[j];
        this.heap[j] = tmp;
    }

    private up(idx: number): void {
        while (idx > 0) {
            const parent = (idx - 1) >> 1;
            if (this.heap[parent].key <= this.heap[idx].key) break;
            this.swap(parent, idx);
            idx = parent;
        }
    }

    private down(idx: number): void {
        const n = this.heap.length;
        while (true) {
            let left = idx * 2 + 1;
            let right = left + 1;
            let smallest = idx;
            if (left < n && this.heap[left].key < this.heap[smallest].key) smallest = left;
            if (right < n && this.heap[right].key < this.heap[smallest].key) smallest = right;
            if (smallest === idx) break;
            this.swap(idx, smallest);
            idx = smallest;
        }
    }

    push(key: number, value: T): void {
        this.heap.push({ key, value });
        this.up(this.heap.length - 1);
    }

    pop(): { key: number; value: T } | undefined {
        if (this.heap.length === 0) return undefined;
        const top = this.heap[0];
        const last = this.heap.pop()!;
        if (this.heap.length > 0) {
            this.heap[0] = last;
            this.down(0);
        }
        return top;
    }

    isEmpty(): boolean {
        return this.heap.length === 0;
    }
}

/**
 * TimeEvolvingGraph supports directed weighted edges with dynamic insertions
 * and deletions while providing fast shortest‑path queries via per‑source caching.
 * Cache entries are invalidated automatically when the graph mutates.
 */
export class TimeEvolvingGraph {
    private adj: Map<number, Edge[]> = new Map();
    private version: number = 0; // increments on every mutation
    private distanceCache: Map<
        number,
        { version: number; distances: Map<number, number> }
    > = new Map();

    /** Ensure a vertex exists in the adjacency map. */
    private ensureVertex(v: number): void {
        if (!this.adj.has(v)) this.adj.set(v, []);
    }

    /** Add a directed edge u → v with non‑negative weight. */
    addEdge(u: number, v: number, weight: number): void {
        if (weight < 0) throw new Error("Negative weights are not supported");
        this.ensureVertex(u);
        this.ensureVertex(v);
        const edges = this.adj.get(u)!;
        // Replace existing edge if present
        const idx = edges.findIndex(e => e.to === v);
        if (idx >= 0) edges[idx].weight = weight;
        else edges.push({ to: v, weight });
        this.version++;
    }

    /** Remove a directed edge u → v if it exists. */
    removeEdge(u: number, v: number): void {
        const edges = this.adj.get(u);
        if (!edges) return;
        const idx = edges.findIndex(e => e.to === v);
        if (idx >= 0) {
            edges.splice(idx, 1);
            this.version++;
        }
    }

    /** Dijkstra's algorithm from a single source. */
    private dijkstra(source: number): Map<number, number> {
        const dist = new Map<number, number>();
        const heap = new MinHeap<number>();
        heap.push(0, source);
        dist.set(source, 0);

        while (!heap.isEmpty()) {
            const { key: d, value: u } = heap.pop()!;
            if (d !== dist.get(u)) continue; // stale entry
            const neighbors = this.adj.get(u) ?? [];
            for (const { to: v, weight } of neighbors) {
                const nd = d + weight;
                if (!dist.has(v) || nd < dist.get(v)!) {
                    dist.set(v, nd);
                    heap.push(nd, v);
                }
            }
        }
        return dist;
    }

    /**
     * Return the shortest‑path distance from source to target.
     * Returns Infinity if target is unreachable.
     */
    shortestPath(source: number, target: number): number {
        // Fast path: cached distances are valid
        const cache = this.distanceCache.get(source);
        if (cache && cache.version === this.version) {
            return cache.distances.get(target) ?? Infinity;
        }
        // Recompute and cache
        const distances = this.dijkstra(source);
        this.distanceCache.set(source, { version: this.version, distances });
        return distances.get(target) ?? Infinity;
    }
}

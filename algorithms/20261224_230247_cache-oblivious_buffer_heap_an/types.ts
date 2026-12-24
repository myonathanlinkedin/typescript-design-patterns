export type NodeId = number;

export interface Edge {
    readonly to: NodeId;
    readonly weight: number;
}

/**
 * Graph represented as adjacency list.
 * The keys are node identifiers, values are arrays of outgoing edges.
 */
export interface Graph {
    readonly adjacency: Map<NodeId, Edge[]>;
}

/**
 * Comparator function for generic heap items.
 * Returns a negative number if a < b, zero if equal, positive if a > b.
 */
export type Comparator<T> = (a: T, b: T) => number;

/**
 * Heap item used by the priority queue.
 * `node` is the graph vertex identifier, `dist` is the current distance estimate.
 */
export interface HeapItem {
    readonly node: NodeId;
    readonly dist: number;
}

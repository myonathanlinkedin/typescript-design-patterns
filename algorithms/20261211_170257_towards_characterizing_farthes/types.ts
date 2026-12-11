export type Point = number[]; // Euclidean coordinates

export interface Edge {
    /** Index of source point in the original points array */
    from: number;
    /** Index of destination point in the original points array */
    to: number;
    /** Squared Euclidean distance between the two points (avoids sqrt for comparison) */
    distanceSq: number;
}

/** Simple adjacency‑list representation of a directed farthest‑neighbor graph */
export interface Graph {
    /** Original point collection – order is significant (indices used in edges) */
    nodes: Point[];
    /** Directed edges from each node to its farthest neighbor(s) */
    edges: Edge[];
}

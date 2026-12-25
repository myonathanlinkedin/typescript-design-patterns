/**
 * Core module implementing undirected simple graphs and a T‑free checker.
 * The algorithm verifies whether a given graph contains a specified tree
 * (pattern) as a (not necessarily induced) subgraph.  If the pattern is not
 * present, the host graph is said to be *T‑free* for that tree.
 *
 * Time‑Complexity:
 *   Let n = |V(G)|, m = |E(G)|, k = |V(T)|.
 *   The algorithm runs in O(n * Δ^{k-1}) where Δ is the maximum degree of G.
 *   For typical small trees (k ≤ 5) this is effectively linear.
 *
 * Space‑Complexity:
 *   O(n + k) for adjacency structures and recursion stack.
 */

export type Vertex = number;

/**
 * Simple undirected graph with vertices identified by non‑negative integers.
 * No parallel edges or self‑loops are allowed.
 */
export class Graph {
    private adjacency: Map<Vertex, Set<Vertex>> = new Map();

    /** Add a vertex if it does not already exist. */
    addVertex(v: Vertex): void {
        if (!this.adjacency.has(v)) {
            this.adjacency.set(v, new Set());
        }
    }

    /** Add an undirected edge (u, v). */
    addEdge(u: Vertex, v: Vertex): void {
        if (u === v) throw new Error('Self‑loops are not allowed');
        this.addVertex(u);
        this.addVertex(v);
        this.adjacency.get(u)!.add(v);
        this.adjacency.get(v)!.add(u);
    }

    /** Return the set of neighbours of v (empty set if v absent). */
    neighbours(v: Vertex): Set<Vertex> {
        return this.adjacency.get(v) ?? new Set();
    }

    /** Return all vertices in the graph. */
    vertices(): Iterable<Vertex> {
        return this.adjacency.keys();
    }

    /** Return number of vertices. */
    vertexCount(): number {
        return this.adjacency.size;
    }

    /** Return number of edges (each counted once). */
    edgeCount(): number {
        let count = 0;
        for (const [v, neigh] of this.adjacency) {
            count += neigh.size;
        }
        return count / 2;
    }

    /** Clone the graph (deep copy of adjacency lists). */
    clone(): Graph {
        const g = new Graph();
        for (const v of this.adjacency.keys()) {
            g.addVertex(v);
        }
        for (const [u, neigh] of this.adjacency) {
            for (const v of neigh) {
                if (u < v) g.addEdge(u, v);
            }
        }
        return g;
    }
}

/**
 * Helper type representing a rooted tree used as pattern.
 * `children` maps a vertex to its child vertices in the rooted orientation.
 */
export interface RootedTree {
    root: Vertex;
    children: Map<Vertex, Vertex[]>; // adjacency directed away from root
    vertices: Set<Vertex>;
}

/**
 * Convert an undirected tree graph into a rooted representation.
 * Throws if the supplied graph is not a tree.
 */
export function rootTree(tree: Graph, root: Vertex): RootedTree {
    // Validate tree: connected and |E| = |V| - 1
    const n = tree.vertexCount();
    const m = tree.edgeCount();
    if (n === 0) throw new Error('Tree must have at least one vertex');
    if (m !== n - 1) throw new Error('Provided graph is not a tree (edge count mismatch)');

    // BFS to orient edges away from root
    const visited = new Set<Vertex>();
    const queue: Vertex[] = [root];
    const children = new Map<Vertex, Vertex[]>();
    visited.add(root);
    while (queue.length) {
        const u = queue.shift()!;
        for (const v of tree.neighbours(u)) {
            if (!visited.has(v)) {
                visited.add(v);
                queue.push(v);
                if (!children.has(u)) children.set(u, []);
                children.get(u)!.push(v);
            }
        }
    }
    if (visited.size !== n) throw new Error('Tree is not connected');

    return {
        root,
        children,
        vertices: new Set(tree.vertices()),
    };
}

/**
 * Determine whether `host` contains `patternTree` as a (not necessarily induced) subgraph.
 * The pattern must be a tree; it is supplied as a rooted representation.
 *
 * @returns true iff a subgraph isomorphic to the pattern exists.
 */
export function containsTreeSubgraph(host: Graph, patternTree: RootedTree): boolean {
    const patternVertices = Array.from(patternTree.vertices);
    const k = patternVertices.length;
    if (k === 0) return true; // empty pattern trivially matches

    // Pre‑compute degree constraints for early pruning
    const hostDegree = new Map<Vertex, number>();
    for (const v of host.vertices()) {
        hostDegree.set(v, host.neighbours(v).size);
    }
    const patternDegree = new Map<Vertex, number>();
    for (const v of patternTree.vertices) {
        const deg = (patternTree.children.get(v)?.length ?? 0) +
                    (patternTree.children.has(v) ? 0 : 0) + // children count
                    // parent contribution (except root)
                    (v === patternTree.root ? 0 : 1);
        patternDegree.set(v, deg);
    }

    // Candidate host vertices for each pattern vertex based on degree
    const candidates: Map<Vertex, Vertex[]> = new Map();
    for (const pv of patternVertices) {
        const reqDeg = patternDegree.get(pv)!;
        const list: Vertex[] = [];
        for (const hv of host.vertices()) {
            if ((hostDegree.get(hv) ?? 0) >= reqDeg) list.push(hv);
        }
        if (list.length === 0) return false; // impossible
        candidates.set(pv, list);
    }

    // Order pattern vertices for backtracking: root first, then by decreasing degree
    const order = patternVertices.slice().sort((a, b) => {
        if (a === patternTree.root) return -1;
        if (b === patternTree.root) return 1;
        return (patternDegree.get(b)! - patternDegree.get(a)!);
    });

    const mapping = new Map<Vertex, Vertex>(); // pattern -> host
    const usedHost = new Set<Vertex>();

    function backtrack(idx: number): boolean {
        if (idx === order.length) return true; // all matched
        const pv = order[idx];
        const possible = candidates.get(pv)!;
        for (const hv of possible) {
            if (usedHost.has(hv)) continue;
            // Verify adjacency consistency with already mapped neighbours
            let ok = true;
            // Parent check (if not root)
            if (pv !== patternTree.root) {
                // Find parent in rooted tree
                let parentFound = false;
                for (const [p, childs] of patternTree.children) {
                    if (childs.includes(pv)) {
                        const mappedParent = mapping.get(p);
                        if (mappedParent === undefined) {
                            ok = false; // parent not yet assigned -> cannot map now
                        } else if (!host.neighbours(hv).has(mappedParent)) {
                            ok = false;
                        }
                        parentFound = true;
                        break;
                    }
                }
                if (!parentFound) {
                    // Should not happen for a proper tree
                    ok = false;
                }
            }
            // Children already assigned must be adjacent as well
            const childList = patternTree.children.get(pv) ?? [];
            for (const child of childList) {
                const mappedChild = mapping.get(child);
                if (mappedChild !== undefined && !host.neighbours(hv).has(mappedChild)) {
                    ok = false;
                    break;
                }
            }
            if (!ok) continue;

            // Accept this mapping
            mapping.set(pv, hv);
            usedHost.add(hv);
            if (backtrack(idx + 1)) return true;
            // Backtrack
            mapping.delete(pv);
            usedHost.delete(hv);
        }
        return false;
    }

    return backtrack(0);
}

/**
 * Public API: test whether `host` is T‑free for the tree `pattern`.
 *
 * @param host   The host graph to be examined.
 * @param patternTreeUndirected The tree (as an undirected Graph) that must NOT appear.
 * @param root   Vertex of `patternTreeUndirected` to be used as root for orientation.
 * @returns true iff `host` does NOT contain `patternTreeUndirected` as a subgraph.
 */
export function isTFree(host: Graph, patternTreeUndirected: Graph, root: Vertex): boolean {
    const rooted = rootTree(patternTreeUndirected, root);
    return !containsTreeSubgraph(host, rooted);
}

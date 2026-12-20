export type NodeId = string;

export interface Statement {
    type: 'assign' | 'phi';
    // For assign: var = expr, for phi: var = phi(args)
    variable: string;
    expr?: string;               // used for assign
    args?: string[];             // used for phi
}

export interface CFGNode {
    id: NodeId;
    succ: NodeId[];
    pred: NodeId[];
    statements: Statement[];
}

export interface CFG {
    entry: NodeId;
    exit: NodeId;
    nodes: Map<NodeId, CFGNode>;
}

/* ---------- Dominator Computation ---------- */
export function computeDominators(cfg: CFG): Map<NodeId, Set<NodeId>> {
    const dom = new Map<NodeId, Set<NodeId>>();
    const allNodes = Array.from(cfg.nodes.keys());

    // initialise
    for (const n of allNodes) {
        if (n === cfg.entry) {
            dom.set(n, new Set([n]));
        } else {
            dom.set(n, new Set(allNodes));
        }
    }

    let changed = true;
    while (changed) {
        changed = false;
        for (const n of allNodes) {
            if (n === cfg.entry) continue;
            const preds = cfg.nodes.get(n)!.pred;
            // intersect dominators of predecessors
            let newSet = new Set<NodeId>(allNodes);
            for (const p of preds) {
                const pDom = dom.get(p)!;
                newSet = intersectSets(newSet, pDom);
            }
            newSet.add(n);
            const oldSet = dom.get(n)!;
            if (!setEquals(oldSet, newSet)) {
                dom.set(n, newSet);
                changed = true;
            }
        }
    }
    return dom;
}

/* ---------- Immediate Dominators ---------- */
export function computeImmediateDominators(dom: Map<NodeId, Set<NodeId>>): Map<NodeId, NodeId | null> {
    const idom = new Map<NodeId, NodeId | null>();
    for (const [n, dset] of dom.entries()) {
        if (dset.size <= 1) {
            idom.set(n, null);
            continue;
        }
        // immediate dominator = unique element of dset \ {n} that does not dominate any other element of dset \ {n}
        const candidates = new Set(dset);
        candidates.delete(n);
        let imm: NodeId | null = null;
        for (const c of candidates) {
            let isImmediate = true;
            for (const other of candidates) {
                if (other === c) continue;
                if (dom.get(other)!.has(c)) {
                    isImmediate = false;
                    break;
                }
            }
            if (isImmediate) {
                imm = c;
                break;
            }
        }
        idom.set(n, imm);
    }
    return idom;
}

/* ---------- Dominance Frontier ---------- */
export function computeDominanceFrontier(cfg: CFG, idom: Map<NodeId, NodeId | null>): Map<NodeId, Set<NodeId>> {
    const df = new Map<NodeId, Set<NodeId>>();
    for (const n of cfg.nodes.keys()) df.set(n, new Set());

    for (const n of cfg.nodes.values()) {
        if (n.pred.length < 2) continue;
        for (const p of n.pred) {
            let runner: NodeId | null = p;
            while (runner !== null && runner !== idom.get(n)) {
                df.get(runner)!.add(n.id);
                runner = idom.get(runner) ?? null;
            }
        }
    }
    return df;
}

/* ---------- Post-Dominator Computation ---------- */
export function computePostDominators(cfg: CFG): Map<NodeId, Set<NodeId>> {
    const pdom = new Map<NodeId, Set<NodeId>>();
    const allNodes = Array.from(cfg.nodes.keys());

    for (const n of allNodes) {
        if (n === cfg.exit) {
            pdom.set(n, new Set([n]));
        } else {
            pdom.set(n, new Set(allNodes));
        }
    }

    let changed = true;
    while (changed) {
        changed = false;
        for (const n of allNodes) {
            if (n === cfg.exit) continue;
            const succs = cfg.nodes.get(n)!.succ;
            // intersect post-dominators of successors
            let newSet = new Set<NodeId>(allNodes);
            for (const s of succs) {
                const sPdom = pdom.get(s)!;
                newSet = intersectSets(newSet, sPdom);
            }
            newSet.add(n);
            const oldSet = pdom.get(n)!;
            if (!setEquals(oldSet, newSet)) {
                pdom.set(n, newSet);
                changed = true;
            }
        }
    }
    return pdom;
}

/* ---------- Immediate Post-Dominators ---------- */
export function computeImmediatePostDominators(pdom: Map<NodeId, Set<NodeId>>): Map<NodeId, NodeId | null> {
    const ipdom = new Map<NodeId, NodeId | null>();
    for (const [n, dset] of pdom.entries()) {
        if (dset.size <= 1) {
            ipdom.set(n, null);
            continue;
        }
        const candidates = new Set(dset);
        candidates.delete(n);
        let imm: NodeId | null = null;
        for (const c of candidates) {
            let isImmediate = true;
            for (const other of candidates) {
                if (other === c) continue;
                if (pdom.get(other)!.has(c)) {
                    isImmediate = false;
                    break;
                }
            }
            if (isImmediate) {
                imm = c;
                break;
            }
        }
        ipdom.set(n, imm);
    }
    return ipdom;
}

/* ---------- Control Dependence Graph ---------- */
export type CDG = Map<NodeId, Set<NodeId>>; // key = node, value = set of nodes it controls

export function computeControlDependenceGraph(cfg: CFG, ipdom: Map<NodeId, NodeId | null>): CDG {
    const cdg: CDG = new Map();
    for (const n of cfg.nodes.keys()) cdg.set(n, new Set());

    for (const a of cfg.nodes.values()) {
        for (const bId of a.succ) {
            let runner: NodeId | null = bId;
            while (runner !== null && runner !== ipdom.get(bId)) {
                cdg.get(a.id)!.add(runner);
                runner = ipdom.get(runner) ?? null;
            }
        }
    }
    return cdg;
}

/* ---------- SSA Construction ---------- */
export interface SSAResult {
    cfg: CFG;                     // mutated with phi nodes and renamed vars
    varVersionMap: Map<string, number>; // final version per variable
}

/**
 * Build SSA form for a given CFG.
 * Assumes all variables are of string type and assignments are simple.
 */
export function buildSSA(cfg: CFG): SSAResult {
    // 1. Dominators & DF
    const dom = computeDominators(cfg);
    const idom = computeImmediateDominators(dom);
    const df = computeDominanceFrontier(cfg, idom);

    // 2. Collect variable definitions
    const varDefs = new Map<string, Set<NodeId>>();
    for (const node of cfg.nodes.values()) {
        for (const stmt of node.statements) {
            if (stmt.type === 'assign') {
                if (!varDefs.has(stmt.variable)) varDefs.set(stmt.variable, new Set());
                varDefs.get(stmt.variable)!.add(node.id);
            }
        }
    }

    // 3. Insert phi functions
    for (const [variable, defNodes] of varDefs.entries()) {
        const worklist = Array.from(defNodes);
        const hasAlready = new Set<NodeId>();
        while (worklist.length) {
            const n = worklist.pop()!;
            for (const y of df.get(n) ?? []) {
                const nodeY = cfg.nodes.get(y)!;
                const already = nodeY.statements.some(s => s.type === 'phi' && s.variable === variable);
                if (!already) {
                    nodeY.statements.unshift({ type: 'phi', variable, args: [] });
                    if (!hasAlready.has(y)) {
                        hasAlready.add(y);
                        worklist.push(y);
                    }
                }
            }
        }
    }

    // 4. Rename variables (stack based)
    const stacks = new Map<string, string[]>(); // variable -> stack of versioned names
    const counters = new Map<string, number>(); // variable -> next version

    function fresh(v: string): string {
        const idx = counters.get(v) ?? 0;
        counters.set(v, idx + 1);
        return `${v}_${idx}`;
    }

    function push(v: string, name: string) {
        if (!stacks.has(v)) stacks.set(v, []);
        stacks.get(v)!.push(name);
    }

    function pop(v: string) {
        stacks.get(v)!.pop();
    }

    function top(v: string): string {
        const s = stacks.get(v);
        if (!s || s.length === 0) return v; // undefined version -> original name
        return s[s.length - 1];
    }

    // Build dominator tree adjacency for traversal
    const domTree = new Map<NodeId, NodeId[]>();
    for (const n of cfg.nodes.keys()) domTree.set(n, []);
    for (const [n, i] of idom.entries()) {
        if (i !== null) domTree.get(i)!.push(n);
    }

    function rename(nodeId: NodeId) {
        const node = cfg.nodes.get(nodeId)!;

        // rename phi arguments (they will be filled later)
        for (const stmt of node.statements) {
            if (stmt.type === 'phi') {
                // placeholder args will be filled after traversal of predecessors
                // push a fresh name for the phi result
                const newName = fresh(stmt.variable);
                push(stmt.variable, newName);
                stmt.variable = newName; // store versioned name as variable field
            }
        }

        // rename regular statements
        for (const stmt of node.statements) {
            if (stmt.type === 'assign') {
                // rename RHS variables (if any) – simplistic: treat expr as single variable name
                if (stmt.expr) {
                    stmt.expr = top(stmt.expr);
                }
                const newName = fresh(stmt.variable);
                push(stmt.variable, newName);
                stmt.variable = newName;
            }
        }

        // recurse into children in dom tree
        for (const childId of domTree.get(nodeId)!) {
            rename(childId);
        }

        // after processing children, fix phi arguments of successors
        for (const succId of node.succ) {
            const succNode = cfg.nodes.get(succId)!;
            for (const phi of succNode.statements) {
                if (phi.type !== 'phi') continue;
                // the variable name stored in phi.variable is already versioned (e.g., x_0)
                // we need to push the version that reaches from this predecessor
                const originalVar = phi.variable.split('_')[0]; // base name
                const argName = top(originalVar);
                phi.args!.push(argName);
            }
        }

        // pop stack for this node's definitions
        for (const stmt of node.statements) {
            if (stmt.type === 'phi' || stmt.type === 'assign') {
                const base = stmt.variable.split('_')[0];
                pop(base);
            }
        }
    }

    rename(cfg.entry);

    // Build final version map
    const varVersionMap = new Map<string, number>();
    for (const [v, cnt] of counters.entries()) {
        varVersionMap.set(v, cnt);
    }

    return { cfg, varVersionMap };
}

/* ---------- Utility Functions ---------- */
function intersectSets(a: Set<NodeId>, b: Set<NodeId>): Set<NodeId> {
    const result = new Set<NodeId>();
    for (const x of a) if (b.has(x)) result.add(x);
    return result;
}
function setEquals(a: Set<any>, b: Set<any>): boolean {
    if (a.size !== b.size) return false;
    for (const x of a) if (!b.has(x)) return false;
    return true;
}

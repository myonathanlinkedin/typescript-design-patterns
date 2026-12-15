export type BlockId = string;

export interface BasicBlock {
    id: BlockId;
    stmts: string[];               // simple statements, e.g., "x = y + z"
    succ: BlockId[];               // successors
    pred: BlockId[];               // predecessors (filled by CFG builder)
}

export interface CFG {
    entry: BlockId;
    exit: BlockId;
    blocks: Map<BlockId, BasicBlock>;
}

/** Utility to create a CFG from raw block definitions */
export function buildCFG(entry: BlockId, exit: BlockId, raw: { [id: string]: { stmts: string[], succ: BlockId[] } }): CFG {
    const blocks = new Map<BlockId, BasicBlock>();
    for (const id of Object.keys(raw)) {
        blocks.set(id, { id, stmts: raw[id].stmts.slice(), succ: raw[id].succ.slice(), pred: [] });
    }
    // fill predecessor lists
    for (const block of blocks.values()) {
        for (const s of block.succ) {
            const succBlock = blocks.get(s);
            if (!succBlock) throw new Error(`Successor ${s} not defined`);
            succBlock.pred.push(block.id);
        }
    }
    return { entry, exit, blocks };
}

/** Compute dominators using the classic iterative algorithm */
export function computeDominators(cfg: CFG): Map<BlockId, Set<BlockId>> {
    const dom = new Map<BlockId, Set<BlockId>>();
    const all = new Set<BlockId>(cfg.blocks.keys());

    // initialization
    for (const b of cfg.blocks.keys()) {
        dom.set(b, b === cfg.entry ? new Set([cfg.entry]) : new Set(all));
    }

    let changed = true;
    while (changed) {
        changed = false;
        for (const b of cfg.blocks.keys()) {
            if (b === cfg.entry) continue;
            const preds = cfg.blocks.get(b)!.pred;
            // intersect dominators of predecessors
            let newSet = new Set<BlockId>(all);
            for (const p of preds) {
                const pDom = dom.get(p)!;
                newSet = intersectSets(newSet, pDom);
            }
            newSet.add(b);
            const cur = dom.get(b)!;
            if (!setEquals(cur, newSet)) {
                dom.set(b, newSet);
                changed = true;
            }
        }
    }
    return dom;
}

/** Compute immediate dominators from dominator sets */
export function computeImmediateDominators(dom: Map<BlockId, Set<BlockId>>): Map<BlockId, BlockId | null> {
    const idom = new Map<BlockId, BlockId | null>();
    for (const [b, dset] of dom.entries()) {
        if (dset.size <= 1) { // entry node
            idom.set(b, null);
            continue;
        }
        // immediate dominator = unique dominator of b that does not dominate any other dominator of b
        const candidates = new Set(dset);
        candidates.delete(b);
        for (const c of dset) {
            if (c === b) continue;
            for (const other of dset) {
                if (other === b || other === c) continue;
                if (dom.get(other)!.has(c)) {
                    candidates.delete(c);
                    break;
                }
            }
        }
        if (candidates.size !== 1) throw new Error(`Unable to determine unique immediate dominator for ${b}`);
        idom.set(b, candidates.values().next().value);
    }
    return idom;
}

/** Compute dominance frontier for each block */
export function computeDominanceFrontier(cfg: CFG, idom: Map<BlockId, BlockId | null>): Map<BlockId, Set<BlockId>> {
    const df = new Map<BlockId, Set<BlockId>>();
    for (const b of cfg.blocks.keys()) df.set(b, new Set());

    // build children list of dominator tree
    const children = new Map<BlockId, BlockId[]>();
    for (const b of cfg.blocks.keys()) children.set(b, []);
    for (const [b, i] of idom.entries()) {
        if (i !== null) children.get(i)!.push(b);
    }

    // helper to walk up the tree
    const walkUp = (x: BlockId, y: BlockId) => {
        let runner = x;
        while (runner !== null && runner !== y) {
            df.get(runner)!.add(y);
            runner = idom.get(runner)!;
        }
    };

    for (const b of cfg.blocks.values()) {
        if (b.pred.length >= 2) {
            for (const p of b.pred) {
                walkUp(p, b.id);
            }
        }
    }
    return df;
}

/** Insert phi-functions and rename variables to produce SSA form */
export function computeSSA(cfg: CFG): CFG {
    // 1. collect definition sites per variable
    const defSites = new Map<string, Set<BlockId>>();
    const varRegex = /^\s*([a-zA-Z_]\w*)\s*=/;
    for (const block of cfg.blocks.values()) {
        for (const stmt of block.stmts) {
            const m = stmt.match(varRegex);
            if (m) {
                const v = m[1];
                if (!defSites.has(v)) defSites.set(v, new Set());
                defSites.get(v)!.add(block.id);
            }
        }
    }

    // 2. compute dominators, idom, DF
    const dom = computeDominators(cfg);
    const idom = computeImmediateDominators(dom);
    const df = computeDominanceFrontier(cfg, idom);

    // 3. place phi-functions
    const phiInserted = new Map<BlockId, Set<string>>();
    for (const [v, blocks] of defSites.entries()) {
        const worklist = Array.from(blocks);
        const hasPhi = new Set<BlockId>();
        while (worklist.length) {
            const n = worklist.pop()!;
            for (const y of df.get(n)!) {
                if (!hasPhi.has(y)) {
                    // insert phi at start of block y
                    const blk = cfg.blocks.get(y)!;
                    blk.stmts.unshift(`${v} = phi(${Array.from(cfg.blocks.get(y)!.pred).map(_ => v).join(', ')})`);
                    hasPhi.add(y);
                    if (!defSites.get(v)!.has(y)) worklist.push(y);
                }
            }
        }
        phiInserted.set(n, hasPhi);
    }

    // 4. rename variables
    const counters = new Map<string, number>();
    const stacks = new Map<string, string[]>();
    const renameBlock = (b: BlockId, visited: Set<BlockId>) => {
        if (visited.has(b)) return;
        visited.add(b);
        const block = cfg.blocks.get(b)!;
        const newStmts: string[] = [];

        for (let stmt of block.stmts) {
            // replace RHS variables
            stmt = stmt.replace(/\b([a-zA-Z_]\w*)\b/g, (match, name) => {
                if (stacks.has(name) && stacks.get(name)!.length > 0) {
                    return stacks.get(name)![stacks.get(name)!.length - 1];
                }
                return match;
            });

            // handle LHS (definition)
            const lhsMatch = stmt.match(varRegex);
            if (lhsMatch) {
                const v = lhsMatch[1];
                const cnt = (counters.get(v) ?? 0) + 1;
                counters.set(v, cnt);
                const newName = `${v}_${cnt}`;
                if (!stacks.has(v)) stacks.set(v, []);
                stacks.get(v)!.push(newName);
                stmt = stmt.replace(new RegExp(`\\b${v}\\b`), newName);
            }
            newStmts.push(stmt);
        }
        block.stmts = newStmts;

        // recurse over dominance tree children
        for (const child of cfg.blocks.keys()) {
            if (idom.get(child) === b) renameBlock(child, visited);
        }

        // pop definitions after leaving block
        for (const stmt of block.stmts) {
            const lhs = stmt.match(varRegex);
            if (lhs) {
                const v = lhs[1].split('_')[0];
                stacks.get(v)!.pop();
            }
        }
    };
    renameBlock(cfg.entry, new Set());

    return cfg;
}

/** Compute Control Dependence Graph (CDG) as adjacency map */
export function computeCDG(cfg: CFG): Map<BlockId, Set<BlockId>> {
    const dom = computeDominators(cfg);
    const idom = computeImmediateDominators(dom);
    const df = computeDominanceFrontier(cfg, idom);
    const cdg = new Map<BlockId, Set<BlockId>>();
    for (const b of cfg.blocks.keys()) cdg.set(b, new Set());

    for (const [a, block] of cfg.blocks.entries()) {
        for (const s of block.succ) {
            for (const y of df.get(s)!) {
                cdg.get(a)!.add(y);
            }
        }
    }
    return cdg;
}

/** Helper set functions */
function intersectSets(a: Set<string>, b: Set<string>): Set<string> {
    const res = new Set<string>();
    for (const x of a) if (b.has(x)) res.add(x);
    return res;
}
function setEquals(a: Set<string>, b: Set<string>): boolean {
    if (a.size !== b.size) return false;
    for (const x of a) if (!b.has(x)) return false;
    return true;
}

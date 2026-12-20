import {
    CFG,
    CFGNode,
    buildSSA,
    computeControlDependenceGraph,
    computeImmediatePostDominators,
    computePostDominators,
    SSAResult,
    CDG
} from "./core.ts";

/* ---------- Simple Assertion Helper ---------- */
function assert(condition: boolean, message: string) {
    if (!condition) throw new Error("Assertion failed: " + message);
}

/* ---------- Helper to create CFG ---------- */
function makeNode(id: string, succ: string[] = [], statements: any[] = []): CFGNode {
    return { id, succ, pred: [], statements };
}

/* ---------- Test 1: If‑Else CFG ---------- */
function testIfElse() {
    // Nodes: entry -> cond -> then / else -> merge -> exit
    const nEntry = makeNode('entry', ['cond']);
    const nCond = makeNode('cond', ['then', 'else']);
    const nThen = makeNode('then', ['merge'], [{ type: 'assign', variable: 'x', expr: 'a' }]);
    const nElse = makeNode('else', ['merge'], [{ type: 'assign', variable: 'x', expr: 'b' }]);
    const nMerge = makeNode('merge', ['exit']);
    const nExit = makeNode('exit', []);

    const nodes = [nEntry, nCond, nThen, nElse, nMerge, nExit];
    const nodeMap = new Map<string, CFGNode>();
    for (const n of nodes) nodeMap.set(n.id, n);
    // fill preds
    for (const n of nodes) {
        for (const s of n.succ) {
            nodeMap.get(s)!.pred.push(n.id);
        }
    }

    const cfg: CFG = { entry: 'entry', exit: 'exit', nodes: nodeMap };

    const ssa: SSAResult = buildSSA(cfg);
    const thenNode = ssa.cfg.nodes.get('then')!;
    const elseNode = ssa.cfg.nodes.get('else')!;
    const mergeNode = ssa.cfg.nodes.get('merge')!;

    // Expect phi at merge for x
    const phi = mergeNode.statements.find(st => st.type === 'phi' && st.variable.startsWith('x'));
    assert(phi !== undefined, "Phi for x should exist at merge");
    assert(phi!.args!.length === 2, "Phi should have two arguments");
    // Verify renamed versions
    const assignThen = thenNode.statements.find(st => st.type === 'assign')!;
    const assignElse = elseNode.statements.find(st => st.type === 'assign')!;
    assert(assignThen.variable.startsWith('x_'), "Then assignment should be versioned");
    assert(assignElse.variable.startsWith('x_'), "Else assignment should be versioned");
}

/* ---------- Test 2: Loop CFG (while) ---------- */
function testLoop() {
    // entry -> cond -> body -> cond (backedge) -> exit
    const entry = makeNode('entry', ['cond']);
    const cond = makeNode('cond', ['body', 'exit']);
    const body = makeNode('body', ['cond'], [{ type: 'assign', variable: 'i', expr: 'i' }]);
    const exit = makeNode('exit', []);

    const nodes = [entry, cond, body, exit];
    const nodeMap = new Map<string, CFGNode>();
    for (const n of nodes) nodeMap.set(n.id, n);
    for (const n of nodes) {
        for (const s of n.succ) {
            nodeMap.get(s)!.pred.push(n.id);
        }
    }

    const cfg: CFG = { entry: 'entry', exit: 'exit', nodes: nodeMap };
    const ssa = buildSSA(cfg);
    const bodyNode = ssa.cfg.nodes.get('body')!;
    const assign = bodyNode.statements.find(st => st.type === 'assign')!;
    assert(assign.variable.startsWith('i_'), "Loop variable should be versioned");
}

/* ---------- Test 3: Control Dependence Graph ---------- */
function testCDG() {
    // Simple if-else as in testIfElse
    const nEntry = makeNode('entry', ['cond']);
    const nCond = makeNode('cond', ['then', 'else']);
    const nThen = makeNode('then', ['merge']);
    const nElse = makeNode('else', ['merge']);
    const nMerge = makeNode('merge', ['exit']);
    const nExit = makeNode('exit', []);

    const nodes = [nEntry, nCond, nThen, nElse, nMerge, nExit];
    const nodeMap = new Map<string, CFGNode>();
    for (const n of nodes) nodeMap.set(n.id, n);
    for (const n of nodes) {
        for (const s of n.succ) {
            nodeMap.get(s)!.pred.push(n.id);
        }
    }

    const cfg: CFG = { entry: 'entry', exit: 'exit', nodes: nodeMap };
    const pdom = computePostDominators(cfg);
    const ipdom = computeImmediatePostDominators(pdom);
    const cdg: CDG = computeControlDependenceGraph(cfg, ipdom);

    // In this graph, cond controls then, else, and merge
    const condDeps = cdg.get('cond')!;
    assert(condDeps.has('then'), "cond should control then");
    assert(condDeps.has('else'), "cond should control else");
    assert(condDeps.has('merge'), "cond should control merge");
}

/* ---------- Run All Tests ---------- */
function runAll() {
    testIfElse();
    testLoop();
    testCDG();
    console.log("All tests passed.");
}

runAll();

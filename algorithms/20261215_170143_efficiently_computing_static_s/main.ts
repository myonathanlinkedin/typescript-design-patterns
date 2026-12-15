import { buildCFG, computeSSA, computeCDG, CFG } from "./core.ts";

/** Simple assertion helper */
function assert(condition: boolean, msg: string) {
    if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

/** Pretty‑print a CFG for debugging */
function dumpCFG(cfg: CFG): string {
    const lines: string[] = [];
    for (const b of cfg.blocks.values()) {
        lines.push(`Block ${b.id}:`);
        for (const s of b.stmts) lines.push(`  ${s}`);
        lines.push(`  succ: ${b.succ.join(", ")}`);
    }
    return lines.join("\n");
}

/** Unit tests */
function testSSA() {
    // CFG:
    // entry -> B1 -> B2 -> exit
    //            |      ^
    //            v      |
    //           B3 -----
    const raw = {
        entry: { stmts: [], succ: ["B1"] },
        B1: { stmts: ["x = 1"], succ: ["B2", "B3"] },
        B2: { stmts: ["y = x + 1"], succ: ["exit"] },
        B3: { stmts: ["x = 2"], succ: ["B2"] },
        exit: { stmts: [], succ: [] }
    };
    const cfg = buildCFG("entry", "exit", raw);
    const ssa = computeSSA(cfg);
    const b1 = ssa.blocks.get("B1")!;
    const b2 = ssa.blocks.get("B2")!;
    const b3 = ssa.blocks.get("B3")!;

    // Expect phi for x in B2
    assert(b2.stmts[0].startsWith("x = phi"), "Phi for x missing in B2");
    // Versions: entry has none, B1 defines x_1, B3 defines x_2, phi uses both
    assert(b1.stmts[0] === "x_1 = 1", "B1 rename incorrect");
    assert(b3.stmts[0] === "x_2 = 2", "B3 rename incorrect");
    // y should be renamed using the phi result
    assert(b2.stmts[1] === "y_1 = x_3 + 1", "B2 rename incorrect");
}

function testCDG() {
    // CFG with an if‑else:
    // entry -> cond -> B1 (true) -> merge
    //                \-> B2 (false) -/
    const raw = {
        entry: { stmts: [], succ: ["cond"] },
        cond: { stmts: ["c = a > b"], succ: ["B1", "B2"] },
        B1: { stmts: ["x = 1"], succ: ["merge"] },
        B2: { stmts: ["x = 2"], succ: ["merge"] },
        merge: { stmts: [], succ: ["exit"] },
        exit: { stmts: [], succ: [] }
    };
    const cfg = buildCFG("entry", "exit", raw);
    const cdg = computeCDG(cfg);
    // cond should control B1 and B2
    const deps = cdg.get("cond")!;
    assert(deps.has("B1") && deps.has("B2"), "Control dependence missing for B1/B2");
    // merge is control‑dependent on cond as well (via DF)
    assert(deps.has("merge"), "Control dependence missing for merge");
}

/** Run tests */
function runAll() {
    testSSA();
    testCDG();
    console.log("All tests passed.");
}

runAll();

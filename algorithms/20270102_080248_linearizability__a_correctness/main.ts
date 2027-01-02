import { OpType, Operation } from "./types";
import { isLinearizable, stackSpec } from "./engine";

/**
 * Simple assertion helper – throws an Error when the condition is falsy.
 */
function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error("Assertion failed: " + message);
    }
}

/**
 * Helper to create a push operation.
 */
function makePush(id: number, value: number, start: number, end: number): Operation {
    return { id, type: OpType.Push, value, start, end };
}

/**
 * Helper to create a pop operation.
 */
function makePop(id: number, result: number | null, start: number, end: number): Operation {
    return { id, type: OpType.Pop, result, start, end };
}

/* ==========================
   TEST SUITE
   ========================== */

/* 1. Linearizable history:
 *
 *   T0: push(1)  [0, 2)
 *   T1: push(2)  [1, 3)
 *   T2: pop() -> 2 [2, 4)
 *
 * Real‑time order: push(1) finishes before pop starts, but push(2) overlaps.
 * A valid linearization is: push(1), push(2), pop().
 */
const hist1: Operation[] = [
    makePush(1, 1, 0, 2),
    makePush(2, 2, 1, 3),
    makePop(3, 2, 2, 4),
];
assert(isLinearizable(hist1, stackSpec), "hist1 should be linearizable");

/* 2. Non‑linearizable history:
 *
 *   T0: push(1)  [0, 3)
 *   T1: pop() -> 2 [1, 2)   // observes 2, which was never pushed
 *
 * No sequential ordering can explain the observed result.
 */
const hist2: Operation[] = [
    makePush(1, 1, 0, 3),
    makePop(2, 2, 1, 2),
];
assert(!isLinearizable(hist2, stackSpec), "hist2 should NOT be linearizable");

/* 3. Linearizable with empty pop:
 *
 *   T0: pop() -> null [0,1)
 *   T1: push(42) [1,2)
 *
 * The empty pop must appear before the push in any linearization.
 */
const hist3: Operation[] = [
    makePop(1, null, 0, 1),
    makePush(2, 42, 1, 2),
];
assert(isLinearizable(hist3, stackSpec), "hist3 should be linearizable");

/* 4. More complex linearizable history:
 *
 *   T0: push(10) [0,2)
 *   T1: push(20) [1,3)
 *   T2: pop() -> 20 [3,4)
 *   T3: pop() -> 10 [4,5)
 *
 * The two pushes overlap; pops occur after both pushes.
 */
const hist4: Operation[] = [
    makePush(1, 10, 0, 2),
    makePush(2, 20, 1, 3),
    makePop(3, 20, 3, 4),
    makePop(4, 10, 4, 5),
];
assert(isLinearizable(hist4, stackSpec), "hist4 should be linearizable");

/* 5. Non‑linearizable due to real‑time order violation:
 *
 *   T0: push(1) [0,5)
 *   T1: pop() -> 1 [1,2)
 *
 * The pop finishes before the push completes, violating the real‑time order.
 * Any linearization must respect that push precedes pop, which is impossible.
 */
const hist5: Operation[] = [
    makePush(1, 1, 0, 5),
    makePop(2, 1, 1, 2),
];
assert(!isLinearizable(hist5, stackSpec), "hist5 should NOT be linearizable");

/* 6. Edge case: empty history (trivially linearizable). */
const hist6: Operation[] = [];
assert(isLinearizable(hist6, stackSpec), "empty history should be linearizable");

/* 7. Edge case: only pushes (always linearizable). */
const hist7: Operation[] = [
    makePush(1, 5, 0, 1),
    makePush(2, 6, 2, 3),
];
assert(isLinearizable(hist7, stackSpec), "hist7 (only pushes) should be linearizable");

/* 8. Edge case: only pops returning null (always linearizable). */
const hist8: Operation[] = [
    makePop(1, null, 0, 1),
    makePop(2, null, 2, 3),
];
assert(isLinearizable(hist8, stackSpec), "hist8 (only empty pops) should be linearizable");

/* 9. Complex interleaving that is linearizable:
 *
 *   T0: push(1) [0,2)
 *   T1: push(2) [1,3)
 *   T2: pop() -> 2 [2,4)
 *   T3: push(3) [3,5)
 *   T4: pop() -> 3 [5,6)
 *   T5: pop() -> 1 [6,7)
 *
 * One valid linearization: push(1), push(2), pop()->2, push(3), pop()->3, pop()->1
 */
const hist9: Operation[] = [
    makePush(1, 1, 0, 2),
    makePush(2, 2, 1, 3),
    makePop(3, 2, 2, 4),
    makePush(4, 3, 3, 5),
    makePop(5, 3, 5, 6),
    makePop(6, 1, 6, 7),
];
assert(isLinearizable(hist9, stackSpec), "hist9 should be linearizable");

/* All tests passed – demonstration complete. */
console.log("All linearizability tests passed.");

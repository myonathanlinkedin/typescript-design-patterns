import { Operation, OpType, SequentialSpec } from "./types";

/**
 * Checks whether a given concurrent history is linearizable with respect to
 * the provided sequential specification.
 *
 * The algorithm performs a depth‑first search over all topological sorts of the
 * partial order induced by real‑time (`opA.end <= opB.start` ⇒ A precedes B).
 * For each candidate linearization it invokes the sequential spec.  The search
 * stops as soon as a valid linearization is found.
 *
 * Time complexity: O(N! ) in the worst case (exponential), where N is the
 * number of operations.  This is acceptable for small verification workloads.
 *
 * @param history The concurrent history to be checked.
 * @param spec    The sequential specification (e.g., stack semantics).
 * @returns       `true` iff the history is linearizable.
 */
export function isLinearizable(history: Operation[], spec: SequentialSpec): boolean {
    const n = history.length;
    // Build adjacency list for the "must‑precede" relation.
    const precedes: Map<number, Set<number>> = new Map();
    const successorsCount: Map<number, number> = new Map();

    // Initialize maps.
    for (const op of history) {
        precedes.set(op.id, new Set());
        successorsCount.set(op.id, 0);
    }

    // Populate the partial order: if opA.end <= opB.start then A must precede B.
    for (let i = 0; i < n; ++i) {
        const a = history[i];
        for (let j = 0; j < n; ++j) {
            if (i === j) continue;
            const b = history[j];
            if (a.end <= b.start) {
                // a must be before b
                const set = precedes.get(a.id)!;
                if (!set.has(b.id)) {
                    set.add(b.id);
                    successorsCount.set(b.id, successorsCount.get(b.id)! + 1);
                }
            }
        }
    }

    // List of operations that currently have no unresolved predecessors.
    const ready: Operation[] = history.filter(op => successorsCount.get(op.id)! === 0);

    const visited: Set<number> = new Set();

    function dfs(linearization: Operation[]): boolean {
        if (linearization.length === n) {
            // Full linearization candidate – test against the spec.
            return spec(linearization);
        }

        // Clone ready list to avoid mutation across branches.
        const candidates = ready.filter(op => !visited.has(op.id));

        for (const op of candidates) {
            // Choose op
            visited.add(op.id);
            // Temporarily remove op from the ready set and update successors.
            const removedFromReady: Operation[] = [];
            for (const succId of precedes.get(op.id)!) {
                const cnt = successorsCount.get(succId)! - 1;
                successorsCount.set(succId, cnt);
                if (cnt === 0) {
                    const succOp = history.find(o => o.id === succId)!;
                    ready.push(succOp);
                    removedFromReady.push(succOp);
                }
            }

            // Recurse
            linearization.push(op);
            if (dfs(linearization)) {
                return true;
            }
            linearization.pop();

            // Backtrack: restore counts and ready list.
            for (const succId of precedes.get(op.id)!) {
                const cnt = successorsCount.get(succId)! + 1;
                successorsCount.set(succId, cnt);
            }
            for (const r of removedFromReady) {
                ready.pop(); // remove the last added (order irrelevant)
            }

            visited.delete(op.id);
        }

        return false;
    }

    return dfs([]);
}

/**
 * Sequential stack specification.
 *
 * The function simulates a stack by processing the operations in order.
 * For each pop it checks that the observed result matches the element that
 * would be on top of the simulated stack (or `null` if empty).
 *
 * @param ops Ordered list of operations (a candidate linearization).
 * @returns   `true` iff the sequence respects stack semantics.
 */
export const stackSpec: SequentialSpec = (ops: Operation[]): boolean => {
    const stack: number[] = [];

    for (const op of ops) {
        if (op.type === OpType.Push) {
            // Push must have a defined value.
            if (op.value === undefined) return false;
            stack.push(op.value);
        } else if (op.type === OpType.Pop) {
            const expected = stack.length > 0 ? stack.pop()! : null;
            // The observed result must equal the expected value.
            if (op.result !== expected) return false;
        } else {
            // Unknown operation type.
            return false;
        }
    }
    return true;
};

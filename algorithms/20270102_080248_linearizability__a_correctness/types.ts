export enum OpType {
    Push = "push",
    Pop = "pop"
}

/**
 * Represents a single operation invocation in a concurrent history.
 * `start` and `end` are logical timestamps (e.g., monotonic counters) that define
 * the real‑time interval of the operation.
 * For a push, `value` holds the pushed element and `result` is undefined.
 * For a pop, `value` is undefined and `result` holds the returned element
 * (or `null` if the stack was empty).
 */
export interface Operation {
    /** Unique identifier for the operation (useful for debugging). */
    id: number;
    /** Type of operation: push or pop. */
    type: OpType;
    /** Value being pushed (only for push). */
    value?: number;
    /** Result observed by the client (only for pop). */
    result?: number | null;
    /** Logical start time (inclusive). */
    start: number;
    /** Logical end time (exclusive). */
    end: number;
}

/**
 * A sequential specification of a stack.
 * The spec is a pure function that, given a sequence of operations,
 * returns `true` iff the sequence respects stack semantics.
 */
export type SequentialSpec = (ops: Operation[]) => boolean;

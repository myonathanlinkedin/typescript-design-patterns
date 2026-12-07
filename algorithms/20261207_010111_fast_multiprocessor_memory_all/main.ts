import { MemoryManager, ProcessorAllocator, GarbageCollector, Allocated } from "./core";

/** Minimal assertion helper */
function assert(condition: boolean, msg?: string): void {
    if (!condition) throw new Error(msg ?? "Assertion failed");
}

/** Unit tests */
function runTests(): void {
    // Test 1: basic allocation and retrieval
    const mgr1 = new MemoryManager<number>();
    const procA = new ProcessorAllocator<number>(mgr1);
    const a = procA.allocate(42);
    assert(a.get() === 42, "Value mismatch");
    const idA = a.id;
    a.retain(); // refCount = 2
    a.release(); // back to 1
    a.release(); // refCount = 0, eligible for GC
    const gc1 = new GarbageCollector<number>(mgr1);
    gc1.collect(new Set()); // no roots
    assert(!mgr1.allocatedIds().includes(idA), "Block should be reclaimed");

    // Test 2: graph of objects with references
    type Node = { name: string; refs: number[] };
    const mgr2 = new MemoryManager<Node>();
    const procB = new ProcessorAllocator<Node>(mgr2);
    const gc2 = new GarbageCollector<Node>(mgr2);

    const n1 = procB.allocate({ name: "n1", refs: [] });
    const n2 = procB.allocate({ name: "n2", refs: [] });
    const n3 = procB.allocate({ name: "n3", refs: [] });

    // Build a cycle: n1 -> n2 -> n3 -> n1
    (n1.get().refs = [n2.id]), (n2.get().refs = [n3.id]), (n3.get().refs = [n1.id]);

    // Retain external references to n1 and n2 only
    n1.retain(); // external root
    n2.retain(); // external root
    // n3 only reachable via cycle

    // Release internal references (simulated by dropping external retains)
    n1.release(); // external root gone
    n2.release(); // external root gone

    // At this point, no external roots; cycle should be collected
    gc2.collect(new Set()); // empty root set
    const remaining = mgr2.allocatedIds();
    assert(remaining.length === 0, "All nodes should be reclaimed despite cycle");

    // Test 3: mixed roots
    const mgr3 = new MemoryManager<Node>();
    const procC = new ProcessorAllocator<Node>(mgr3);
    const gc3 = new GarbageCollector<Node>(mgr3);

    const root = procC.allocate({ name: "root", refs: [] });
    const child = procC.allocate({ name: "child", refs: [] });
    root.get().refs = [child.id];
    root.retain(); // external root

    // No external retain for child
    gc3.collect(new Set([root.id])); // root is live
    assert(mgr3.allocatedIds().includes(child.id), "Child should survive as reachable from root");

    // Drop root external reference
    root.release();
    gc3.collect(new Set()); // no roots now
    assert(mgr3.allocatedIds().length === 0, "All should be reclaimed after dropping root");

    console.log("All tests passed.");
}

/** Entry point */
runTests();

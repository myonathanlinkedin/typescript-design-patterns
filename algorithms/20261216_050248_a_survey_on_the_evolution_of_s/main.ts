import { SlidingWindowAggregator, StreamEvent } from './core';
import * as assert from 'assert';

/**
 * Simple test harness that throws on first failure.
 */
function runTests(): void {
    // Test 1: Basic addition and aggregates within window
    const agg1 = new SlidingWindowAggregator(1000); // 1 second window
    const base = 1000; // arbitrary start timestamp

    agg1.add({ timestamp: base, value: 10 });
    assert.strictEqual(agg1.getCount(), 1);
    assert.strictEqual(agg1.getSum(), 10);
    assert.strictEqual(agg1.getAverage(), 10);
    assert.strictEqual(agg1.getMin(), 10);
    assert.strictEqual(agg1.getMax(), 10);

    agg1.add({ timestamp: base + 400, value: 20 });
    assert.strictEqual(agg1.getCount(), 2);
    assert.strictEqual(agg1.getSum(), 30);
    assert.strictEqual(agg1.getAverage(), 15);
    assert.strictEqual(agg1.getMin(), 10);
    assert.strictEqual(agg1.getMax(), 20);

    // Test 2: Eviction after window passes
    agg1.add({ timestamp: base + 1500, value: 5 }); // first two events should evict
    assert.strictEqual(agg1.getCount(), 1);
    assert.strictEqual(agg1.getSum(), 5);
    assert.strictEqual(agg1.getAverage(), 5);
    assert.strictEqual(agg1.getMin(), 5);
    assert.strictEqual(agg1.getMax(), 5);

    // Test 3: Multiple evictions and min/max recomputation
    const agg2 = new SlidingWindowAggregator(500);
    agg2.add({ timestamp: 0, value: 3 });
    agg2.add({ timestamp: 100, value: 1 });
    agg2.add({ timestamp: 200, value: 4 });
    agg2.add({ timestamp: 300, value: 1 });
    agg2.add({ timestamp: 400, value: 2 });
    // Window now contains values [3,1,4,1,2]
    assert.strictEqual(agg2.getMin(), 1);
    assert.strictEqual(agg2.getMax(), 4);
    assert.strictEqual(agg2.getCount(), 5);
    assert.strictEqual(agg2.getSum(), 11);
    assert.strictEqual(agg2.getAverage(), 11 / 5);

    // Add event that pushes out the first element (3)
    agg2.add({ timestamp: 600, value: 6 });
    // Window now timestamps >= 100 (600-500)
    // Remaining values: [1,4,1,2,6]
    assert.strictEqual(agg2.getCount(), 5);
    assert.strictEqual(agg2.getSum(), 14);
    assert.strictEqual(agg2.getMin(), 1);
    assert.strictEqual(agg2.getMax(), 6);

    // Add event that evicts the current min (1) and max (6)
    agg2.add({ timestamp: 1100, value: 0 });
    // Window timestamps >= 600
    // Remaining values: [2,6,0]
    assert.strictEqual(agg2.getCount(), 3);
    assert.strictEqual(agg2.getSum(), 8);
    assert.strictEqual(agg2.getMin(), 0);
    assert.strictEqual(agg2.getMax(), 6);

    // Test 4: Empty window behavior
    const agg3 = new SlidingWindowAggregator(100);
    assert.strictEqual(agg3.getCount(), 0);
    assert.strictEqual(agg3.getSum(), 0);
    assert.ok(Number.isNaN(agg3.getAverage()));
    assert.strictEqual(agg3.getMin(), null);
    assert.strictEqual(agg3.getMax(), null);

    agg3.add({ timestamp: 0, value: 42 });
    agg3.add({ timestamp: 200, value: 7 }); // first event evicted
    assert.strictEqual(agg3.getCount(), 1);
    assert.strictEqual(agg3.getSum(), 7);
    assert.strictEqual(agg3.getMin(), 7);
    assert.strictEqual(agg3.getMax(), 7);

    // Test 5: Constructor validation
    assert.throws(() => new SlidingWindowAggregator(0), /must be positive/);
    assert.throws(() => new SlidingWindowAggregator(-10), /must be positive/);

    // Test 6: Timestamp order enforcement
    const agg4 = new SlidingWindowAggregator(1000);
    agg4.add({ timestamp: 100, value: 1 });
    assert.throws(() => agg4.add({ timestamp: 50, value: 2 }), /non‑decreasing/);

    console.log('All tests passed.');
}

// Execute tests when this module is run directly
if (require.main === module) {
    runTests();
}
export { runTests };

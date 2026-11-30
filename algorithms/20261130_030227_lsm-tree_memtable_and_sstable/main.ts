import { strict as assert } from "assert";
import { LSMTree, Key, Value } from "./core";

// Helper to assert deep equality for optional values
function assertEqual(actual: Value | undefined, expected: Value | undefined, msg?: string) {
    assert.strictEqual(actual, expected, msg);
}

// Test 1: Basic put/get functionality
(function testBasicPutGet() {
    const lsm = new LSMTree(2, 4);
    lsm.put("a", "apple");
    lsm.put("b", "banana");
    assertEqual(lsm.get("a"), "apple", "a should be apple");
    assertEqual(lsm.get("b"), "banana", "b should be banana");
    assertEqual(lsm.get("c"), undefined, "c should be undefined");
})();

// Test 2: MemTable flush triggers on threshold
(function testFlushTrigger() {
    const lsm = new LSMTree(2, 4);
    lsm.put("x", "xray");
    lsm.put("y", "yoyo"); // triggers flush
    const state = lsm._debugState();
    assert.strictEqual(state.memSize, 0, "memtable should be empty after flush");
    assert.strictEqual(state.sstableCount, 1, "one sstable expected");
    assert.deepStrictEqual(state.sstableSizes, [2], "sstable should contain two entries");
    // Reads should still work after flush
    assertEqual(lsm.get("x"), "xray");
    assertEqual(lsm.get("y"), "yoyo");
})();

// Test 3: Delete (tombstone) handling
(function testDelete() {
    const lsm = new LSMTree(3, 4);
    lsm.put("k", "keep");
    lsm.del("k"); // writes null
    assertEqual(lsm.get("k"), null, "k should be tombstoned (null)");
    lsm.flushMemTable(); // ensure tombstone persisted
    assertEqual(lsm.get("k"), null, "tombstone survives flush");
})();

// Test 4: Read‑your‑writes order (memtable overrides older sstables)
(function testReadYourWrites() {
    const lsm = new LSMTree(2, 4);
    lsm.put("p", "old");
    lsm.flushMemTable(); // now in sstable
    lsm.put("p", "new"); // newer value in memtable
    assertEqual(lsm.get("p"), "new", "newer memtable value should win");
    lsm.flushMemTable();
    assertEqual(lsm.get("p"), "new", "newer value should persist after second flush");
})();

// Test 5: Automatic compaction when exceeding max SSTables
(function testAutoCompaction() {
    const lsm = new LSMTree(1, 3); // flush on every write, compact after 3 sstables
    lsm.put("a", "1"); // flush -> sst1
    lsm.put("b", "2"); // flush -> sst2
    lsm.put("c", "3"); // flush -> sst3 (no compaction yet)
    let state = lsm._debugState();
    assert.strictEqual(state.sstableCount, 3, "three sstables before compaction");
    lsm.put("d", "4"); // flush -> triggers compaction
    state = lsm._debugState();
    assert.strictEqual(state.sstableCount, 1, "compaction should reduce to one sstable");
    // Verify all keys are present
    assertEqual(lsm.get("a"), "1");
    assertEqual(lsm.get("b"), "2");
    assertEqual(lsm.get("c"), "3");
    assertEqual(lsm.get("d"), "4");
})();

// Test 6: Compaction respects latest value and removes deleted keys
(function testCompactionTombstone() {
    const lsm = new LSMTree(1, 4);
    lsm.put("z", "first");
    lsm.flushMemTable(); // sst1
    lsm.del("z"); // tombstone in memtable
    lsm.flushMemTable(); // sst2 with tombstone
    lsm.compactAll(); // manual compaction
    const state = lsm._debugState();
    assert.strictEqual(state.sstableCount, 1, "single sstable after compaction");
    assertEqual(lsm.get("z"), null, "z should be deleted after compaction");
})();

// Test 7: Edge case – duplicate keys across multiple sstables
(function testDuplicateKeysAcrossSSTables() {
    const lsm = new LSMTree(1, 5);
    lsm.put("dup", "v1");
    lsm.flushMemTable(); // sst1
    lsm.put("dup", "v2");
    lsm.flushMemTable(); // sst2
    lsm.put("dup", "v3");
    lsm.flushMemTable(); // sst3
    // Before compaction, newest sstable should win
    assertEqual(lsm.get("dup"), "v3");
    lsm.compactAll();
    // After compaction, only the latest value remains
    assertEqual(lsm.get("dup"), "v3");
    const state = lsm._debugState();
    assert.strictEqual(state.sstableCount, 1, "one sstable after compaction");
    assert.deepStrictEqual(state.sstableSizes, [1], "only one entry after deduplication");
})();

console.log("All LSM‑Tree unit tests passed.");

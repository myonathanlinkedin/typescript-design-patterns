import { BTree } from "./core";
import * as assert from "assert";

function testBasicOperations(): void {
    const b = new BTree(2); // Minimum degree 2 (2-3-4 tree)
    const keys = [10, 20, 5, 6, 12, 30, 7, 17];
    for (const k of keys) {
        b.insert(k);
    }

    // Search existing keys
    for (const k of keys) {
        assert.strictEqual(b.search(k), k, `Key ${k} should be found`);
    }

    // Search missing key
    assert.strictEqual(b.search(99), null, "Key 99 should not be found");

    // Verify in-order traversal yields sorted keys without duplicates
    const expected = Array.from(new Set(keys)).sort((a, b) => a - b);
    assert.deepStrictEqual(b.traverse(), expected, "Traversal should be sorted");
}

function testDuplicateInsertion(): void {
    const b = new BTree(3);
    const seq = [15, 8, 22, 8, 15, 22, 5];
    for (const k of seq) {
        b.insert(k);
    }
    const expected = [5, 8, 15, 22];
    assert.deepStrictEqual(b.traverse(), expected, "Duplicates must be ignored");
    for (const k of expected) {
        assert.strictEqual(b.search(k), k);
    }
    assert.strictEqual(b.search(100), null);
}

function testLargeRandomInsertions(): void {
    const b = new BTree(4);
    const count = 1000;
    const nums: number[] = [];
    for (let i = 0; i < count; i++) {
        const v = Math.floor(Math.random() * 10000);
        nums.push(v);
        b.insert(v);
    }
    const uniqueSorted = Array.from(new Set(nums)).sort((a, b) => a - b);
    assert.deepStrictEqual(b.traverse(), uniqueSorted);
    // Spot‑check a few random values
    for (let i = 0; i < 20; i++) {
        const idx = Math.floor(Math.random() * uniqueSorted.length);
        const val = uniqueSorted[idx];
        assert.strictEqual(b.search(val), val);
    }
    // Ensure a value not inserted is absent
    const absent = 123456789;
    assert.strictEqual(b.search(absent), null);
}

// Execute tests
function runAll(): void {
    testBasicOperations();
    testDuplicateInsertion();
    testLargeRandomInsertions();
    console.log("All B-Tree tests passed.");
}

runAll();

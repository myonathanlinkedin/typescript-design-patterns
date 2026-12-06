import { MicaHashMap } from "./engine";
import * as assert from "assert";

/* Helper to assert that a condition holds */
function expect(condition: boolean, message?: string): void {
    if (!condition) {
        throw new Error(message ?? "Assertion failed");
    }
}

/* Unit Tests */
function runTests(): void {
    // Basic insertion and retrieval
    const map = new MicaHashMap<string, number>();
    map.set("apple", 1);
    map.set("banana", 2);
    expect(map.get("apple") === 1, "apple should be 1");
    expect(map.get("banana") === 2, "banana should be 2");
    expect(map.get("cherry") === undefined, "cherry should be undefined");
    expect(map.size === 2, "size should be 2");

    // Update existing key
    map.set("apple", 42);
    expect(map.get("apple") === 42, "apple should be updated to 42");
    expect(map.size === 2, "size unchanged after update");

    // Deletion
    expect(map.delete("banana") === true, "banana deletion should succeed");
    expect(map.get("banana") === undefined, "banana should be gone");
    expect(map.has("banana") === false, "has should be false after deletion");
    expect(map.size === 1, "size should be 1 after deletion");
    expect(map.delete("banana") === false, "second deletion should return false");

    // Re‑insertion after deletion (tests tombstone reuse)
    map.set("banana", 99);
    expect(map.get("banana") === 99, "banana reinserted with 99");
    expect(map.size === 2, "size back to 2");

    // Collision handling (force collisions by using custom hash)
    const badHash = (key: string) => 0; // all keys map to slot 0
    const collidingMap = new MicaHashMap<string, string>(4, badHash);
    collidingMap.set("k1", "v1");
    collidingMap.set("k2", "v2");
    collidingMap.set("k3", "v3");
    expect(collidingMap.get("k1") === "v1", "k1 should resolve correctly");
    expect(collidingMap.get("k2") === "v2", "k2 should resolve correctly");
    expect(collidingMap.get("k3") === "v3", "k3 should resolve correctly");
    expect(collidingMap.size === 3, "size should be 3 despite collisions");

    // Automatic resizing
    const bigMap = new MicaHashMap<number, number>(2);
    const N = 1000;
    for (let i = 0; i < N; i++) {
        bigMap.set(i, i * i);
    }
    expect(bigMap.size === N, `bigMap size should be ${N}`);
    for (let i = 0; i < N; i++) {
        expect(bigMap.get(i) === i * i, `value for ${i} should be correct`);
    }
    expect(bigMap.capacity >= N / 0.7, "capacity should respect load factor after resize");

    // Clear operation
    bigMap.clear();
    expect(bigMap.size === 0, "size after clear should be 0");
    expect(bigMap.get(0) === undefined, "lookup after clear should be undefined");

    // Numeric keys handling
    const numMap = new MicaHashMap<number, string>();
    numMap.set(123, "one two three");
    expect(numMap.get(123) === "one two three", "numeric key retrieval");
    expect(numMap.has(123) === true, "has numeric key");
    expect(numMap.delete(123) === true, "delete numeric key");
    expect(numMap.has(123) === false, "numeric key no longer present");

    console.log("All tests passed.");
}

/* Demo usage */
function demo(): void {
    const kv = new MicaHashMap<string, string>();
    kv.set("foo", "bar");
    kv.set("hello", "world");
    console.log(`foo => ${kv.get("foo")}`);
    console.log(`hello => ${kv.get("hello")}`);
    kv.delete("foo");
    console.log(`has foo? ${kv.has("foo")}`);
}

/* Execute */
runTests();
demo();

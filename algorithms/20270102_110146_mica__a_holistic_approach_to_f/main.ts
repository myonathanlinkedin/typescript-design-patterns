import { MicaKVStore } from "./core";

// Simple assertion helper
function assert(condition: boolean, message?: string): void {
    if (!condition) {
        throw new Error(message ?? "Assertion failed");
    }
}

// Unit tests
function runTests(): void {
    // Test basic set/get
    const map = new MicaKVStore<string, number>();
    map.set("apple", 1);
    map.set("banana", 2);
    assert(map.size === 2, "size after two inserts");
    assert(map.get("apple") === 1, "get apple");
    assert(map.get("banana") === 2, "get banana");
    assert(map.get("cherry") === undefined, "missing key");

    // Test update
    map.set("apple", 10);
    assert(map.get("apple") === 10, "update apple");
    assert(map.size === 2, "size unchanged after update");

    // Test delete
    assert(map.delete("banana") === true, "delete existing");
    assert(map.get("banana") === undefined, "banana gone");
    assert(map.size === 1, "size after delete");
    assert(map.delete("banana") === false, "delete non‑existent");

    // Test has()
    assert(map.has("apple") === true, "has apple");
    assert(map.has("banana") === false, "has banana");

    // Test clear
    map.clear();
    assert(map.size === 0, "size after clear");
    assert(map.get("apple") === undefined, "cleared entry");

    // Stress test: insert many keys to trigger rehash and pool growth
    const bigMap = new MicaKVStore<number, string>();
    const N = 5000;
    for (let i = 0; i < N; i++) {
        bigMap.set(i, `val${i}`);
    }
    assert(bigMap.size === N, "size after bulk insert");
    // Verify random sampling
    for (let i = 0; i < 100; i++) {
        const idx = Math.floor(Math.random() * N);
        assert(bigMap.get(idx) === `val${idx}`, `value check ${idx}`);
    }
    // Delete half
    for (let i = 0; i < N; i += 2) {
        assert(bigMap.delete(i) === true, `delete ${i}`);
    }
    assert(bigMap.size === N / 2, "size after bulk delete");
    // Ensure remaining keys are intact
    for (let i = 1; i < N; i += 2) {
        assert(bigMap.get(i) === `val${i}`, `remaining check ${i}`);
    }

    // Edge case: numeric keys that hash to same bucket
    const collMap = new MicaKVStore<number, string>();
    const base = 0x100000000; // 2^32, will wrap in 32‑bit hash
    collMap.set(base, "first");
    collMap.set(base + 1, "second");
    assert(collMap.get(base) === "first", "collision first");
    assert(collMap.get(base + 1) === "second", "collision second");

    console.log("All tests passed.");
}

// Execute tests when run as script
runTests();

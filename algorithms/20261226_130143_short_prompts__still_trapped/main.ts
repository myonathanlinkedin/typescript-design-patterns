import { PrefixCache } from "./core";

function assert(condition: boolean, message?: string): void {
    if (!condition) {
        throw new Error(message ?? "Assertion failed");
    }
}

// Unit Tests
function runTests(): void {
    // Test 1: Basic insertion and exact retrieval
    const cache1 = new PrefixCache<number>();
    cache1.add("hello", 1);
    cache1.add("world", 2);
    assert(cache1.get("hello") === 1, "Exact get failed for 'hello'");
    assert(cache1.get("world") === 2, "Exact get failed for 'world'");
    assert(cache1.get("hell") === undefined, "Non‑existent key returned a value");

    // Test 2: Overwrite existing key
    cache1.add("hello", 42);
    assert(cache1.get("hello") === 42, "Overwrite failed");

    // Test 3: Longest prefix retrieval
    const cache2 = new PrefixCache<string>();
    cache2.add("a", "A");
    cache2.add("ab", "AB");
    cache2.add("abc", "ABC");
    const lp1 = cache2.getLongestPrefix("abcd");
    assert(lp1 !== undefined && lp1.key === "abc" && lp1.value === "ABC", "Longest prefix incorrect for 'abcd'");
    const lp2 = cache2.getLongestPrefix("a");
    assert(lp2 !== undefined && lp2.key === "a" && lp2.value === "A", "Longest prefix incorrect for exact match");
    const lp3 = cache2.getLongestPrefix("z");
    assert(lp3 === undefined, "Longest prefix should be undefined for unrelated key");

    // Test 4: Empty string handling
    const cache3 = new PrefixCache<boolean>();
    cache3.add("", true);
    assert(cache3.get("") === true, "Empty string key retrieval failed");
    assert(cache3.getLongestPrefix("anything")?.key === "", "Empty string should be longest prefix for any key");

    // Test 5: Metastability detection
    const cache4 = new PrefixCache<number>();
    const prefixes = ["cat", "car", "cart", "cater", "cave", "can"];
    prefixes.forEach((p, i) => cache4.add(p, i));
    // "ca" is prefix of 6 entries, threshold 5 => metastable
    assert(cache4.isMetastable("ca", 5) === true, "'ca' should be metastable with threshold 5");
    // "cat" is prefix of 2 entries ("cat", "cater"), threshold 2 => not metastable
    assert(cache4.isMetastable("cat", 2) === false, "'cat' should not be metastable with threshold 2");
    // Non‑existent prefix
    assert(cache4.isMetastable("zz", 0) === false, "Non‑existent prefix should not be metastable");

    // Test 6: Size reporting
    assert(cache4.size() === prefixes.length, "Size mismatch");

    // Test 7: Unicode support
    const cache5 = new PrefixCache<string>();
    cache5.add("😀", "smile");
    cache5.add("😀👍", "smile+thumbs");
    assert(cache5.get("😀") === "smile", "Unicode exact get failed");
    const lpUnicode = cache5.getLongestPrefix("😀👍🏽");
    assert(lpUnicode !== undefined && lpUnicode.key === "😀👍" && lpUnicode.value === "smile+thumbs", "Unicode longest prefix failed");

    console.log("All tests passed.");
}

// Simple benchmark (deterministic, not performance‑critical)
function benchmark(): void {
    const cache = new PrefixCache<number>();
    const N = 10000;
    for (let i = 0; i < N; i++) {
        const key = `key_${i}`;
        cache.add(key, i);
    }
    const start = Date.now();
    for (let i = 0; i < N; i++) {
        const val = cache.get(`key_${i}`);
        assert(val === i, "Benchmark retrieval mismatch");
    }
    const duration = Date.now() - start;
    console.log(`Benchmark: retrieved ${N} entries in ${duration} ms`);
}

// Entry point
function main(): void {
    runTests();
    benchmark();
}

main();

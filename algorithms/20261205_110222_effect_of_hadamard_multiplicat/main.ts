import { BloomFilter, DoubleBloomFilter } from "./core";

/* Simple assertion helper */
function assert(condition: boolean, message?: string): void {
    if (!condition) {
        throw new Error(message ?? "Assertion failed");
    }
}

/* Generate a pseudo‑random string of given length */
function randomString(len: number): string {
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let s = "";
    for (let i = 0; i < len; i++) {
        const idx = Math.floor(Math.random() * chars.length);
        s += chars.charAt(idx);
    }
    return s;
}

/* Unit Test 1 – basic add / query */
(function testBasicBloom() {
    const bf = new BloomFilter(1024, 4);
    const elems = ["apple", "banana", "cherry"];
    elems.forEach(e => bf.add(e));
    elems.forEach(e => assert(bf.contains(e), `Element ${e} should be present`));
    assert(!bf.contains("durian"), "Non‑inserted element must be absent (possible false positive ignored)");
})();

/* Unit Test 2 – false‑positive rate approximation */
(function testFalsePositiveRate() {
    const m = 2048;
    const k = 5;
    const n = 100; // inserted items
    const trials = 5000;
    const bf = new BloomFilter(m, k);
    const inserted = new Set<string>();
    while (inserted.size < n) inserted.add(randomString(8));
    inserted.forEach(v => bf.add(v));

    let falsePos = 0;
    for (let i = 0; i < trials; i++) {
        const candidate = randomString(8);
        if (inserted.has(candidate)) continue; // skip true positives
        if (bf.contains(candidate)) falsePos++;
    }
    const empirical = falsePos / trials;
    const theoretical = BloomFilter.theoreticalFpp(m, k, n);
    const tolerance = 0.02; // 2 %
    assert(Math.abs(empirical - theoretical) < tolerance,
        `Empirical (${empirical}) deviates from theoretical (${theoretical})`);
})();

/* Unit Test 3 – Hadamard multiplication effects */
(function testHadamardBloom() {
    const m = 512;
    const k = 3;
    const bf1 = new BloomFilter(m, k);
    const bf2 = new BloomFilter(m, k);
    const set1 = ["alpha", "beta", "gamma"];
    const set2 = ["beta", "delta", "epsilon"];
    set1.forEach(v => bf1.add(v));
    set2.forEach(v => bf2.add(v));

    const product = BloomFilter.hadamard(bf1, bf2);
    // "beta" is common → should remain true
    assert(product.contains("beta"), "Common element must survive Hadamard");
    // Elements unique to one filter may become false negatives
    assert(!product.contains("alpha"), "Unique element should be cleared");
    assert(!product.contains("delta"), "Unique element should be cleared");
})();

/* Unit Test 4 – Double Bloom Filter Hadamard */
(function testDoubleBloomHadamard() {
    const m = 256;
    const k = 4;
    const dbf1 = new DoubleBloomFilter(m, k);
    const dbf2 = new DoubleBloomFilter(m, k);
    const common = ["x1", "x2"];
    const uniq1 = ["a1", "a2"];
    const uniq2 = ["b1", "b2"];

    common.forEach(v => { dbf1.add(v); dbf2.add(v); });
    uniq1.forEach(v => dbf1.add(v));
    uniq2.forEach(v => dbf2.add(v));

    const product = DoubleBloomFilter.hadamard(dbf1, dbf2);
    // common elements must be present
    common.forEach(v => assert(product.contains(v), `Common ${v} must survive`));
    // unique elements must be absent (false negatives introduced)
    uniq1.concat(uniq2).forEach(v => assert(!product.contains(v), `Unique ${v} must be cleared`));
})();

/* Benchmark – optional quick timing (not part of assertions) */
(function benchmark() {
    const m = 4096;
    const k = 7;
    const n = 2000;
    const bf = new BloomFilter(m, k);
    const items = Array.from({ length: n }, () => randomString(12));
    console.time("Add");
    items.forEach(v => bf.add(v));
    console.timeEnd("Add");
    console.time("Query");
    items.forEach(v => bf.contains(v));
    console.timeEnd("Query");
})();

console.log("All tests passed.");

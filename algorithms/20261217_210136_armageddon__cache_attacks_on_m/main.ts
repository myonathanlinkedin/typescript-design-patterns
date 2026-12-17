import { Cache, PrimeProbeSimulator } from "./core";

// Simple assertion helper
function assert(condition: boolean, message: string): void {
    if (!condition) throw new Error(`Assertion failed: ${message}`);
}

// Unit Test 1: Cache basic hit/miss and LRU eviction
function testCacheLRU(): void {
    const cache = new Cache(4, 64, 2); // 4 lines, 2-way set associative => 2 sets
    const a1 = 0;   // maps to set 0
    const a2 = 64;  // maps to set 1
    const a3 = 128; // maps to set 0 (same set as a1)
    const a4 = 192; // maps to set 1 (same set as a2)

    // Prime set 0 with a1, a3 (will cause eviction of a1 when a3 accessed)
    assert(!cache.access(a1), "a1 miss (cold)");
    assert(!cache.access(a3), "a3 miss (cold)");
    // a1 should now be evicted (LRU)
    assert(!cache.access(a1), "a1 miss after eviction");
    // a3 should be hit
    assert(cache.access(a3), "a3 hit");

    // Test set 1 similarly
    cache.flush();
    assert(!cache.access(a2), "a2 miss (cold)");
    assert(!cache.access(a4), "a4 miss (cold)");
    assert(!cache.access(a2), "a2 miss after eviction");
    assert(cache.access(a4), "a4 hit");
}

// Unit Test 2: Prime+Probe detects colliding secret
function testPrimeProbeDetectsCollision(): void {
    const cache = new Cache(8, 64, 4); // 8 lines, 4-way => 2 sets
    // Choose attacker addresses that all map to set 0
    const attackerAddrs = [0, 256, 512, 768]; // all set 0 (lineSize=64, setCount=2)
    const secretAddr = 1024; // also set 0, will cause eviction

    const sim = new PrimeProbeSimulator(cache, secretAddr, attackerAddrs);
    const detected = sim.runAttack();
    assert(detected, "Collision should be detected");
}

// Unit Test 3: Prime+Probe does NOT detect when secret maps to different set
function testPrimeProbeNoCollision(): void {
    const cache = new Cache(8, 64, 4);
    const attackerAddrs = [0, 256, 512, 768]; // set 0
    const secretAddr = 64; // set 1, no collision

    const sim = new PrimeProbeSimulator(cache, secretAddr, attackerAddrs);
    const detected = sim.runAttack();
    assert(!detected, "No collision should be detected");
}

// Unit Test 4: Full-associative cache (associativity = size) never evicts on collision
function testFullAssociative(): void {
    const cache = new Cache(4, 64, 4); // fully associative
    const attackerAddrs = [0, 64, 128, 192];
    const secretAddr = 256; // maps to same set (only one set)

    const sim = new PrimeProbeSimulator(cache, secretAddr, attackerAddrs);
    const detected = sim.runAttack();
    // In a fully associative cache with enough lines, secret should not evict attacker lines
    assert(!detected, "Full-associative cache should not cause eviction");
}

// Run all tests
function runAllTests(): void {
    testCacheLRU();
    testPrimeProbeDetectsCollision();
    testPrimeProbeNoCollision();
    testFullAssociative();
    console.log("All tests passed.");
}

// Entry point
runAllTests();

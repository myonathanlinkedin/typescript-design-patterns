import { aggregate, localUpdate, simulateClient } from './engine';
import { assert } from 'assert';

// Helper to compare two models with tolerance
function modelsAlmostEqual(a: number[], b: number[], epsilon = 1e-6): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i] - b[i]) > epsilon) return false;
  }
  return true;
}

// Test 1: Single client aggregation
(() => {
  const client = { model: [1, 2, 3], numSamples: 10 };
  const result = aggregate([client]);
  assert.deepStrictEqual(result.model, client.model);
  assert.strictEqual(result.totalSamples, 10);
})();

// Test 2: Two clients with different sample counts
(() => {
  const clientA = { model: [1, 1, 1], numSamples: 10 };
  const clientB = { model: [3, 3, 3], numSamples: 30 };
  const result = aggregate([clientA, clientB]);
  const expected = [2, 2, 2]; // Weighted average: (1*10 + 3*30)/40 = 2
  assert(modelsAlmostEqual(result.model, expected));
  assert.strictEqual(result.totalSamples, 40);
})();

// Test 3: Client with zero samples should be ignored
(() => {
  const clientA = { model: [1, 1, 1], numSamples: 0 };
  const clientB = { model: [3, 3, 3], numSamples: 30 };
  const result = aggregate([clientA, clientB]);
  assert(modelsAlmostEqual(result.model, clientB.model));
  assert.strictEqual(result.totalSamples, 30);
})();

// Test 4: No clients
(() => {
  const result = aggregate([]);
  assert.deepStrictEqual(result.model, []);
  assert.strictEqual(result.totalSamples, 0);
})();

// Test 5: Mismatched model dimensions should throw
(() => {
  const clientA = { model: [1, 1], numSamples: 10 };
  const clientB = { model: [3, 3, 3], numSamples: 30 };
  assert.throws(() => aggregate([clientA, clientB]), /dimensionality/);
})();

// Test 6: Local update correctness
(() => {
  const initial = [0, 0, 0];
  const gradients = [1, -2, 3];
  const lr = 0.1;
  const updated = localUpdate(initial, gradients, lr);
  const expected = [-0.1, 0.2, -0.3];
  assert(modelsAlmostEqual(updated, expected));
})();

// Test 7: simulateClient returns correct structure
(() => {
  const initial = [0, 0];
  const gradients = [1, 1];
  const lr = 0.5;
  const numSamples = 5;
  const client = simulateClient(initial, numSamples, lr, gradients);
  assert.deepStrictEqual(client.model, [-0.5, -0.5]);
  assert.strictEqual(client.numSamples, numSamples);
})();

// Demo: Federated Averaging with three simulated clients
(() => {
  const globalModel: number[] = [0, 0, 0];
  const clients = [
    simulateClient(globalModel, 10, 0.1, [1, 0, -1]),
    simulateClient(globalModel, 20, 0.1, [0, 2, 0]),
    simulateClient(globalModel, 30, 0.1, [-1, 0, 1]),
  ];
  const aggregated = aggregate(clients);
  console.log('Aggregated model:', aggregated.model);
  console.log('Total samples:', aggregated.totalSamples);
})();

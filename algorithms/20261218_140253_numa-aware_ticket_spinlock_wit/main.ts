import { TicketSpinlock } from './core';
import * as assert from 'assert';

async function testBasicLockUnlock() {
  const lock = new TicketSpinlock();
  let flag = false;
  await lock.lock();
  flag = true;
  lock.unlock();
  assert.strictEqual(flag, true, 'Flag should be true after lock');
}

async function testMutualExclusion() {
  const lock = new TicketSpinlock();
  let counter = 0;
  const incrementsPerTask = 100;
  const taskCount = 10;
  const tasks = Array.from({ length: taskCount }, () => (async () => {
    for (let i = 0; i < incrementsPerTask; i++) {
      await lock.lock();
      counter++;
      lock.unlock();
    }
  })());
  await Promise.all(tasks);
  assert.strictEqual(counter, incrementsPerTask * taskCount, 'Counter should equal total increments');
}

async function testFairness() {
  const lock = new TicketSpinlock();
  const order: number[] = [];
  const tasks = Array.from({ length: 5 }, (_, i) => (async () => {
    await lock.lock();
    order.push(i);
    lock.unlock();
  })());
  await Promise.all(tasks);
  assert.deepStrictEqual(order, [0, 1, 2, 3, 4], 'Order should be fair');
}

async function runTests() {
  await testBasicLockUnlock();
  await testMutualExclusion();
  await testFairness();
  console.log('All tests passed.');
}

runTests().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});

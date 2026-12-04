import { Image, DiffusionParams, DiffusionResult } from './types';
import { RNG, forwardDiffusion, reverseDiffusion, sobelFilter } from './engine';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function arraysAlmostEqual(a: Image, b: Image, epsilon = 1e-6): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].length !== b[i].length) return false;
    for (let j = 0; j < a[i].length; j++) {
      if (Math.abs(a[i][j] - b[i][j]) > epsilon) return false;
    }
  }
  return true;
}

// Test 1: Forward and reverse diffusion recover original image
(function testForwardReverse() {
  const image: Image = [
    [10, 20, 30],
    [40, 50, 60],
    [70, 80, 90],
  ];
  const params: DiffusionParams = {
    steps: 3,
    betas: [0.1, 0.2, 0.3],
  };
  const rng = new RNG(12345);
  const result: DiffusionResult = forwardDiffusion(image, params, rng);
  const recovered: Image = reverseDiffusion(result, params);
  assert(
    arraysAlmostEqual(image, recovered, 1e-4),
    'Recovered image does not match original'
  );
})();

// Test 2: Adding noise changes image
(function testNoiseAddsChange() {
  const image: Image = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const params: DiffusionParams = {
    steps: 1,
    betas: [0.5],
  };
  const rng = new RNG(67890);
  const result: DiffusionResult = forwardDiffusion(image, params, rng);
  const noisy = result.noisyImages[1];
  assert(
    !arraysAlmostEqual(image, noisy, 1e-6),
    'Noisy image should differ from original'
  );
})();

// Test 3: Sobel filter detects edge
(function testSobel() {
  const image: Image = [
    [0, 0, 0, 0],
    [0, 255, 255, 0],
    [0, 255, 255, 0],
    [0, 0, 0, 0],
  ];
  const edge = sobelFilter(image);
  const nonZeroCount = edge.flat().filter(v => v > 0).length;
  assert(nonZeroCount > 0, 'Sobel filter should detect edges');
})();

// Test 4: Empty image throws error
(function testEmptyImage() {
  const image: Image = [];
  const params: DiffusionParams = {
    steps: 1,
    betas: [0.5],
  };
  const rng = new RNG(111);
  let errorCaught = false;
  try {
    forwardDiffusion(image, params, rng);
  } catch (e) {
    errorCaught = true;
  }
  assert(errorCaught, 'Empty image should throw error');
})();

// Test 5: Betas out of range throws error
(function testInvalidBetas() {
  const image: Image = [
    [1, 2],
    [3, 4],
  ];
  const params: DiffusionParams = {
    steps: 1,
    betas: [1.5],
  };
  const rng = new RNG(222);
  let errorCaught = false;
  try {
    forwardDiffusion(image, params, rng);
  } catch (e) {
    errorCaught = true;
  }
  assert(errorCaught, 'Invalid betas should throw error');
})();

console.log('All tests passed.');

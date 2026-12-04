import { Image, DiffusionParams, DiffusionResult } from './types';

class RNG {
  private seed: number;
  constructor(seed: number) {
    this.seed = seed >>> 0;
  }
  next(): number {
    this.seed = (this.seed * 1664525 + 1013904223) % 4294967296;
    return this.seed / 4294967296;
  }
}

function randn(rng: RNG): number {
  let u = 0, v = 0;
  while (u === 0) u = rng.next();
  while (v === 0) v = rng.next();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function generateNoise(shape: [number, number], sigma: number, rng: RNG): Image {
  const [rows, cols] = shape;
  const noise: Image = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      noise[i][j] = randn(rng) * sigma;
    }
  }
  return noise;
}

function forwardDiffusion(image: Image, params: DiffusionParams, rng: RNG): DiffusionResult {
  const { steps, betas } = params;
  if (steps !== betas.length) {
    throw new Error('steps must equal betas length');
  }
  const rows = image.length;
  if (rows === 0) throw new Error('image has zero rows');
  const cols = image[0].length;
  if (cols === 0) throw new Error('image has zero columns');
  for (const b of betas) {
    if (b <= 0 || b >= 1) {
      throw new Error('betas must be in (0,1)');
    }
  }
  const noisyImages: Image[] = [];
  const noises: Image[] = [];
  let prev = image.map(row => row.slice());
  noisyImages.push(prev);
  for (let t = 0; t < steps; t++) {
    const beta = betas[t];
    const sqrtOneMinusBeta = Math.sqrt(1 - beta);
    const sqrtBeta = Math.sqrt(beta);
    const noise = generateNoise([rows, cols], 1, rng);
    const curr: Image = Array.from({ length: rows }, () => Array(cols).fill(0));
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        curr[i][j] = sqrtOneMinusBeta * prev[i][j] + sqrtBeta * noise[i][j];
      }
    }
    noisyImages.push(curr);
    noises.push(noise);
    prev = curr;
  }
  return { noisyImages, noises };
}

function reverseDiffusion(result: DiffusionResult, params: DiffusionParams): Image {
  const { steps, betas } = params;
  const { noisyImages, noises } = result;
  if (steps !== betas.length) {
    throw new Error('steps must equal betas length');
  }
  if (noisyImages.length !== steps + 1) {
    throw new Error('noisyImages length mismatch');
  }
  const rows = noisyImages[0].length;
  const cols = noisyImages[0][0].length;
  let curr = noisyImages[steps].map(row => row.slice());
  for (let t = steps - 1; t >= 0; t--) {
    const beta = betas[t];
    const sqrtOneMinusBeta = Math.sqrt(1 - beta);
    const sqrtBeta = Math.sqrt(beta);
    const noise = noises[t];
    const prev: Image = Array.from({ length: rows }, () => Array(cols).fill(0));
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        prev[i][j] = (curr[i][j] - sqrtBeta * noise[i][j]) / sqrtOneMinusBeta;
      }
    }
    curr = prev;
  }
  return curr;
}

function sobelFilter(image: Image): Image {
  const rows = image.length;
  if (rows === 0) throw new Error('image has zero rows');
  const cols = image[0].length;
  if (cols === 0) throw new Error('image has zero columns');
  const gxKernel = [
    [-1, 0, 1],
    [-2, 0, 2],
    [-1, 0, 1],
  ];
  const gyKernel = [
    [-1, -2, -1],
    [0, 0, 0],
    [1, 2, 1],
  ];
  const output: Image = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (let i = 1; i < rows - 1; i++) {
    for (let j = 1; j < cols - 1; j++) {
      let gx = 0;
      let gy = 0;
      for (let ki = -1; ki <= 1; ki++) {
        for (let kj = -1; kj <= 1; kj++) {
          const val = image[i + ki][j + kj];
          gx += gxKernel[ki + 1][kj + 1] * val;
          gy += gyKernel[ki + 1][kj + 1] * val;
        }
      }
      const magnitude = Math.sqrt(gx * gx + gy * gy);
      output[i][j] = clamp(magnitude, 0, 255);
    }
  }
  return output;
}

export { RNG, forwardDiffusion, reverseDiffusion, sobelFilter };

export type Image = number[][];

/**
 * Simple deterministic pseudo‑random number generator (PRNG).
 * Uses the Mulberry32 algorithm; seed must be a 32‑bit integer.
 */
export class PRNG {
    private state: number;
    constructor(seed: number) {
        this.state = seed >>> 0;
    }
    /** Returns a float in [0, 1). */
    next(): number {
        let t = this.state += 0x6D2B79F5;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    /** Returns a standard normal (mean 0, std 1) using Box‑Muller. */
    nextGaussian(): number {
        const u1 = this.next() || Number.EPSILON;
        const u2 = this.next();
        return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    }
}

/**
 * DiffusionProbabilisticModel implements a toy diffusion process on a 2‑D image.
 * It is deliberately simple, deterministic, and suitable for unit testing.
 *
 * The forward process adds isotropic Gaussian noise with variance schedule β_t.
 * The reverse process approximates denoising by applying a Gaussian blur kernel.
 */
export class DiffusionProbabilisticModel {
    /** Number of diffusion timesteps. */
    readonly timesteps: number;
    /** Noise variance schedule β_t (length = timesteps). */
    readonly betas: number[];
    /** Pre‑computed α_t = 1 - β_t and cumulative product \bar{α}_t. */
    private readonly alphas: number[];
    private readonly alphasBar: number[];
    /** PRNG for deterministic noise generation. */
    private readonly rng: PRNG;

    constructor(timesteps: number = 10, betaStart: number = 0.01, betaEnd: number = 0.2, seed: number = 42) {
        if (timesteps <= 0) throw new Error('timesteps must be positive');
        this.timesteps = timesteps;
        // Linear schedule for β_t.
        this.betas = Array.from({ length: timesteps }, (_, i) =>
            betaStart + (betaEnd - betaStart) * i / (timesteps - 1)
        );
        this.alphas = this.betas.map(b => 1 - b);
        this.alphasBar = this.alphas.reduce<number[]>((acc, a, i) => {
            const prev = i === 0 ? 1 : acc[i - 1];
            acc.push(prev * a);
            return acc;
        }, []);
        this.rng = new PRNG(seed);
    }

    /** Adds Gaussian noise to an image according to timestep t (0‑based). */
    addNoise(image: Image, t: number): Image {
        if (t < 0 || t >= this.timesteps) throw new Error('t out of range');
        const sqrtBeta = Math.sqrt(this.betas[t]);
        const height = image.length;
        const width = height ? image[0].length : 0;
        const noisy: Image = Array.from({ length: height }, () => Array(width).fill(0));
        for (let i = 0; i < height; ++i) {
            for (let j = 0; j < width; ++j) {
                const noise = sqrtBeta * this.rng.nextGaussian();
                noisy[i][j] = image[i][j] + noise;
            }
        }
        return noisy;
    }

    /** Applies a single denoising step (reverse diffusion) at timestep t. */
    denoiseStep(noisy: Image, t: number): Image {
        if (t < 0 || t >= this.timesteps) throw new Error('t out of range');
        // Simple Gaussian blur kernel (3×3) with fixed sigma.
        const kernel = [
            [1 / 16, 2 / 16, 1 / 16],
            [2 / 16, 4 / 16, 2 / 16],
            [1 / 16, 2 / 16, 1 / 16],
        ];
        const height = noisy.length;
        const width = height ? noisy[0].length : 0;
        const denoised: Image = Array.from({ length: height }, () => Array(width).fill(0));
        for (let i = 0; i < height; ++i) {
            for (let j = 0; j < width; ++j) {
                let acc = 0;
                for (let ki = -1; ki <= 1; ++ki) {
                    for (let kj = -1; kj <= 1; ++kj) {
                        const ii = i + ki;
                        const jj = j + kj;
                        if (ii >= 0 && ii < height && jj >= 0 && jj < width) {
                            acc += noisy[ii][jj] * kernel[ki + 1][kj + 1];
                        }
                    }
                }
                // Simple reverse‑diffusion correction term.
                const alphaBar = this.alphasBar[t];
                denoised[i][j] = (noisy[i][j] - Math.sqrt(1 - alphaBar) * 0) / Math.sqrt(alphaBar);
                // Blend with blur to stabilise.
                denoised[i][j] = 0.5 * denoised[i][j] + 0.5 * acc;
            }
        }
        return denoised;
    }

    /** Runs the full reverse diffusion chain, returning a cleaned image. */
    sample(noisy: Image): Image {
        let cur = noisy;
        for (let t = this.timesteps - 1; t >= 0; --t) {
            cur = this.denoiseStep(cur, t);
        }
        return cur;
    }

    /**
     * Extracts a binary sketch from an image.
     * The method first runs reverse diffusion, then thresholds at the mean intensity.
     */
    extractSketch(image: Image): Image {
        const cleaned = this.sample(image);
        const flat = cleaned.flat();
        const mean = flat.reduce((s, v) => s + v, 0) / flat.length;
        return cleaned.map(row => row.map(v => (v >= mean ? 1 : 0)));
    }

    /** Utility: deep copy of an image (pure function). */
    static clone(image: Image): Image {
        return image.map(row => row.slice());
    }
}

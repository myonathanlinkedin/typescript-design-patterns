import { DiffusionProbabilisticModel, Image } from "./core.ts";

/** Simple assertion helper. Throws on failure. */
function assert(condition: boolean, message: string): void {
    if (!condition) throw new Error(`Assertion failed: ${message}`);
}

/** Compute variance of an image. */
function variance(img: Image): number {
    const flat = img.flat();
    const mean = flat.reduce((s, v) => s + v, 0) / flat.length;
    return flat.reduce((s, v) => s + (v - mean) ** 2, 0) / flat.length;
}

/** Unit tests for DiffusionProbabilisticModel. */
function runTests(): void {
    // Test 1: deterministic noise addition.
    const model = new DiffusionProbabilisticModel(5, 0.05, 0.05, 12345);
    const img: Image = [
        [0, 0],
        [0, 0],
    ];
    const noisy0 = model.addNoise(img, 0);
    const noisy0b = model.addNoise(img, 0);
    assert(JSON.stringify(noisy0) === JSON.stringify(noisy0b), "Noise must be deterministic per seed");

    // Test 2: variance grows with timestep.
    const var0 = variance(noisy0);
    const noisy4 = model.addNoise(img, 4);
    const var4 = variance(noisy4);
    assert(var4 > var0, "Variance should increase with later timesteps");

    // Test 3: denoise reduces variance (approximate check).
    const denoised = model.denoiseStep(noisy4, 4);
    const varDen = variance(denoised);
    assert(varDen < var4, "Denoising step should reduce variance");

    // Test 4: full reverse diffusion returns near‑original for zero image.
    const recovered = model.sample(noisy4);
    const maxAbs = Math.max(...recovered.flat().map(v => Math.abs(v)));
    assert(maxAbs < 0.5, "Recovered zero image should be close to zero");

    // Test 5: sketch extraction yields binary mask.
    const sketchImg: Image = [
        [0.1, 0.9],
        [0.4, 0.6],
    ];
    const sketch = model.extractSketch(sketchImg);
    const flatSketch = sketch.flat();
    assert(flatSketch.every(v => v === 0 || v === 1), "Sketch must be binary");
    const sum = flatSketch.reduce((s, v) => s + v, 0);
    assert(sum > 0 && sum < flatSketch.length, "Sketch should contain both 0 and 1");

    // Edge case: empty image.
    const empty: Image = [];
    const emptyNoisy = model.addNoise(empty, 0);
    assert(emptyNoisy.length === 0, "Empty image should stay empty after noise");
    const emptySketch = model.extractSketch(empty);
    assert(emptySketch.length === 0, "Empty image sketch should be empty");

    console.log("All tests passed.");
}

/** Simple benchmark to demonstrate deterministic runtime. */
function benchmark(): void {
    const size = 64;
    const img: Image = Array.from({ length: size }, () =>
        Array.from({ length: size }, () => Math.random())
    );
    const model = new DiffusionProbabilisticModel(8, 0.02, 0.1, 777);
    const noisy = model.addNoise(img, 7);
    const start = Date.now();
    const sketch = model.extractSketch(noisy);
    const elapsed = Date.now() - start;
    console.log(`Benchmark: ${size}×${size} image processed in ${elapsed} ms`);
    // Verify output shape.
    assert(sketch.length === size && sketch[0].length === size, "Sketch dimensions must match input");
}

/** Entry point. */
function main(): void {
    runTests();
    benchmark();
}

main();

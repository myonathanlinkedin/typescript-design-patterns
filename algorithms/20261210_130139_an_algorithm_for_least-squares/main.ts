import {
    ModelFunction,
    levenbergMarquardt,
} from "./core.ts";

/* ---------- Helper to generate synthetic data ---------- */
function generateData(
    model: ModelFunction,
    trueParams: number[],
    xs: number[],
    noiseStd: number,
    rng: () => number
): number[] {
    return xs.map((x) => {
        const clean = model(trueParams, x);
        const noise = rng() * noiseStd;
        return clean + noise;
    });
}

/* ---------- Simple pseudo‑random generator (deterministic) ---------- */
function mulberry32(a: number): () => number {
    return function () {
        let t = (a += 0x6d2b79f5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/* ---------- Unit tests ---------- */
function assertClose(actual: number, expected: number, tol: number, msg: string) {
    if (Math.abs(actual - expected) > tol) {
        throw new Error(`Assertion failed: ${msg}. Expected ${expected}, got ${actual}`);
    }
}

function testExponentialDecay() {
    const model: ModelFunction = (p, x) => p[0] * Math.exp(p[1] * x);
    const trueParams = [2.5, -0.8];
    const xs = Array.from({ length: 20 }, (_, i) => i * 0.5);
    const rng = mulberry32(12345);
    const ys = generateData(model, trueParams, xs, 0.02, rng);

    const init = [1.0, -0.5];
    const result = levenbergMarquardt(model, xs, ys, init, {
        maxIter: 200,
        tolParam: 1e-10,
        tolRes: 1e-10,
    });

    if (!result.converged) throw new Error("Exponential test did not converge");
    assertClose(result.params[0], trueParams[0], 5e-2, "a coefficient");
    assertClose(result.params[1], trueParams[1], 5e-2, "b exponent");
    console.log("Exponential decay test passed:", result.params);
}

function testLinearModel() {
    const model: ModelFunction = (p, x) => p[0] * x + p[1];
    const trueParams = [3.7, -1.2];
    const xs = Array.from({ length: 15 }, (_, i) => -2 + i * 0.3);
    const rng = mulberry32(98765);
    const ys = generateData(model, trueParams, xs, 0.001, rng);

    const init = [0, 0];
    const result = levenbergMarquardt(model, xs, ys, init, {
        maxIter: 100,
        tolParam: 1e-12,
        tolRes: 1e-12,
    });

    if (!result.converged) throw new Error("Linear test did not converge");
    assertClose(result.params[0], trueParams[0], 1e-3, "slope");
    assertClose(result.params[1], trueParams[1], 1e-3, "intercept");
    console.log("Linear model test passed:", result.params);
}

/* ---------- Execute tests ---------- */
function runAll() {
    console.log("Running Nonlinear Least‑Squares verification suite...");
    testExponentialDecay();
    testLinearModel();
    console.log("All tests succeeded.");
}

runAll();

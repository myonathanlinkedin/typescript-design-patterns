import { LinearRegression, DataPoint } from './core';

// Simple assertion utility
function assert(condition: boolean, message?: string): void {
    if (!condition) {
        throw new Error(message ?? 'Assertion failed');
    }
}

// Approximate equality for floating point numbers
function approxEqual(a: number, b: number, epsilon = 1e-9): boolean {
    return Math.abs(a - b) <= epsilon;
}

// Unit Test Suite
function runTests(): void {
    // Test 1: Perfect linear data y = 2x + 3
    const points1: DataPoint[] = [
        { x: -2, y: -1 },
        { x: -1, y: 1 },
        { x: 0, y: 3 },
        { x: 1, y: 5 },
        { x: 2, y: 7 },
    ];
    const lr1 = new LinearRegression();
    lr1.fit(points1);
    const coeff1 = lr1.getCoefficients();
    assert(approxEqual(coeff1.slope, 2), `Expected slope 2, got ${coeff1.slope}`);
    assert(approxEqual(coeff1.intercept, 3), `Expected intercept 3, got ${coeff1.intercept}`);

    // Predict a few values
    assert(approxEqual(lr1.predict(10), 23), `Predict(10) should be 23`);
    assert(approxEqual(lr1.predict(-5), -7), `Predict(-5) should be -7`);

    // Test 2: Incremental update matches batch fit
    const points2: DataPoint[] = [];
    for (let i = 0; i < 100; i++) {
        const x = Math.random() * 20 - 10;
        const y = 4.5 * x - 2.3 + (Math.random() - 0.5) * 0.01; // small noise
        points2.push({ x, y });
    }
    const lrBatch = new LinearRegression();
    lrBatch.fit(points2);
    const coeffBatch = lrBatch.getCoefficients();

    const lrInc = new LinearRegression();
    for (const pt of points2) {
        lrInc.update(pt.x, pt.y);
    }
    const coeffInc = lrInc.getCoefficients();

    assert(approxEqual(coeffBatch.slope, coeffInc.slope, 1e-6), 'Batch vs incremental slope mismatch');
    assert(approxEqual(coeffBatch.intercept, coeffInc.intercept, 1e-6), 'Batch vs incremental intercept mismatch');

    // Test 3: Edge case – single data point
    const single: DataPoint[] = [{ x: 5, y: 12 }];
    const lrSingle = new LinearRegression();
    lrSingle.fit(single);
    const coeffSingle = lrSingle.getCoefficients();
    assert(coeffSingle.slope === 0, 'Slope should be 0 for single point');
    assert(approxEqual(coeffSingle.intercept, 12), 'Intercept should equal y of the single point');

    // Test 4: Empty data should throw
    const lrEmpty = new LinearRegression();
    let threw = false;
    try {
        lrEmpty.fit([]);
    } catch (e) {
        threw = true;
    }
    assert(threw, 'Fitting empty data must throw');

    // Test 5: Zero variance in x should throw
    const zeroVar: DataPoint[] = [
        { x: 1, y: 2 },
        { x: 1, y: 3 },
        { x: 1, y: 4 },
    ];
    const lrZeroVar = new LinearRegression();
    threw = false;
    try {
        lrZeroVar.fit(zeroVar);
    } catch (e) {
        threw = true;
    }
    assert(threw, 'Zero variance in x must cause an error');

    console.log('All unit tests passed.');
}

// Simple benchmark (non‑rigorous, for demonstration)
function runBenchmark(): void {
    const N = 1_000_000;
    const data: DataPoint[] = new Array(N);
    for (let i = 0; i < N; i++) {
        const x = i * 0.001;
        const y = 3.14 * x + 2.71 + (Math.random() - 0.5) * 0.001;
        data[i] = { x, y };
    }

    console.time('Batch fit');
    const lr = new LinearRegression();
    lr.fit(data);
    console.timeEnd('Batch fit');

    const coeff = lr.getCoefficients();
    console.log(`Estimated slope: ${coeff.slope.toFixed(5)}, intercept: ${coeff.intercept.toFixed(5)}`);
}

// Entry point
function main(): void {
    runTests();
    runBenchmark();
}

main();

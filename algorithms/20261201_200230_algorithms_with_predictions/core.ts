export interface DataPoint {
    x: number;
    y: number;
}

/**
 * LinearRegression implements ordinary least squares fitting for a simple
 * linear model y = slope * x + intercept.
 *
 * The implementation maintains sufficient statistics to allow both batch
 * fitting and incremental updates in O(1) time per point.
 *
 * Invariants:
 * - n >= 0 (number of observations)
 * - sumX, sumY, sumXX, sumXY are accurate aggregates of the data seen.
 * - When n > 1 and variance of x is non‑zero, slope and intercept are defined.
 */
export class LinearRegression {
    private n: number = 0;
    private sumX: number = 0;
    private sumY: number = 0;
    private sumXX: number = 0;
    private sumXY: number = 0;

    private _slope: number | null = null;
    private _intercept: number | null = null;
    private dirty: boolean = true; // true when coefficients need recomputation

    /**
     * Fit the model to a batch of data points.
     * @param data Array of {x, y} pairs.
     * @throws Error if data is empty or all x values are identical.
     */
    public fit(data: DataPoint[]): void {
        this.reset();
        for (const pt of data) {
            this.update(pt.x, pt.y);
        }
        // After processing all points, coefficients are ready.
        this.recomputeIfNeeded();
    }

    /**
     * Predict the y value for a given x using the current model.
     * @param x Input value.
     * @returns Predicted y.
     * @throws Error if the model has not been fitted yet.
     */
    public predict(x: number): number {
        this.recomputeIfNeeded();
        if (this._slope === null || this._intercept === null) {
            throw new Error('Model coefficients are undefined. Fit the model first.');
        }
        return this._slope * x + this._intercept;
    }

    /**
     * Incrementally incorporate a new observation.
     * @param x Input value.
     * @param y Observed output.
     */
    public update(x: number, y: number): void {
        this.n += 1;
        this.sumX += x;
        this.sumY += y;
        this.sumXX += x * x;
        this.sumXY += x * y;
        this.dirty = true;
    }

    /**
     * Retrieve the current slope and intercept.
     * @returns Object containing slope and intercept.
     * @throws Error if coefficients are undefined.
     */
    public getCoefficients(): { slope: number; intercept: number } {
        this.recomputeIfNeeded();
        if (this._slope === null || this._intercept === null) {
            throw new Error('Coefficients are undefined. Fit the model first.');
        }
        return { slope: this._slope, intercept: this._intercept };
    }

    /**
     * Reset the model to its initial empty state.
     */
    public reset(): void {
        this.n = 0;
        this.sumX = 0;
        this.sumY = 0;
        this.sumXX = 0;
        this.sumXY = 0;
        this._slope = null;
        this._intercept = null;
        this.dirty = false;
    }

    /**
     * Internal helper to recompute slope and intercept if the data changed.
     */
    private recomputeIfNeeded(): void {
        if (!this.dirty) {
            return;
        }
        if (this.n === 0) {
            throw new Error('No data to compute coefficients.');
        }
        if (this.n === 1) {
            // With a single point, the line is undefined; we treat slope as 0.
            this._slope = 0;
            this._intercept = this.sumY;
            this.dirty = false;
            return;
        }
        const denominator = this.n * this.sumXX - this.sumX * this.sumX;
        if (Math.abs(denominator) < Number.EPSILON) {
            throw new Error('Variance of x is zero; cannot compute unique slope.');
        }
        this._slope = (this.n * this.sumXY - this.sumX * this.sumY) / denominator;
        this._intercept = (this.sumY - this._slope * this.sumX) / this.n;
        this.dirty = false;
    }
}

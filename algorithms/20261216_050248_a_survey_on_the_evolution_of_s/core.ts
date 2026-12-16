export interface StreamEvent<T> {
    /** Unix epoch milliseconds */
    timestamp: number;
    value: T;
}

/**
 * SlidingWindowAggregator maintains a time‑based sliding window over a stream of numeric events.
 * It provides O(1) amortized updates for count and sum, and O(k) worst‑case for min/max
 * where k is the number of evicted events that equal the current extremum.
 *
 * Time Complexity:
 *   add(event)      : O(1) amortized, O(k) when min/max need recomputation
 *   getCount()      : O(1)
 *   getSum()        : O(1)
 *   getAverage()    : O(1)
 *   getMin()/getMax(): O(1) average, O(k) on eviction of extremum
 *
 * Space Complexity: O(n) where n is the number of events currently inside the window.
 */
export class SlidingWindowAggregator {
    private readonly windowSizeMs: number;
    private readonly events: StreamEvent<number>[] = [];

    private sum: number = 0;
    private count: number = 0;
    private min: number | null = null;
    private max: number | null = null;

    /**
     * @param windowSizeMs Size of the sliding window in milliseconds.
     */
    constructor(windowSizeMs: number) {
        if (windowSizeMs <= 0) {
            throw new Error('windowSizeMs must be positive');
        }
        this.windowSizeMs = windowSizeMs;
    }

    /**
     * Adds a new event to the window. Events must be added in non‑decreasing timestamp order.
     * @param event The stream event to add.
     */
    add(event: StreamEvent<number>): void {
        if (this.events.length > 0 && event.timestamp < this.events[this.events.length - 1].timestamp) {
            throw new Error('Events must be added in non‑decreasing timestamp order');
        }
        this.events.push(event);
        this.sum += event.value;
        this.count += 1;
        this.min = this.min === null ? event.value : Math.min(this.min, event.value);
        this.max = this.max === null ? event.value : Math.max(this.max, event.value);
        this.evictOld(event.timestamp);
    }

    /** Returns the number of events currently inside the window. */
    getCount(): number {
        return this.count;
    }

    /** Returns the sum of values of events inside the window. */
    getSum(): number {
        return this.sum;
    }

    /** Returns the arithmetic mean of values inside the window. Returns NaN for empty window. */
    getAverage(): number {
        return this.count === 0 ? NaN : this.sum / this.count;
    }

    /** Returns the minimum value inside the window, or null if empty. */
    getMin(): number | null {
        return this.min;
    }

    /** Returns the maximum value inside the window, or null if empty. */
    getMax(): number | null {
        return this.max;
    }

    /** Returns the configured window size in milliseconds. */
    getWindowSize(): number {
        return this.windowSizeMs;
    }

    /** Internal: evicts events older than (currentTimestamp - windowSizeMs). */
    private evictOld(currentTimestamp: number): void {
        const expiration = currentTimestamp - this.windowSizeMs;
        while (this.events.length > 0 && this.events[0].timestamp < expiration) {
            const evicted = this.events.shift()!;
            this.sum -= evicted.value;
            this.count -= 1;

            // Recompute min/max only if necessary
            if (this.min !== null && evicted.value === this.min) {
                this.min = this.recomputeMin();
            }
            if (this.max !== null && evicted.value === this.max) {
                this.max = this.recomputeMax();
            }
        }

        // If window became empty, reset min/max to null
        if (this.count === 0) {
            this.min = null;
            this.max = null;
        }
    }

    private recomputeMin(): number | null {
        if (this.events.length === 0) return null;
        let m = this.events[0].value;
        for (let i = 1; i < this.events.length; i++) {
            if (this.events[i].value < m) m = this.events[i].value;
        }
        return m;
    }

    private recomputeMax(): number | null {
        if (this.events.length === 0) return null;
        let m = this.events[0].value;
        for (let i = 1; i < this.events.length; i++) {
            if (this.events[i].value > m) m = this.events[i].value;
        }
        return m;
    }
}

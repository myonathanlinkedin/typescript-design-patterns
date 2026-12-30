export function floatToShortestString(value: number): string {
    // Handle special IEEE‑754 cases explicitly.
    if (Number.isNaN(value)) {
        return "NaN";
    }
    if (!Number.isFinite(value)) {
        return value > 0 ? "Infinity" : "-Infinity";
    }
    // Preserve negative zero sign; JavaScript's toString collapses it to "0".
    if (Object.is(value, -0)) {
        return "-0";
    }
    // The built‑in toString for Number already yields the shortest
    // decimal representation that round‑trips in ECMAScript.
    return value.toString();
}

/**
 * Convert a Float64Array (vector lane) to an array of shortest decimal strings.
 * The conversion is pure and deterministic.
 *
 * @param arr - Input Float64Array.
 * @returns Array of strings, each the shortest decimal representation of the corresponding element.
 */
export function convertFloatArray(arr: Float64Array): string[] {
    const result: string[] = new Array(arr.length);
    for (let i = 0; i < arr.length; ++i) {
        result[i] = floatToShortestString(arr[i]);
    }
    return result;
}

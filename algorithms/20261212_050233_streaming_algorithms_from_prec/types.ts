export type Item = string;

export interface PrecisionSamplingSketchOptions {
  /** Number of precision levels (higher => better accuracy, higher memory) */
  levels: number;
  /** Optional seed for deterministic random sampling */
  seed?: number;
}

export interface PrecisionSamplingSketch {
  /** Process an incoming item from the stream */
  add(item: Item): void;
  /** Estimate the frequency of a given item */
  estimate(item: Item): number;
  /** Return items whose estimated frequency exceeds the threshold */
  getHeavyHitters(threshold: number): Item[];
}

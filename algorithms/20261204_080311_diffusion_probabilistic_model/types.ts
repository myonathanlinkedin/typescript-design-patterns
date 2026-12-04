export type Image = number[][];
export interface DiffusionParams {
  steps: number;
  betas: number[];
}
export interface DiffusionResult {
  noisyImages: Image[];
  noises: Image[];
}

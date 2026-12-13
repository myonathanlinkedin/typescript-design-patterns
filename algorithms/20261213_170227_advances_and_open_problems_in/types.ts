export type Model = number[];

export interface ClientUpdate {
  /** The updated model parameters from a client. */
  model: Model;
  /** Number of training samples used by the client. */
  numSamples: number;
}

export interface AggregatedResult {
  /** The federated averaged model. */
  model: Model;
  /** Sum of all client sample counts. */
  totalSamples: number;
}

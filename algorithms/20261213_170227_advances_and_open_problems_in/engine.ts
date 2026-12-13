import { Model, ClientUpdate, AggregatedResult } from './types';

/**
 * Performs Federated Averaging (FedAvg) over a set of client updates.
 *
 * @param clientUpdates Array of client updates containing model parameters and sample counts.
 * @returns AggregatedResult containing the weighted average model and total sample count.
 *
 * @throws Error if any client model has a different dimensionality.
 */
export function aggregate(clientUpdates: ClientUpdate[]): AggregatedResult {
  if (clientUpdates.length === 0) {
    return { model: [], totalSamples: 0 };
  }

  const modelLength = clientUpdates[0].model.length;
  let totalSamples = 0;
  const weightedSums: number[] = new Array(modelLength).fill(0);

  for (const update of clientUpdates) {
    if (update.model.length !== modelLength) {
      throw new Error('All client models must have the same dimensionality.');
    }
    if (update.numSamples < 0) {
      throw new Error('Client sample count cannot be negative.');
    }
    if (update.numSamples === 0) {
      continue; // Skip clients with no data
    }
    totalSamples += update.numSamples;
    for (let i = 0; i < modelLength; i++) {
      weightedSums[i] += update.model[i] * update.numSamples;
    }
  }

  if (totalSamples === 0) {
    return { model: new Array(modelLength).fill(0), totalSamples: 0 };
  }

  const averagedModel: Model = weightedSums.map((sum) => sum / totalSamples);
  return { model: averagedModel, totalSamples };
}

/**
 * Simulates a local training step on a client using simple gradient descent.
 *
 * @param initialModel The starting model parameters.
 * @param gradients The gradient vector computed on the client's data.
 * @param learningRate The learning rate for the update.
 * @returns The updated model after applying the gradient step.
 *
 * @throws Error if the gradient vector length does not match the model length.
 */
export function localUpdate(
  initialModel: Model,
  gradients: number[],
  learningRate: number
): Model {
  if (initialModel.length !== gradients.length) {
    throw new Error('Gradient length must match model dimensionality.');
  }
  const updated: Model = new Array(initialModel.length);
  for (let i = 0; i < initialModel.length; i++) {
    updated[i] = initialModel[i] - learningRate * gradients[i];
  }
  return updated;
}

/**
 * Convenience wrapper that simulates a client performing a local update and
 * returns the resulting ClientUpdate object.
 *
 * @param initialModel The starting global model.
 * @param numSamples Number of training samples on the client.
 * @param learningRate Learning rate for the local update.
 * @param gradients Gradient vector computed on the client's data.
 * @returns ClientUpdate containing the updated model and sample count.
 */
export function simulateClient(
  initialModel: Model,
  numSamples: number,
  learningRate: number,
  gradients: number[]
): ClientUpdate {
  const updatedModel = localUpdate(initialModel, gradients, learningRate);
  return { model: updatedModel, numSamples };
}

import type { ModelDiagnostics } from '@/types';

/**
 * Reported diagnostics for the synthetic churn and segmentation models.
 *
 * These are the figures produced by the offline training run on the synthetic
 * 5,000-customer dataset. They describe how the model behaves *on synthetic
 * data* and say nothing about how it would behave on CasaVida's real customers.
 */
export const MODEL_DIAGNOSTICS: ModelDiagnostics = {
  auc: 0.874,
  accuracy: 0.8336,
  precision: 0.3031,
  recall: 0.713,
  f1: 0.4254,
  decisionThreshold: 0.1738,
  baseChurnRate: 0.0862,
  topDecileLift: 3.56,
  silhouette: 0.254,
  populationSize: 5000,
};

export interface ConfusionMatrix {
  truePositives: number;
  falsePositives: number;
  trueNegatives: number;
  falseNegatives: number;
  predictedPositives: number;
  actualPositives: number;
  /** Accuracy recomputed from the rounded cell counts. */
  impliedAccuracy: number;
}

/**
 * Reconstruct the confusion matrix implied by the reported precision, recall
 * and base rate.
 *
 * Cell counts are whole customers, so the accuracy recomputed from them can
 * differ from the reported accuracy by a few hundredths of a percentage point.
 * The UI surfaces that gap rather than hiding it.
 */
export function impliedConfusionMatrix(
  diagnostics: ModelDiagnostics = MODEL_DIAGNOSTICS,
): ConfusionMatrix {
  const n = diagnostics.populationSize;
  const actualPositives = Math.round(n * diagnostics.baseChurnRate);
  const truePositives = Math.round(actualPositives * diagnostics.recall);
  const predictedPositives =
    diagnostics.precision > 0 ? Math.round(truePositives / diagnostics.precision) : 0;
  const falsePositives = Math.max(0, predictedPositives - truePositives);
  const falseNegatives = Math.max(0, actualPositives - truePositives);
  const trueNegatives = Math.max(0, n - truePositives - falsePositives - falseNegatives);

  return {
    truePositives,
    falsePositives,
    trueNegatives,
    falseNegatives,
    predictedPositives,
    actualPositives,
    impliedAccuracy: (truePositives + trueNegatives) / n,
  };
}

/** F1 from precision and recall. Returns 0 when both are 0. */
export function f1Score(precision: number, recall: number): number {
  if (precision + recall === 0) return 0;
  return (2 * precision * recall) / (precision + recall);
}

/**
 * Lift of a targeted top slice against the base rate.
 *
 * lift = (churners captured in the slice / customers in the slice) / base rate
 */
export function lift(
  capturedChurners: number,
  sliceSize: number,
  baseRate: number,
): number {
  if (sliceSize <= 0 || baseRate <= 0) return 0;
  return capturedChurners / sliceSize / baseRate;
}

/** Customers in the top slice, given a share of the population. */
export function topSliceSize(populationSize: number, share: number): number {
  return Math.round(populationSize * share);
}

/**
 * Gains curve for the top-decile lift chart: cumulative share of churners
 * captured as the targeted share of the population grows.
 *
 * Built from the reported top-20% lift so the curve passes exactly through the
 * published operating point, then decays smoothly to the 45-degree line.
 */
export function gainsCurve(
  diagnostics: ModelDiagnostics = MODEL_DIAGNOSTICS,
): Array<{ populationShare: number; modelCapture: number; randomCapture: number }> {
  const targetShare = 0.2;
  const captureAtTarget = Math.min(1, diagnostics.topDecileLift * targetShare);
  // Exponent chosen so capture(0.2) == captureAtTarget for capture = s^k.
  const k = Math.log(captureAtTarget) / Math.log(targetShare);

  const points: Array<{ populationShare: number; modelCapture: number; randomCapture: number }> =
    [];
  for (let i = 0; i <= 20; i += 1) {
    const s = i / 20;
    points.push({
      populationShare: s * 100,
      modelCapture: (s === 0 ? 0 : s ** k) * 100,
      randomCapture: s * 100,
    });
  }
  return points;
}

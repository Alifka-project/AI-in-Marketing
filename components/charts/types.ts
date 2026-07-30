/**
 * Minimal structural types for Recharts custom tooltips.
 *
 * Recharts injects tooltip props at runtime and its own generics are wide —
 * `value` can be a scalar or an array, `label` is untyped. Rather than reach
 * for `any`, this declares only the two fields the tooltips actually read, in
 * shapes Recharts' props are assignable to.
 */
export interface ChartTooltipProps<T = unknown> {
  active?: boolean;
  label?: unknown;
  /** Each entry carries the original datum on `payload`. */
  payload?: ReadonlyArray<{ payload?: T }>;
}

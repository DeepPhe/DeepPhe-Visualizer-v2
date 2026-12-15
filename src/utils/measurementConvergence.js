// Convergence guard for layout-measurement effects that feed their own output
// back into their dependencies (measure -> setState -> re-layout -> measure).
// Pure and DOM-free so it can be unit tested; see
// hooks/useMeasurementConvergenceGuard.js for the React wiring.

export const DEFAULT_MAX_CHANGING_PASSES = 10;
export const DEFAULT_TOLERANCE_PX = 1;

export function createMeasurementConvergenceGuard({
  maxChangingPasses = DEFAULT_MAX_CHANGING_PASSES,
  tolerancePx = DEFAULT_TOLERANCE_PX,
  // Called on the first changing pass of a burst; the caller resets the guard
  // once a frame has passed.
  onBurstStart = null,
  // Called once per guard when the cap trips, with { keys, lastValues }.
  onCapped = null,
} = {}) {
  let changingPasses = 0;
  let capped = false;
  let hasWarned = false;
  // key -> [valueTwoPassesAgo, previousValue], the last two committed values.
  let history = {};
  // Keys whose A -> B -> A swing was detected; they stop updating for the burst.
  let frozenKeys = new Set();
  // Last values seen for keys that changed in the latest pass (for the warning).
  let lastChanging = {};

  const near = (a, b) => Math.abs(a - b) <= tolerancePx;

  return {
    isCapped: () => capped,

    // Drops A -> B -> A swings from a { key: value } map of natural heights.
    // `current` holds the committed values. When a key flips back to the value
    // it had two commits ago, the larger of the two is kept (the planner then
    // over-reserves rather than clips a card) and the key is frozen for the
    // rest of the burst. Returns only the entries that should be committed.
    filterOscillating(next, current) {
      const accepted = {};
      Object.keys(next).forEach((key) => {
        const value = next[key];
        const committed = Number(current[key]);
        const hasCommitted = Number.isFinite(committed);
        if (hasCommitted && near(committed, value)) {
          return;
        }
        const [twoAgo] = history[key] || [];
        const isSwingBack = hasCommitted && Number.isFinite(twoAgo) && near(twoAgo, value);
        if (frozenKeys.has(key) || isSwingBack) {
          frozenKeys.add(key);
          const larger = Math.max(value, committed);
          lastChanging[key] = value;
          if (hasCommitted && larger - committed > tolerancePx) {
            accepted[key] = larger;
            history[key] = [committed, larger];
          }
          return;
        }
        accepted[key] = value;
        history[key] = [hasCommitted ? committed : undefined, value];
      });
      return accepted;
    },

    // Call once per measurement pass with whether it has anything to commit and
    // which keys changed. Returns true when the commit may go ahead.
    recordPass(didChange, changedValues = {}) {
      if (capped) {
        return false;
      }
      if (!didChange) {
        return true;
      }
      if (changingPasses === 0 && typeof onBurstStart === "function") {
        onBurstStart();
      }
      changingPasses += 1;
      Object.assign(lastChanging, changedValues);
      if (changingPasses > maxChangingPasses) {
        capped = true;
        if (!hasWarned) {
          hasWarned = true;
          if (typeof onCapped === "function") {
            onCapped({ keys: Object.keys(lastChanging), lastValues: { ...lastChanging } });
          }
        }
        return false;
      }
      return true;
    },

    // A frame has passed: the nested-update burst is over.
    reset() {
      changingPasses = 0;
      capped = false;
      history = {};
      frozenKeys = new Set();
      lastChanging = {};
    },
  };
}

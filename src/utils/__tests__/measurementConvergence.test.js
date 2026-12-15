import { createMeasurementConvergenceGuard } from "../measurementConvergence";

describe("createMeasurementConvergenceGuard", () => {
  it("passes a normal converging sequence through untouched", () => {
    const guard = createMeasurementConvergenceGuard();
    expect(guard.filterOscillating({ a: 100 }, {})).toEqual({ a: 100 });
    expect(guard.filterOscillating({ a: 150 }, { a: 100 })).toEqual({ a: 150 });
    expect(guard.filterOscillating({ a: 150.5 }, { a: 150 })).toEqual({});
  });

  it("detects A -> B -> A and keeps the larger value (B larger)", () => {
    const guard = createMeasurementConvergenceGuard();
    let current = {};
    current = { ...current, ...guard.filterOscillating({ a: 100 }, current) };
    current = { ...current, ...guard.filterOscillating({ a: 200 }, current) };
    // Swings back to ~100: 200 is already committed and larger, so no update.
    expect(guard.filterOscillating({ a: 100.4 }, current)).toEqual({});
    // Frozen for the burst: another swing to 200 changes nothing either.
    expect(guard.filterOscillating({ a: 200 }, current)).toEqual({});
    expect(guard.filterOscillating({ a: 100 }, current)).toEqual({});
  });

  it("commits the larger value when the swing-back value is larger", () => {
    const guard = createMeasurementConvergenceGuard();
    let current = {};
    current = { ...current, ...guard.filterOscillating({ a: 200 }, current) };
    current = { ...current, ...guard.filterOscillating({ a: 100 }, current) };
    expect(guard.filterOscillating({ a: 200 }, current)).toEqual({ a: 200 });
  });

  it("forgets history after reset", () => {
    const guard = createMeasurementConvergenceGuard();
    let current = {};
    current = { ...current, ...guard.filterOscillating({ a: 100 }, current) };
    current = { ...current, ...guard.filterOscillating({ a: 200 }, current) };
    guard.reset();
    expect(guard.filterOscillating({ a: 100 }, current)).toEqual({ a: 100 });
  });

  it("caps consecutive changing passes, warns once, and resets", () => {
    const onCapped = jest.fn();
    const onBurstStart = jest.fn();
    const guard = createMeasurementConvergenceGuard({ maxChangingPasses: 3, onCapped, onBurstStart });
    expect(guard.recordPass(true, { a: 1 })).toBe(true);
    expect(guard.recordPass(false)).toBe(true);
    expect(guard.recordPass(true, { a: 2 })).toBe(true);
    expect(guard.recordPass(true, { a: 3 })).toBe(true);
    expect(guard.recordPass(true, { a: 4 })).toBe(false);
    expect(guard.isCapped()).toBe(true);
    expect(guard.recordPass(true, { a: 5 })).toBe(false);
    expect(onCapped).toHaveBeenCalledTimes(1);
    expect(onCapped).toHaveBeenCalledWith({ keys: ["a"], lastValues: { a: 4 } });
    expect(onBurstStart).toHaveBeenCalledTimes(1);
    guard.reset();
    expect(guard.isCapped()).toBe(false);
    expect(guard.recordPass(true, { a: 6 })).toBe(true);
    expect(onBurstStart).toHaveBeenCalledTimes(2);
    guard.reset();
    for (let i = 0; i < 4; i += 1) guard.recordPass(true, { a: i });
    expect(onCapped).toHaveBeenCalledTimes(1);
  });
});

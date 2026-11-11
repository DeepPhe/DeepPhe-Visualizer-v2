import React, { Profiler, useRef } from "react";

// Opt-in React Profiler instrumentation for the filter page. It is a no-op
// unless the build sets REACT_APP_PROFILE=1 or the URL carries ?profile=1.
// Production builds only report Profiler timings when react-dom is aliased to
// its profiling build (see craco.config.js, REACT_APP_PROFILE=1).
//
// Results land on window.__renderProfile and hold only timings and counts
// (never any page data):
//   commits:  [{ id, phase, actual, base, start, commit }] for the root id
//   byId:     { [id]: { count, mounts, updates, actualMs } } for every boundary
export function isRenderProfilingEnabled() {
  if (process.env.REACT_APP_PROFILE === "1") {
    return true;
  }
  try {
    return typeof window !== "undefined" && /[?&]profile=1(&|$)/.test(window.location.search);
  } catch (error) {
    return false;
  }
}

const ROOT_PROFILE_ID = "FiltersView";

function getStore() {
  if (typeof window === "undefined") {
    return null;
  }
  if (!window.__renderProfile) {
    window.__renderProfile = { commits: [], byId: {} };
  }
  return window.__renderProfile;
}

const PROFILING_ENABLED = isRenderProfilingEnabled();

// Called from a component's render body: counts real executions of the function (a Profiler boundary
// also reports when only a descendant changed). The counts are attached to the next root commit.
export function countRender(name) {
  if (!PROFILING_ENABLED) {
    return;
  }
  const store = getStore();
  if (!store) {
    return;
  }
  const pending = store.pending || (store.pending = {});
  pending[name] = (pending[name] || 0) + 1;
}

// Hook for a component's render body: records which of `values` differ from the previous render, or
// "none" when nothing did (a re-execution caused by a context or a state update that bailed out).
// It always calls the same hooks, so the profiling and normal builds follow the same rules of hooks.
export function useRenderCause(name, values) {
  const previousRef = useRef(null);
  if (PROFILING_ENABLED) {
    const store = getStore();
    const previous = previousRef.current;
    if (store && previous) {
      const changed = Object.keys(values).filter((key) => !Object.is(previous[key], values[key]));
      const causes = store.causes || (store.causes = {});
      const byName = causes[name] || (causes[name] = {});
      const label = changed.length > 0 ? changed.join("+") : "none";
      byName[label] = (byName[label] || 0) + 1;
    }
    previousRef.current = values;
  }
}

export function recordRender(id, phase, actualDuration, baseDuration, startTime, commitTime) {
  const store = getStore();
  if (!store) {
    return;
  }
  const entry = store.byId[id] || (store.byId[id] = { count: 0, mounts: 0, updates: 0, actualMs: 0 });
  entry.count += 1;
  if (phase === "mount") {
    entry.mounts += 1;
  } else {
    entry.updates += 1;
  }
  entry.actualMs += actualDuration;
  if (id.startsWith("HorizontalBarFilter")) {
    // Cards' share of each commit, keyed by commit time (the root's entry has the same key).
    const byCommit = store.chartsByCommit || (store.chartsByCommit = {});
    const slot = byCommit[Math.round(commitTime)] || (byCommit[Math.round(commitTime)] = { n: 0, ms: 0 });
    slot.n += 1;
    slot.ms += actualDuration;
  }
  if (id === ROOT_PROFILE_ID) {
    const renders = store.pending ? JSON.stringify(store.pending) : "";
    store.pending = {};
    store.commits.push({
      id,
      renders,
      phase,
      actual: Math.round(actualDuration * 10) / 10,
      base: Math.round(baseDuration * 10) / 10,
      start: Math.round(startTime),
      commit: Math.round(commitTime),
    });
  }
}

// Wraps children in a Profiler only when profiling is on, so the normal render
// path stays exactly as it was.
export function ProfileBoundary({ id, children }) {
  if (!isRenderProfilingEnabled()) {
    return children;
  }
  return (
    <Profiler id={id} onRender={recordRender}>
      {children}
    </Profiler>
  );
}

// A memo comparator for profiling builds: behaves like React's default shallow comparison and counts,
// per prop name, how often that prop was the reason a memoized component had to re-render. Only prop
// names and counts are kept. Use as `memo(Component, profilePropsComparator("Name"))`; it returns
// undefined (React's default) when profiling is off.
export function profilePropsComparator(name) {
  if (!isRenderProfilingEnabled()) {
    return undefined;
  }
  return (previousProps, nextProps) => {
    const store = getStore();
    const keys = new Set([...Object.keys(previousProps), ...Object.keys(nextProps)]);
    let equal = true;
    keys.forEach((key) => {
      if (!Object.is(previousProps[key], nextProps[key])) {
        equal = false;
        if (store) {
          const diffs = store.propDiffs || (store.propDiffs = {});
          const byProp = diffs[name] || (diffs[name] = {});
          byProp[key] = (byProp[key] || 0) + 1;
        }
      }
    });
    return equal;
  };
}

export { ROOT_PROFILE_ID };

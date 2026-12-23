import { useContext, useEffect, useLayoutEffect, useRef } from "react";
import useKeepDatesOnDomainChange from "./useKeepDatesOnDomainChange";
import useTimelineViewport from "./useTimelineViewport";
import { TimelineLinkContext } from "../components/patient/timeline/TimelineLinkProvider";
import { describeViewportRange } from "../utils/patientView/timelineViewport";

/**
 * A timeline's zoom and pan state, linked to every other timeline under the same
 * TimelineLinkProvider, or its own when there is no provider or the reader has
 * unlinked them.
 *
 * - `id`: unique among the linked timelines.
 * - `domain`: this timeline's own `{ startDate, endDate }`, or null while it has
 *   nothing to draw. Linked timelines render against the returned `domain`,
 *   which covers every linked timeline's data.
 * - `priority`: the lowest-priority linked timeline announces range changes.
 * - `resetKey`, `describeRange`: used only without a provider (see useTimelineViewport).
 *
 * Returns everything useTimelineViewport does, plus `domain`, `isLinked`,
 * `canToggleLink` (whether there is another timeline to unlink from or link to),
 * `toggleLink`, and `isAnnouncer` (whether this timeline should render the range
 * live region).
 */
export default function useLinkedTimelineViewport({
  id,
  domain = null,
  priority = 0,
  resetKey = "",
  describeRange = undefined,
}) {
  const link = useContext(TimelineLinkContext);
  const local = useTimelineViewport({
    resetKey: link ? "" : resetKey,
    describeRange: link
      ? (viewport) =>
          link.domain
            ? describeViewportRange(viewport, link.domain.startDate, link.domain.endDate)
            : ""
      : describeRange,
  });
  const { setViewport: setLocalViewport } = local;
  useKeepDatesOnDomainChange(link?.domain || null, setLocalViewport);

  // Unlinking leaves both timelines where they were. A layout effect, so neither is ever painted
  // at the range it had the last time they were unlinked.
  const isUnlinked = Boolean(link) && !link.isLinked;
  const sharedViewportRef = useRef(null);
  sharedViewportRef.current = link?.viewport || null;
  useLayoutEffect(() => {
    if (isUnlinked) {
      setLocalViewport(sharedViewportRef.current, { announce: false });
    }
  }, [isUnlinked, setLocalViewport]);

  const registerTimeline = link?.registerTimeline;
  const unregisterTimeline = link?.unregisterTimeline;
  const startMs = domain?.startDate instanceof Date ? domain.startDate.getTime() : NaN;
  const endMs = domain?.endDate instanceof Date ? domain.endDate.getTime() : NaN;

  useEffect(() => {
    if (!registerTimeline || !Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      return undefined;
    }
    registerTimeline(id, { startDate: new Date(startMs), endDate: new Date(endMs) }, priority);
    return () => unregisterTimeline(id);
  }, [registerTimeline, unregisterTimeline, id, startMs, endMs, priority]);

  if (!link) {
    return {
      ...local,
      domain,
      isLinked: false,
      canToggleLink: false,
      toggleLink: undefined,
      isAnnouncer: true,
    };
  }

  // Until this timeline has registered, the shared domain may not cover it.
  const sharedDomain = link.domain || domain;

  if (isUnlinked) {
    return {
      ...local,
      domain: sharedDomain,
      isLinked: false,
      canToggleLink: link.canUnlink,
      toggleLink: () => link.relink(local.viewport),
      isAnnouncer: true,
    };
  }

  return {
    ...link,
    domain: sharedDomain,
    isLinked: true,
    canToggleLink: link.canUnlink,
    toggleLink: link.unlink,
    isAnnouncer: link.announcerId === id,
  };
}

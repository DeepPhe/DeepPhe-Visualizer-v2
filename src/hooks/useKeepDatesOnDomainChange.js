import { useLayoutEffect, useRef } from "react";
import { rebaseViewport, sameDateDomain } from "../utils/patientView/timelineViewport";

/**
 * Keeps a zoomed reader's dates on screen when the date domain under a viewport changes, instead of
 * letting their window drift. A layout effect, so the chart never paints the old viewport against
 * the new domain.
 */
export default function useKeepDatesOnDomainChange(domain, setViewport) {
  const previousDomainRef = useRef(domain);
  useLayoutEffect(() => {
    const previous = previousDomainRef.current;
    previousDomainRef.current = domain;
    if (!previous || !domain || sameDateDomain(previous, domain)) {
      return;
    }
    setViewport((current) => rebaseViewport(current, previous, domain), { announce: false });
  }, [domain, setViewport]);
}

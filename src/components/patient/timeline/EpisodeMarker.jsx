import React from "react";
import PropTypes from "prop-types";

/**
 * One marker shape per care episode, so an episode never depends on color alone (WCAG 1.4.1).
 * Paths are drawn around 0,0 for a radius of 1 and sized to look equally heavy.
 * Pre-diagnostic is a circle; see getEpisodeMarkerPath.
 */
const EPISODE_MARKER_PATHS = {
  "Medical Decision-making": "M 0 -1.3 L 1.3 0 L 0 1.3 L -1.3 0 Z",
  Unknown:
    "M -0.42 -1.2 H 0.42 V -0.42 H 1.2 V 0.42 H 0.42 V 1.2 H -0.42 V 0.42 H -1.2 V -0.42 H -0.42 Z",
  Diagnostic: "M -0.95 -0.95 H 0.95 V 0.95 H -0.95 Z",
  Treatment: "M 0 -1.25 L 1.25 0.95 L -1.25 0.95 Z",
  "Follow-up": "M 0 1.25 L 1.25 -0.95 L -1.25 -0.95 Z",
};

/** SVG path data for an episode's marker. An episode without its own shape gets the Unknown one. */
export function getEpisodeMarkerPath(episodeLabel, radius) {
  // A circle. Written out because an arc's flags must not be scaled.
  if (episodeLabel === "Pre-diagnostic") {
    return `M ${-radius} 0 A ${radius} ${radius} 0 1 1 ${radius} 0 A ${radius} ${radius} 0 1 1 ${-radius} 0 Z`;
  }
  const path = EPISODE_MARKER_PATHS[episodeLabel] || EPISODE_MARKER_PATHS.Unknown;
  // Scaling the numbers, not the element, keeps the outline's width the same at every size.
  return path.replace(/-?\d+(\.\d+)?/g, (value) => String(Math.round(Number(value) * radius * 100) / 100));
}

/** The same marker as a small inline picture, for keys and labels. Decorative: text sits beside it. */
export default function EpisodeMarkerIcon({ episodeLabel, color, strokeColor, size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-7 -7 14 14"
      aria-hidden="true"
      focusable="false"
      data-episode-marker={episodeLabel}
      style={{ flexShrink: 0 }}
    >
      <path d={getEpisodeMarkerPath(episodeLabel, 4.5)} fill={color} stroke={strokeColor} strokeWidth={1} />
    </svg>
  );
}

EpisodeMarkerIcon.propTypes = {
  episodeLabel: PropTypes.string.isRequired,
  color: PropTypes.string.isRequired,
  strokeColor: PropTypes.string.isRequired,
  size: PropTypes.number,
};

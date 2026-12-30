import React from "react";
import PropTypes from "prop-types";

/**
 * One marker shape per care episode, so an episode never depends on color alone (WCAG 1.4.1).
 * Paths are drawn around 0,0 for a radius of 1 and sized to look equally heavy.
 * Pre-diagnostic is a circle; see getEpisodeMarkerPath.
 * Unknown is a bold X: no part of it runs along the horizontal line of its row.
 */
const EPISODE_MARKER_PATHS = {
  Diagnostic: "M -0.92 -0.92 H 0.92 V 0.92 H -0.92 Z",
  "Medical Decision-making": "M 0 -1.25 L 1.25 0 L 0 1.25 L -1.25 0 Z",
  Treatment: "M 0 -1.2 L 1.25 0.95 L -1.25 0.95 Z",
  "Follow-up": "M 0 1.2 L 1.25 -0.95 L -1.25 -0.95 Z",
  Unknown:
    "M -0.6 -1.1 L 0 -0.5 L 0.6 -1.1 L 1.1 -0.6 L 0.5 0 L 1.1 0.6 L 0.6 1.1 L 0 0.5 L -0.6 1.1 L -1.1 0.6 L -0.5 0 L -1.1 -0.6 Z",
};

/** How far any shape reaches from its center, for a radius of 1. */
export const EPISODE_MARKER_REACH = 1.25;

/** Radius of a marker on the timeline. The key draws its samples at the same size. */
export const EPISODE_MARKER_RADIUS = 6.5;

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

/**
 * The same marker as a small inline picture, for keys and labels. Decorative: text sits beside it.
 * `hollow` draws only its outline, in `color`: an episode with no documents.
 */
export default function EpisodeMarkerIcon({
  episodeLabel,
  color,
  strokeColor,
  size = 18,
  hollow = false,
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-9 -9 18 18"
      aria-hidden="true"
      focusable="false"
      data-episode-marker={episodeLabel}
      style={{ flexShrink: 0 }}
    >
      <path
        d={getEpisodeMarkerPath(episodeLabel, EPISODE_MARKER_RADIUS)}
        fill={hollow ? "none" : color}
        stroke={hollow ? color : strokeColor}
        strokeWidth={1}
      />
    </svg>
  );
}

EpisodeMarkerIcon.propTypes = {
  episodeLabel: PropTypes.string.isRequired,
  color: PropTypes.string.isRequired,
  strokeColor: PropTypes.string.isRequired,
  size: PropTypes.number,
  hollow: PropTypes.bool,
};

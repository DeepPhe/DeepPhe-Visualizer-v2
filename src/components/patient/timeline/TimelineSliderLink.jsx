import React from "react";
import PropTypes from "prop-types";
import { Box } from "@mui/material";
import TimelineLinkButton from "./TimelineLinkButton";

// Clears the "Date" label the Event Timeline has beside its strip, so the button is in the same
// place on both timelines.
const GAP_TO_STRIP = 46;
const BUTTON_HEIGHT = 24;

/**
 * The Unlink/Link button beside a timeline's date slider. Place it in a positioned box that is
 * exactly as large as the chart: it sits in the label gutter, level with the strip. A `compact`
 * chart has no gutter, so there the button takes a line of its own under the strip.
 * The positions are in the chart's own units, which are drawn `scale` times larger.
 */
export default function TimelineSliderLink({
  isLinked,
  onToggle,
  testId = undefined,
  compact = false,
  scale = 1,
  plotLeft,
  stripTop,
  stripBandCenter,
}) {
  return (
    <Box
      sx={
        compact
          ? { display: "flex", justifyContent: "center", pt: 0.5 }
          : {
              position: "absolute",
              left: 0,
              width: `${(plotLeft - GAP_TO_STRIP) * scale}px`,
              // Never above the strip: the date axis's labels are there.
              top: `${(stripTop + Math.max(0, stripBandCenter - BUTTON_HEIGHT / 2)) * scale}px`,
              display: "flex",
              justifyContent: "flex-end",
              // Only the button takes the pointer, not the empty gutter beside it.
              pointerEvents: "none",
              "& > button": { pointerEvents: "auto" },
            }
      }
    >
      <TimelineLinkButton isLinked={isLinked} onToggle={onToggle} testId={testId} />
    </Box>
  );
}

TimelineSliderLink.propTypes = {
  isLinked: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
  testId: PropTypes.string,
  compact: PropTypes.bool,
  scale: PropTypes.number,
  plotLeft: PropTypes.number.isRequired,
  stripTop: PropTypes.number.isRequired,
  stripBandCenter: PropTypes.number.isRequired,
};

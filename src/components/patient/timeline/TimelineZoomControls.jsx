import React from "react";
import PropTypes from "prop-types";
import { IconButton, Stack, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import KeyboardArrowLeftIcon from "@mui/icons-material/KeyboardArrowLeft";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight";
import RemoveIcon from "@mui/icons-material/Remove";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import usePatientViewPresentation from "../../../hooks/usePatientViewPresentation";

const BUTTON_SX = { width: "max(24px, 1.5rem)", height: "max(24px, 1.5rem)", p: 0.25 };

function ControlButton({ title, label, onClick, disabled, children }) {
  return (
    <Tooltip title={title}>
      {/* A disabled button fires no events, so the tooltip needs a wrapper. */}
      <span>
        <IconButton size="small" aria-label={label} onClick={onClick} disabled={disabled} sx={BUTTON_SX}>
          {children}
        </IconButton>
      </span>
    </Tooltip>
  );
}

ControlButton.propTypes = {
  title: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  onClick: PropTypes.func.isRequired,
  disabled: PropTypes.bool.isRequired,
  children: PropTypes.node.isRequired,
};

/**
 * The shared zoom and pan controls for both patient timelines: zoom %, pan
 * earlier, zoom out, zoom in, pan later and reset. Each button is disabled when
 * it would do nothing, and its tooltip names the matching key.
 */
export default function TimelineZoomControls({
  zoomPercent,
  onZoomIn,
  onZoomOut,
  onPanEarlier,
  onPanLater,
  onReset,
  canZoomIn,
  canZoomOut,
  canPanEarlier,
  canPanLater,
  canReset,
  disabled = false,
  labels,
}) {
  // Two magnifiers that differ only by the +/- inside them are a known
  // recognition failure; the improved view uses plain + and - instead.
  const { isImproved } = usePatientViewPresentation();
  const ZoomOutGlyph = isImproved ? RemoveIcon : ZoomOutIcon;
  const ZoomInGlyph = isImproved ? AddIcon : ZoomInIcon;

  return (
    <Stack direction="row" spacing={0.15} alignItems="center" role="group" aria-label={labels.group}>
      <Typography
        variant="caption"
        color="text.secondary"
        // As wide as "1600%", so zooming never changes the width of the header's controls.
        sx={{
          mr: 0.15,
          minWidth: "5ch",
          textAlign: "right",
          fontVariantNumeric: "tabular-nums",
          lineHeight: 1,
        }}
      >
        {`${zoomPercent}%`}
      </Typography>
      <ControlButton
        title="Pan earlier (←). Dragging or a sideways swipe on the chart also pans."
        label={labels.panEarlier}
        onClick={onPanEarlier}
        disabled={disabled || !canPanEarlier}
      >
        <KeyboardArrowLeftIcon fontSize="small" />
      </ControlButton>
      <ControlButton
        title="Zoom out (−). Pinch or Ctrl/⌘ + scroll on the chart also zooms."
        label={labels.zoomOut}
        onClick={onZoomOut}
        disabled={disabled || !canZoomOut}
      >
        <ZoomOutGlyph fontSize="small" />
      </ControlButton>
      <ControlButton
        title="Zoom in (+). Pinch or Ctrl/⌘ + scroll on the chart also zooms."
        label={labels.zoomIn}
        onClick={onZoomIn}
        disabled={disabled || !canZoomIn}
      >
        <ZoomInGlyph fontSize="small" />
      </ControlButton>
      <ControlButton
        title="Pan later (→). Dragging or a sideways swipe on the chart also pans."
        label={labels.panLater}
        onClick={onPanLater}
        disabled={disabled || !canPanLater}
      >
        <KeyboardArrowRightIcon fontSize="small" />
      </ControlButton>
      <ControlButton
        title="Reset zoom (0)"
        label={labels.reset}
        onClick={onReset}
        disabled={disabled || !canReset}
      >
        <RestartAltIcon fontSize="small" />
      </ControlButton>
    </Stack>
  );
}

TimelineZoomControls.propTypes = {
  zoomPercent: PropTypes.number.isRequired,
  onZoomIn: PropTypes.func.isRequired,
  onZoomOut: PropTypes.func.isRequired,
  onPanEarlier: PropTypes.func.isRequired,
  onPanLater: PropTypes.func.isRequired,
  onReset: PropTypes.func.isRequired,
  canZoomIn: PropTypes.bool.isRequired,
  canZoomOut: PropTypes.bool.isRequired,
  canPanEarlier: PropTypes.bool.isRequired,
  canPanLater: PropTypes.bool.isRequired,
  canReset: PropTypes.bool.isRequired,
  disabled: PropTypes.bool,
  labels: PropTypes.shape({
    group: PropTypes.string.isRequired,
    zoomIn: PropTypes.string.isRequired,
    zoomOut: PropTypes.string.isRequired,
    panEarlier: PropTypes.string.isRequired,
    panLater: PropTypes.string.isRequired,
    reset: PropTypes.string.isRequired,
  }).isRequired,
};

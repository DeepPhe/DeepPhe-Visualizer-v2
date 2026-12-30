import React, { useEffect, useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import {
  Box,
  Button,
  Divider,
  FormControlLabel,
  IconButton,
  Link as MuiLink,
  Popover,
  Stack,
  Switch,
  Tooltip,
  Typography,
} from "@mui/material";
import AccessibilityNewIcon from "@mui/icons-material/AccessibilityNew";
import AddIcon from "@mui/icons-material/Add";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RemoveIcon from "@mui/icons-material/Remove";
import { visuallyHidden } from "@mui/utils";
import { Link as RouterLink } from "react-router-dom";
import { isRealDataDeployment } from "../config";
import {
  ACCESSIBILITY_CONFORMANCE,
  ACCESSIBILITY_ISSUES_URL,
  ACCESSIBILITY_STATEMENT_ROUTE,
} from "../constants/accessibility";

function SettingSwitch({ label, description, checked, onToggle }) {
  const descriptionId = useId();
  return (
    <Box>
      <FormControlLabel
        labelPlacement="start"
        label={label}
        control={
          <Switch
            size="small"
            checked={checked}
            onChange={() => onToggle?.()}
            inputProps={{ "aria-describedby": descriptionId }}
            sx={{
              // MUI's "off" thumb is near-white, under the 3:1 a control needs.
              "& .MuiSwitch-switchBase:not(.Mui-checked)": { color: "text.secondary" },
              // The themes' focus ring misses switches: their hidden input takes the focus.
              "& .MuiSwitch-switchBase.Mui-focusVisible": {
                outline: "2px solid",
                outlineColor: "primary.main",
                // Inside the thumb's hover circle: the switch clips anything beyond it.
                outlineOffset: "-2px",
              },
            }}
          />
        }
        sx={{ display: "flex", justifyContent: "space-between", ml: 0, mr: 0 }}
        slotProps={{ typography: { variant: "body2", fontWeight: 600 } }}
      />
      <Typography id={descriptionId} variant="caption" component="p" color="text.secondary">
        {description}
      </Typography>
    </Box>
  );
}

SettingSwitch.propTypes = {
  label: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  checked: PropTypes.bool.isRequired,
  onToggle: PropTypes.func,
};

// Stays focusable at either end of the range (aria-disabled, not disabled), so
// reaching the limit doesn't throw keyboard focus out of the menu.
function FontStepButton({ label, isAvailable, onStep, children }) {
  return (
    <Tooltip title={label}>
      <IconButton
        size="small"
        aria-label={label}
        aria-disabled={!isAvailable}
        onClick={isAvailable ? onStep : undefined}
        sx={isAvailable ? undefined : { color: "action.disabled", cursor: "default" }}
      >
        {children}
      </IconButton>
    </Tooltip>
  );
}

FontStepButton.propTypes = {
  label: PropTypes.string.isRequired,
  isAvailable: PropTypes.bool.isRequired,
  onStep: PropTypes.func.isRequired,
  children: PropTypes.node.isRequired,
};

// Both links open a new tab: leaving the page would drop the current filters.
function NewTabLink({ children, ...linkProps }) {
  return (
    <MuiLink
      variant="body2"
      target="_blank"
      rel="noopener noreferrer"
      sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, alignSelf: "flex-start" }}
      {...linkProps}
    >
      {children}
      <OpenInNewIcon sx={{ fontSize: 16 }} aria-hidden="true" />
      <Box component="span" sx={visuallyHidden}>
        (opens in a new tab)
      </Box>
    </MuiLink>
  );
}

NewTabLink.propTypes = {
  children: PropTypes.node.isRequired,
};

/**
 * The toolbar's Accessibility button and the panel it opens: display settings,
 * what the app says about its WCAG conformance, and where to read or report more.
 *
 * Text size is shown only when `onChangeFontScale` is given, because only the
 * filter cards respond to it.
 */
export default function AccessibilityMenu({
  fontScalePercentLabel = "100%",
  canDecreaseFontScale = false,
  canIncreaseFontScale = false,
  onChangeFontScale = undefined,
  highContrast = false,
  onToggleHighContrast = undefined,
  reducedMotion = false,
  onToggleReducedMotion = undefined,
}) {
  const [anchorEl, setAnchorEl] = useState(null);
  const popoverActionRef = useRef(null);
  const baseId = useId();
  const panelId = `${baseId}-panel`;
  const titleId = `${baseId}-title`;
  const isOpen = Boolean(anchorEl);

  // These settings can resize the panel or move its button while it is open.
  useEffect(() => {
    popoverActionRef.current?.updatePosition();
  }, [fontScalePercentLabel, highContrast]);

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        startIcon={<AccessibilityNewIcon />}
        onClick={(event) => setAnchorEl(event.currentTarget)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        data-testid="accessibility-menu-button"
        sx={{ height: 32, textTransform: "none", whiteSpace: "nowrap", bgcolor: "background.paper" }}
      >
        Accessibility
      </Button>
      <Popover
        open={isOpen}
        action={popoverActionRef}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            id: panelId,
            role: "dialog",
            "aria-modal": true,
            "aria-labelledby": titleId,
            sx: { width: 320, maxWidth: "calc(100vw - 32px)", mt: 0.5, p: 2 },
          },
        }}
      >
        <Stack spacing={1.5}>
          <Typography id={titleId} component="h2" variant="subtitle1" sx={{ fontWeight: 700 }}>
            Accessibility
          </Typography>

          {onChangeFontScale ? (
            <Box>
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Text size
                </Typography>
                <Box role="group" aria-label="Text size" sx={{ display: "inline-flex", alignItems: "center" }}>
                  <FontStepButton
                    label="Decrease text size"
                    isAvailable={canDecreaseFontScale}
                    onStep={() => onChangeFontScale(-1)}
                  >
                    <RemoveIcon fontSize="small" />
                  </FontStepButton>
                  <Typography
                    variant="body2"
                    aria-live="polite"
                    sx={{ minWidth: 48, textAlign: "center", fontVariantNumeric: "tabular-nums" }}
                  >
                    {fontScalePercentLabel}
                  </Typography>
                  <FontStepButton
                    label="Increase text size"
                    isAvailable={canIncreaseFontScale}
                    onStep={() => onChangeFontScale(1)}
                  >
                    <AddIcon fontSize="small" />
                  </FontStepButton>
                </Box>
              </Box>
              <Typography variant="caption" component="p" color="text.secondary">
                Changes the filter cards. To enlarge everything, use your browser&apos;s zoom.
              </Typography>
            </Box>
          ) : null}

          <SettingSwitch
            label="High contrast"
            description="Stronger text, borders and focus outlines."
            checked={highContrast}
            onToggle={onToggleHighContrast}
          />
          <SettingSwitch
            label="Reduce motion"
            description="Turns off animation. Your system setting is always followed."
            checked={reducedMotion}
            onToggle={onToggleReducedMotion}
          />

          <Divider />

          <Box>
            <Typography component="h3" variant="body2" sx={{ fontWeight: 600 }}>
              Conformance
            </Typography>
            <Typography variant="body2">
              {ACCESSIBILITY_CONFORMANCE.target}: {ACCESSIBILITY_CONFORMANCE.status.toLowerCase()}
            </Typography>
            <Typography variant="caption" component="p" color="text.secondary">
              {ACCESSIBILITY_CONFORMANCE.review}
            </Typography>
          </Box>

          <Stack spacing={0.75}>
            <NewTabLink component={RouterLink} to={ACCESSIBILITY_STATEMENT_ROUTE}>
              Accessibility statement
            </NewTabLink>
            {isRealDataDeployment() ? null : (
              <Box>
                <NewTabLink href={ACCESSIBILITY_ISSUES_URL}>Report a problem</NewTabLink>
                <Typography variant="caption" component="p" color="text.secondary">
                  Reports are public on GitHub. Don&apos;t include patient information.
                </Typography>
              </Box>
            )}
          </Stack>
        </Stack>
      </Popover>
    </>
  );
}

AccessibilityMenu.propTypes = {
  fontScalePercentLabel: PropTypes.string,
  canDecreaseFontScale: PropTypes.bool,
  canIncreaseFontScale: PropTypes.bool,
  onChangeFontScale: PropTypes.func,
  highContrast: PropTypes.bool,
  onToggleHighContrast: PropTypes.func,
  reducedMotion: PropTypes.bool,
  onToggleReducedMotion: PropTypes.func,
};

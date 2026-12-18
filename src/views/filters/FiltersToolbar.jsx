import React from "react";
import PropTypes from "prop-types";
import {
  Box,
  Button,
  FormControl,
  IconButton,
  InputLabel,
  Link as MuiLink,
  MenuItem,
  Paper,
  Select,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import AlignHorizontalLeftIcon from "@mui/icons-material/AlignHorizontalLeft";
import PercentIcon from "@mui/icons-material/Percent";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ContrastIcon from "@mui/icons-material/Contrast";
import MotionPhotosOffIcon from "@mui/icons-material/MotionPhotosOff";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import RemoveIcon from "@mui/icons-material/Remove";
import { visuallyHidden } from "@mui/utils";
import { Link as RouterLink } from "react-router-dom";
import { UNIT_OF_ANALYSIS_DESCRIPTION } from "../../constants/uiExplanations";
import {
  FILTER_PANEL_DENSITY_MODE,
  SLACK_DISTRIBUTION_MODE,
  STACK_GAP_OPTIONS,
} from "../../hooks/useFilterPagePreferences";
import { THEME_OPTIONS } from "../../themes";

// Standard is currently the only user-facing density, so the density picker
// (and the compact-plus-only stack-gap / slack controls) are hidden for now.
// The underlying density modes and layout logic are kept; flip this to true to
// expose the picker again.
const DENSITY_CONTROLS_VISIBLE = false;

export default function FiltersToolbar({
  spacingUnits = 1,
  totalPatientCount = null,
  selectedPatientCount = 0,
  hasActiveFilters = false,
  isSelectedCountLoading = false,
  fontScalePercentLabel = "100%",
  canDecreaseFontScale = false,
  canIncreaseFontScale = false,
  onChangeFontScale = undefined,
  highContrast = false,
  onToggleHighContrast = undefined,
  reducedMotion = false,
  onToggleReducedMotion = undefined,
  showBarBehindDots = false,
  onToggleShowBarBehindDots = undefined,
  barLengthMode = "scaled",
  onToggleBarLengthMode = undefined,
  onResetAllFilters = undefined,
  canResetAllFilters = false,
  filterPanelDensityMode = FILTER_PANEL_DENSITY_MODE.STANDARD,
  onChangeFilterPanelDensityMode = undefined,
  isCompactPlusDensity = false,
  stackGapPx = 12,
  onChangeStackGapPx = undefined,
  slackDistributionMode = SLACK_DISTRIBUTION_MODE.PROPORTIONAL,
  onChangeSlackDistributionMode = undefined,
  themeKey = "",
  onChangeTheme = undefined,
  getToggleButtonSx = () => ({}),
  themeEditorMenuValue = "__theme-builder__",
  homeRoute = "/",
}) {
  const hasTotalPatientCount = Number.isFinite(totalPatientCount);
  const formattedTotalPatientCount = hasTotalPatientCount ? totalPatientCount.toLocaleString() : null;
  const formattedSelectedPatientCount = (Number(selectedPatientCount) || 0).toLocaleString();
  // Accessible sentence read by screen readers via the aria-live region. Mirrors
  // the visible text but spelled out, so the number is never left unexplained.
  const isCountingSelected = hasActiveFilters && isSelectedCountLoading;
  const patientCountAriaLabel = isCountingSelected
    ? "Counting patients that match the current filters…"
    : hasActiveFilters
    ? hasTotalPatientCount
      ? `${formattedSelectedPatientCount} of ${formattedTotalPatientCount} patients match the current filters`
      : `${formattedSelectedPatientCount} patients match the current filters`
    : hasTotalPatientCount
      ? `Showing all ${formattedTotalPatientCount} patients in the dataset`
      : null;
  // Fuller explanation shown on hover/focus so a glance at the chip answers
  // "7 patients — out of what?" without the user having to guess.
  const patientCountTooltip = isCountingSelected
    ? "Counting patients that match the current filter selections…"
    : hasActiveFilters
    ? hasTotalPatientCount
      ? `${formattedSelectedPatientCount} of ${formattedTotalPatientCount} patients match the current filter selections.`
      : `${formattedSelectedPatientCount} patients match the current filter selections.`
    : "Total patients in the dataset. Select filter values to narrow your cohort.";

  return (
    <Box
      sx={{
        position: "sticky",
        top: { xs: 8, md: 12 },
        zIndex: 10,
      }}
    >
      <Box
        sx={{
          display: "grid",
          gap: spacingUnits,
          gridTemplateColumns: { xs: "1fr" },
          alignItems: "start",
        }}
      >
        <Paper elevation={0} data-testid="identified-patients-panel" sx={{ p: 1, border: 1, borderColor: "divider" }}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1.25,
                flexWrap: "wrap",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  flexWrap: "wrap",
                  minWidth: 0,
                  flex: "1 1 260px",
                }}
              >
                <Box component="nav" aria-label="Primary navigation" sx={{ display: "inline-flex", flexShrink: 0 }}>
                  <MuiLink
                    component={RouterLink}
                    to={homeRoute}
                    underline="none"
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.5,
                      color: "text.primary",
                      "&:hover": {
                        color: "text.primary",
                        textDecoration: "underline",
                      },
                    }}
                  >
                    <ArrowBackIcon fontSize="small" />
                    <Typography component="span" variant="body2" sx={{ fontWeight: 500 }}>
                      Home
                    </Typography>
                  </MuiLink>
                </Box>
                <Typography
                  id="filters-page-title"
                  component="h1"
                  variant="subtitle1"
                  data-testid="filters-page-heading"
                  sx={{ fontWeight: 800, color: "text.primary", lineHeight: 1.2 }}
                >
                  DeepPhe Patient Cohort Explorer
                </Typography>
                {patientCountAriaLabel ? (
                  <Tooltip title={patientCountTooltip}>
                    <Box
                      role="status"
                      aria-live="polite"
                      aria-label={patientCountAriaLabel}
                      data-testid="patient-count-readout"
                      sx={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 0.625,
                        px: 1,
                        height: 28,
                        border: 1,
                        borderColor: "divider",
                        borderRadius: 1,
                        bgcolor: "background.paper",
                        flexShrink: 0,
                        cursor: "default",
                        // Dim while a new cohort count is resolving so the number
                        // visibly reads as "updating" rather than stale.
                        opacity: hasActiveFilters && isSelectedCountLoading ? 0.55 : 1,
                        transition: "opacity 0.15s ease",
                      }}
                    >
                      <PeopleAltOutlinedIcon fontSize="small" sx={{ color: "text.secondary" }} aria-hidden="true" />
                      <Typography
                        component="span"
                        variant="body2"
                        aria-hidden="true"
                        sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}
                      >
                        {hasActiveFilters ? (
                          <>
                            <Box component="span" sx={{ fontWeight: 700, color: "text.primary" }}>
                              {isCountingSelected ? "Counting…" : formattedSelectedPatientCount}
                            </Box>
                            {hasTotalPatientCount ? ` of ${formattedTotalPatientCount}` : ""} patients selected
                          </>
                        ) : (
                          <>
                            All{" "}
                            <Box component="span" sx={{ fontWeight: 700, color: "text.primary" }}>
                              {formattedTotalPatientCount}
                            </Box>{" "}
                            patients
                          </>
                        )}
                      </Typography>
                    </Box>
                  </Tooltip>
                ) : null}
                {/* Outside the status region above, so it always renders and is not re-announced when counts change. */}
                <Tooltip title={UNIT_OF_ANALYSIS_DESCRIPTION} describeChild>
                  <Typography
                    component="span"
                    variant="body2"
                    tabIndex={0}
                    data-testid="unit-of-analysis-label"
                    aria-describedby="unit-of-analysis-description"
                    sx={{
                      color: "text.secondary",
                      whiteSpace: "nowrap",
                      flexShrink: 0,
                      cursor: "help",
                      borderRadius: 0.5,
                      "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
                    }}
                  >
                    Unit of analysis: Patient
                  </Typography>
                </Tooltip>
                <Box component="span" id="unit-of-analysis-description" sx={visuallyHidden}>
                  {UNIT_OF_ANALYSIS_DESCRIPTION}
                </Box>
              </Box>
              <Box
                sx={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 1,
                  flexWrap: "wrap",
                  justifyContent: "flex-end",
                  maxWidth: "100%",
                }}
              >
                <Box
                  role="group"
                  aria-label="Font size"
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.25,
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 1,
                    height: 32,
                    pl: 0.5,
                    pr: 0.25,
                    bgcolor: "background.paper",
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{ color: "text.primary", fontWeight: 600, letterSpacing: 0.2, userSelect: "none" }}
                  >
                    Aa
                  </Typography>
                  <IconButton
                    size="small"
                    onClick={() => onChangeFontScale?.(-1)}
                    disabled={!canDecreaseFontScale}
                    aria-label="Decrease font size"
                  >
                    <RemoveIcon fontSize="small" />
                  </IconButton>
                  <Typography
                    variant="caption"
                    sx={{
                      minWidth: 40,
                      textAlign: "center",
                      fontVariantNumeric: "tabular-nums",
                      userSelect: "none",
                    }}
                  >
                    {fontScalePercentLabel}
                  </Typography>
                  <IconButton
                    size="small"
                    onClick={() => onChangeFontScale?.(1)}
                    disabled={!canIncreaseFontScale}
                    aria-label="Increase font size"
                  >
                    <AddIcon fontSize="small" />
                  </IconButton>
                </Box>
                <Tooltip title={highContrast ? "High contrast (on)" : "High contrast"}>
                  <IconButton
                    size="small"
                    onClick={onToggleHighContrast}
                    aria-label={highContrast ? "Disable high contrast" : "Enable high contrast"}
                    aria-pressed={highContrast}
                    sx={getToggleButtonSx(highContrast)}
                  >
                    <ContrastIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={reducedMotion ? "Reduce motion (on)" : "Reduce motion"}>
                  <IconButton
                    size="small"
                    onClick={onToggleReducedMotion}
                    aria-label={reducedMotion ? "Disable reduced motion" : "Enable reduced motion"}
                    aria-pressed={reducedMotion}
                    sx={getToggleButtonSx(reducedMotion)}
                  >
                    <MotionPhotosOffIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={showBarBehindDots ? "Bars behind dots (on)" : "Bars behind dots"}>
                  <IconButton
                    size="small"
                    onClick={onToggleShowBarBehindDots}
                    aria-label={
                      showBarBehindDots
                        ? "Hide bars behind patient dots"
                        : "Show bars behind patient dots"
                    }
                    aria-pressed={showBarBehindDots}
                    sx={getToggleButtonSx(showBarBehindDots)}
                  >
                    <AlignHorizontalLeftIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip
                  title={
                    barLengthMode === "absolute"
                      ? "Bar length: Absolute (share of all patients)"
                      : "Bar length: Scaled to largest value"
                  }
                >
                  <IconButton
                    size="small"
                    onClick={onToggleBarLengthMode}
                    aria-label="Absolute bar lengths"
                    aria-pressed={barLengthMode === "absolute"}
                    sx={getToggleButtonSx(barLengthMode === "absolute")}
                  >
                    <PercentIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={onResetAllFilters}
                  data-testid="reset-all-filters-button"
                  disabled={!canResetAllFilters}
                  sx={{
                    height: 32,
                    textTransform: "none",
                    whiteSpace: "nowrap",
                    bgcolor: "background.paper",
                  }}
                >
                  Reset filters
                </Button>
                {DENSITY_CONTROLS_VISIBLE ? (
                  <>
                <FormControl
                  size="small"
                  sx={{
                    minWidth: 116,
                    height: 32,
                    bgcolor: "background.paper",
                  }}
                >
                  <InputLabel id="filter-density-select-label">Density</InputLabel>
                  <Select
                    labelId="filter-density-select-label"
                    id="filter-density-select"
                    value={filterPanelDensityMode}
                    onChange={onChangeFilterPanelDensityMode}
                    label="Density"
                    inputProps={{
                      "aria-label": "Filter density",
                    }}
                    sx={{
                      height: 32,
                      "& .MuiSelect-select": { py: 0.5 },
                    }}
                  >
                    <MenuItem value={FILTER_PANEL_DENSITY_MODE.STANDARD} sx={{ fontSize: "0.8rem" }}>
                      Standard
                    </MenuItem>
                    <MenuItem value={FILTER_PANEL_DENSITY_MODE.COMPACT} sx={{ fontSize: "0.8rem" }}>
                      Compact
                    </MenuItem>
                    <MenuItem value={FILTER_PANEL_DENSITY_MODE.COMPACT_PLUS} sx={{ fontSize: "0.8rem" }}>
                      Compact+
                    </MenuItem>
                  </Select>
                </FormControl>
                {isCompactPlusDensity ? (
                  <>
                    <FormControl size="small" sx={{ minWidth: 96, height: 32, bgcolor: "background.paper" }}>
                      <InputLabel id="stack-gap-label">Stack gap</InputLabel>
                      <Select
                        labelId="stack-gap-label"
                        label="Stack gap"
                        value={stackGapPx}
                        onChange={onChangeStackGapPx}
                        inputProps={{ "aria-label": "Stack gap between cards" }}
                        sx={{ height: 32, "& .MuiSelect-select": { py: 0.5 } }}
                      >
                        {STACK_GAP_OPTIONS.map((px) => (
                          <MenuItem key={px} value={px} sx={{ fontSize: "0.8rem" }}>
                            {px}px
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                    <FormControl size="small" sx={{ minWidth: 132, height: 32, bgcolor: "background.paper" }}>
                      <InputLabel id="slack-mode-label">Slack</InputLabel>
                      <Select
                        labelId="slack-mode-label"
                        label="Slack"
                        value={slackDistributionMode}
                        onChange={onChangeSlackDistributionMode}
                        inputProps={{ "aria-label": "Slack distribution mode" }}
                        sx={{ height: 32, "& .MuiSelect-select": { py: 0.5 } }}
                      >
                        <MenuItem value={SLACK_DISTRIBUTION_MODE.PROPORTIONAL} sx={{ fontSize: "0.8rem" }}>
                          Proportional
                        </MenuItem>
                        <MenuItem value={SLACK_DISTRIBUTION_MODE.EQUAL} sx={{ fontSize: "0.8rem" }}>
                          Equal share
                        </MenuItem>
                        <MenuItem value={SLACK_DISTRIBUTION_MODE.TALLEST} sx={{ fontSize: "0.8rem" }}>
                          Tallest takes all
                        </MenuItem>
                        <MenuItem value={SLACK_DISTRIBUTION_MODE.NONE} sx={{ fontSize: "0.8rem" }}>
                          No fill
                        </MenuItem>
                      </Select>
                    </FormControl>
                  </>
                ) : null}
                  </>
                ) : null}
                <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                  <PaletteOutlinedIcon fontSize="small" sx={{ color: "text.secondary", flexShrink: 0 }} />
                  <FormControl
                    size="small"
                    sx={{
                      minWidth: 130,
                      fontSize: "0.75rem",
                      height: 32,
                      bgcolor: "background.paper",
                    }}
                  >
                    <InputLabel
                      id="theme-select-label"
                      htmlFor="theme-select-input"
                      sx={{ "&.MuiInputLabel-shrink": { color: "text.primary" } }}
                    >
                      Theme
                    </InputLabel>
                    <Select
                      labelId="theme-select-label"
                      id="theme-select"
                      value={themeKey}
                      onChange={onChangeTheme}
                      label="Theme"
                      inputProps={{
                        id: "theme-select-input",
                        "aria-label": "Theme",
                        "aria-labelledby": "theme-select-label",
                      }}
                      sx={{
                        height: 32,
                        "& .MuiSelect-select": { py: 0.5 },
                      }}
                    >
                      {THEME_OPTIONS.map((option) => (
                        <MenuItem key={option.key} value={option.key} sx={{ fontSize: "0.8rem" }}>
                          {option.label}
                        </MenuItem>
                      ))}
                      <MenuItem
                        value={themeEditorMenuValue}
                        sx={{ fontSize: "0.8rem", fontStyle: "italic", borderTop: 1, borderColor: "divider" }}
                      >
                        Theme Builder...
                      </MenuItem>
                    </Select>
                  </FormControl>
                </Box>
              </Box>
            </Box>
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}

FiltersToolbar.propTypes = {
  spacingUnits: PropTypes.number,
  totalPatientCount: PropTypes.number,
  selectedPatientCount: PropTypes.number,
  hasActiveFilters: PropTypes.bool,
  isSelectedCountLoading: PropTypes.bool,
  fontScalePercentLabel: PropTypes.string,
  canDecreaseFontScale: PropTypes.bool,
  canIncreaseFontScale: PropTypes.bool,
  onChangeFontScale: PropTypes.func,
  highContrast: PropTypes.bool,
  onToggleHighContrast: PropTypes.func,
  reducedMotion: PropTypes.bool,
  onToggleReducedMotion: PropTypes.func,
  showBarBehindDots: PropTypes.bool,
  onToggleShowBarBehindDots: PropTypes.func,
  barLengthMode: PropTypes.oneOf(["scaled", "absolute"]),
  onToggleBarLengthMode: PropTypes.func,
  onResetAllFilters: PropTypes.func,
  canResetAllFilters: PropTypes.bool,
  filterPanelDensityMode: PropTypes.string,
  onChangeFilterPanelDensityMode: PropTypes.func,
  isCompactPlusDensity: PropTypes.bool,
  stackGapPx: PropTypes.number,
  onChangeStackGapPx: PropTypes.func,
  slackDistributionMode: PropTypes.string,
  onChangeSlackDistributionMode: PropTypes.func,
  themeKey: PropTypes.string,
  onChangeTheme: PropTypes.func,
  getToggleButtonSx: PropTypes.func,
  themeEditorMenuValue: PropTypes.string,
  homeRoute: PropTypes.string,
};

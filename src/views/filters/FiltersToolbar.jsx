import React, { useRef } from "react";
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
import AlignHorizontalLeftIcon from "@mui/icons-material/AlignHorizontalLeft";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import PercentIcon from "@mui/icons-material/Percent";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import { visuallyHidden } from "@mui/utils";
import { Link as RouterLink } from "react-router-dom";
import AccessibilityMenu from "../../components/AccessibilityMenu";
import FeedbackWidget from "../../components/FeedbackWidget";
import DefaultSortControl from "./DefaultSortControl";
import { barSwatchSx, totalBarSwatchSx } from "./barSwatch";
import useStickyTopOffset from "../../hooks/useStickyTopOffset";
import { UNIT_OF_ANALYSIS_DESCRIPTION } from "../../constants/uiExplanations";
import {
  FILTER_PANEL_DENSITY_MODE,
  FILTER_SORT_MODES,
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
  defaultSortMode = "alpha-asc",
  onChangeDefaultSortMode = undefined,
  isExampleCardOpen = false,
  onToggleExampleCard = undefined,
  exampleCardId = "example-card",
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
  const toolbarRef = useRef(null);
  useStickyTopOffset(toolbarRef);
  const hasTotalPatientCount = Number.isFinite(totalPatientCount);
  const formattedTotalPatientCount = hasTotalPatientCount ? totalPatientCount.toLocaleString() : null;
  const formattedSelectedPatientCount = (Number(selectedPatientCount) || 0).toLocaleString();
  // Sentence read by screen readers via the status region. Mirrors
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
      ref={toolbarRef}
      sx={{
        // On a small window, or zoomed in to 400%, the toolbar wraps to several lines and
        // would cover the page if it stayed in place, so there it scrolls away (WCAG 1.4.10).
        position: "static",
        "@media (min-width: 600px) and (min-height: 480px)": {
          position: "sticky",
          top: { xs: 8, md: 12 },
        },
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
                <Box
                  component="nav"
                  aria-label="Primary navigation"
                  sx={{ display: "inline-flex", alignItems: "center", gap: 1.5, flexShrink: 0 }}
                >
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
                  tabIndex={-1}
                  variant="subtitle1"
                  data-testid="filters-page-heading"
                  sx={{ fontWeight: 800, color: "text.primary", lineHeight: 1.2, outline: "none" }}
                >
                  DeepPhe Patient Cohort Explorer
                </Typography>
                {/* Real text in an always-present live region: some screen readers don't announce
                    a changed aria-label. The visible count beside it is hidden from them. */}
                <Box component="span" role="status" sx={visuallyHidden} data-testid="patient-count-status">
                  {patientCountAriaLabel}
                </Box>
                {patientCountAriaLabel ? (
                  <Tooltip title={patientCountTooltip} describeChild>
                    <Box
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
                            <Box component="span" sx={barSwatchSx} data-testid="count-key-selected" />
                            <Box component="span" sx={{ fontWeight: 700, color: "text.primary" }}>
                              {isCountingSelected ? "Counting…" : formattedSelectedPatientCount}
                            </Box>
                            {isCountingSelected ? null : " selected"}
                            {hasTotalPatientCount ? (
                              <>
                                {" of "}
                                <Box component="span" sx={[barSwatchSx, totalBarSwatchSx]} data-testid="count-key-all" />
                                {`${formattedTotalPatientCount} patients`}
                              </>
                            ) : null}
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
                <Tooltip title={isExampleCardOpen ? "How to read a card (shown)" : "How to read a card"}>
                  <IconButton
                    id={`${exampleCardId}-toggle`}
                    size="small"
                    onClick={onToggleExampleCard}
                    aria-label="How to read a card"
                    aria-expanded={isExampleCardOpen}
                    aria-controls={isExampleCardOpen ? exampleCardId : undefined}
                    sx={getToggleButtonSx(isExampleCardOpen)}
                  >
                    <HelpOutlineIcon fontSize="small" />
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
                <DefaultSortControl
                  sortMode={defaultSortMode}
                  onChangeSortMode={onChangeDefaultSortMode}
                  getToggleButtonSx={getToggleButtonSx}
                />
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
                <AccessibilityMenu
                  fontScalePercentLabel={fontScalePercentLabel}
                  canDecreaseFontScale={canDecreaseFontScale}
                  canIncreaseFontScale={canIncreaseFontScale}
                  onChangeFontScale={onChangeFontScale}
                  highContrast={highContrast}
                  onToggleHighContrast={onToggleHighContrast}
                  reducedMotion={reducedMotion}
                  onToggleReducedMotion={onToggleReducedMotion}
                />
                <FeedbackWidget />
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
  defaultSortMode: PropTypes.oneOf(FILTER_SORT_MODES),
  onChangeDefaultSortMode: PropTypes.func,
  isExampleCardOpen: PropTypes.bool,
  onToggleExampleCard: PropTypes.func,
  exampleCardId: PropTypes.string,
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

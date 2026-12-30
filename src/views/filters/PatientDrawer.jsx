import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Alert, Box, Collapse, IconButton, Paper, Tab, Tabs, Tooltip, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CloseFullscreenIcon from "@mui/icons-material/CloseFullscreen";
import OpenInFullIcon from "@mui/icons-material/OpenInFull";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import EmbeddedPatientView from "../../components/EmbeddedPatientView";
import PatientGrid from "../../components/PatientGrid";
import { getOverlaySurface } from "../../utils/colorContrast";
import useBottomDockOffset from "../../hooks/useBottomDockOffset";
import { MONOSPACE_STACK, TYPE } from "../../constants/typography";

export default function PatientDrawer({
  isVisible = false,
  isMaximized = false,
  isExpanded = false,
  filterSummaryText = "",
  activeDrawerTab = 0,
  setActiveDrawerTab = undefined,
  openPatientIds = [],
  cohortSize = 0,
  isCountLoading = false,
  onClosePatientTab = undefined,
  panelId = "",
  patientGridRows = [],
  totalPatientGridPages = 0,
  currentPatientGridPage = 0,
  pageSize = 10,
  onPageChange = undefined,
  isTableLoading = false,
  pageError = "",
  onRetryPatientSummary = undefined,
  statusText = "",
  emptyStateHint = "",
  onOpenPatientTab = undefined,
  setIsExpanded = undefined,
  setIsMaximized = undefined,
}) {
  // Keep focused controls scrolled clear of this drawer. Not when maximized:
  // the drawer then fills the window and there is no room above it.
  const dockRef = useRef(null);
  useBottomDockOffset(dockRef, isVisible && !isMaximized);
  // True once the fold-away animation has finished. Until then the panels stay drawn, so the
  // drawer visibly closes instead of its contents vanishing first.
  const [isBodyFolded, setIsBodyFolded] = useState(!isExpanded);
  const isBodyShown = isExpanded || !isBodyFolded;
  const bodyId = `${panelId || "patient-grid-drawer"}-body`;

  // Opening or closing a patient tab can remove the control that had the focus, which drops the
  // focus to the top of the page. Then it goes to the tab now shown, or to the page heading when
  // the drawer itself closed. Focus that is anywhere else is left alone.
  const openPatientKey = openPatientIds.join("\n");
  const previousTabsRef = useRef({ activeDrawerTab, openPatientKey, isVisible });
  useEffect(() => {
    const previous = previousTabsRef.current;
    previousTabsRef.current = { activeDrawerTab, openPatientKey, isVisible };
    const tabsChanged =
      previous.activeDrawerTab !== activeDrawerTab || previous.openPatientKey !== openPatientKey;
    const closed = previous.isVisible && !isVisible;
    const activeElement = document.activeElement;
    const isFocusLost =
      !activeElement ||
      activeElement === document.body ||
      !activeElement.isConnected ||
      // In a panel that was just hidden. The browser moves the focus away a moment later.
      Boolean(activeElement.closest("[hidden]"));
    if (!(tabsChanged || closed) || !isFocusLost) {
      return;
    }
    const target = isVisible
      ? document.getElementById(`drawer-tab-${activeDrawerTab}`)
      : document.getElementById("filters-page-title");
    target?.focus();
  }, [activeDrawerTab, isVisible, openPatientKey]);

  if (!isVisible) {
    return null;
  }

  const toggleExpanded = () => {
    setIsExpanded?.((previousValue) => {
      const nextValue = !previousValue;
      if (!nextValue && isMaximized) {
        setIsMaximized?.(false);
      }
      return nextValue;
    });
  };
  // Choosing a tab while the drawer is folded opens it on that tab.
  const openIfFolded = () => {
    if (!isExpanded) {
      setIsExpanded?.(true);
    }
  };

  const cohortLabel = isCountLoading ? "…" : Math.max(0, Number(cohortSize) || 0).toLocaleString();
  const activePatientId = activeDrawerTab > 0 ? openPatientIds[activeDrawerTab - 1] || "" : "";

  return (
    <Box
      ref={dockRef}
      sx={{
        position: "fixed",
        left: isMaximized ? { xs: 4, md: 16 } : { xs: 4, md: 16, lg: "5%" },
        right: isMaximized ? { xs: 4, md: 16 } : { xs: 4, md: 16, lg: "5%" },
        bottom: { xs: 8, md: 16 },
        top: isMaximized ? { xs: 72, md: 84 } : "auto",
        zIndex: (theme) => theme.zIndex.modal - 1,
        pointerEvents: "none",
      }}
    >
      <Paper
        elevation={10}
        data-testid="patient-grid-drawer"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            if (isMaximized) {
              setIsMaximized?.(false);
              return;
            }
            if (isExpanded) {
              setIsExpanded?.(false);
            }
          }
        }}
        sx={{
          pointerEvents: "auto",
          overflow: "hidden",
          border: "1px solid",
          borderColor: "divider",
          borderRadius: { xs: 1, md: 2 },
          bgcolor: getOverlaySurface,
          boxShadow: (theme) => theme.shadows[12],
          maxHeight: isMaximized
            ? { xs: "calc(100vh - 88px)", md: "calc(100vh - 116px)" }
            : { xs: "72vh", md: "min(78vh, 820px)" },
          height: isMaximized ? { xs: "calc(100vh - 88px)", md: "calc(100vh - 116px)" } : "auto",
          transition: "box-shadow 0.2s ease, transform 0.2s ease",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Box
          // A click on the bar itself (not on a tab or button) opens or closes the drawer. Keyboard
          // users have the chevron button, which does the same.
          onClick={(event) => {
            if (event.target.closest('button, [role="tab"], [role="button"], input')) return;
            toggleExpanded();
          }}
          sx={{
            borderBottom: 1,
            borderColor: "divider",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            pr: 0.5,
            cursor: "pointer",
          }}
        >
          <Tabs
            value={activeDrawerTab}
            onChange={(_, nextTab) => setActiveDrawerTab?.(nextTab)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="Patient drawer tabs"
            sx={{
              minHeight: 36,
              flex: 1,
              minWidth: 0,
              "& .MuiTab-root": { minHeight: 36, py: 0.5, fontSize: TYPE.caption.fontSize },
            }}
          >
            <Tab
              label={
                <Box
                  component="span"
                  title={filterSummaryText ? `Filters: ${filterSummaryText}` : undefined}
                  sx={{ display: "flex", alignItems: "baseline", gap: 0.75, minWidth: 0 }}
                >
                  <Typography component="span" variant="caption" sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                    {`Selected Patients (${cohortLabel})`}
                  </Typography>
                  {filterSummaryText ? (
                    <Typography
                      component="span"
                      variant="caption"
                      color="text.secondary"
                      sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                    >
                      {`— ${filterSummaryText}`}
                    </Typography>
                  ) : null}
                </Box>
              }
              id="drawer-tab-0"
              onClick={openIfFolded}
              aria-controls="drawer-tabpanel-0"
              aria-label={
                filterSummaryText
                  ? `Selected Patients (${cohortLabel}) — ${filterSummaryText}`
                  : `Selected Patients (${cohortLabel})`
              }
              sx={{
                textTransform: "none",
                fontWeight: 600,
                maxWidth: { xs: 260, sm: 520, lg: 760 },
              }}
            />
            {openPatientIds.map((patientId, index) => (
              <Tab
                key={patientId}
                id={`drawer-tab-${index + 1}`}
                aria-controls={`drawer-tabpanel-${index + 1}`}
                onClick={openIfFolded}
                aria-label={`Patient ${patientId}. Press Delete or Backspace to close.`}
                onKeyDown={(event) => {
                  if (event.key === "Delete" || event.key === "Backspace") {
                    event.preventDefault();
                    onClosePatientTab?.(patientId, event);
                  }
                }}
                sx={{ textTransform: "none" }}
                label={
                  <Typography
                    component="span"
                    variant="caption"
                    sx={{ fontFamily: MONOSPACE_STACK, fontWeight: 500 }}
                  >
                    {patientId}
                  </Typography>
                }
              />
            ))}
          </Tabs>
          <Box
            role="group"
            aria-label="Drawer window controls"
            sx={{ display: "inline-flex", alignItems: "center", gap: 0.25, ml: 0.25 }}
          >
            {activePatientId ? (
              <Tooltip title={`Close patient tab ${activePatientId}`}>
                <IconButton
                  size="small"
                  aria-label={`Close patient tab for ${activePatientId}`}
                  onClick={(event) => onClosePatientTab?.(activePatientId, event)}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            ) : null}
            <Tooltip title={isExpanded ? "Collapse to the bar — Esc" : "Open the patient list"}>
              <IconButton
                size="small"
                aria-label={isExpanded ? "Collapse selected patients drawer" : "Expand selected patients drawer"}
                aria-expanded={isExpanded}
                aria-controls={bodyId}
                data-testid="patient-grid-drawer-minimize"
                onClick={toggleExpanded}
              >
                {isExpanded ? <KeyboardArrowDownIcon fontSize="small" /> : <KeyboardArrowUpIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
            <Tooltip title={isMaximized ? "Back to normal size — Esc" : "Fill the window"}>
              <IconButton
                size="small"
                aria-label={isMaximized ? "Restore selected patients drawer size" : "Maximize selected patients drawer"}
                aria-pressed={isMaximized}
                data-testid="patient-grid-drawer-maximize"
                onClick={() => {
                  setIsMaximized?.((previousValue) => {
                    const nextValue = !previousValue;
                    if (nextValue) {
                      setIsExpanded?.(true);
                    }
                    return nextValue;
                  });
                }}
              >
                {isMaximized ? <CloseFullscreenIcon fontSize="small" /> : <OpenInFullIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        <Collapse
          id={bodyId}
          in={isExpanded}
          timeout={200}
          onEnter={() => setIsBodyFolded(false)}
          onExited={() => setIsBodyFolded(true)}
          sx={{
            flex: "1 1 auto",
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            // Panels scroll inside; MUI would otherwise leave overflow visible once open.
            "&.MuiCollapse-root": { overflow: "hidden" },
            "& .MuiCollapse-wrapper, & .MuiCollapse-wrapperInner": {
              display: "flex",
              flexDirection: "column",
              flex: "1 1 auto",
              minHeight: 0,
              width: "100%",
            },
          }}
        >
          <Box
            role="tabpanel"
            id="drawer-tabpanel-0"
            aria-labelledby="drawer-tab-0"
            hidden={activeDrawerTab !== 0 || !isBodyShown}
            style={{ display: activeDrawerTab === 0 && isBodyShown ? "block" : "none" }}
            sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: { xs: 1, md: 1.5 }, py: 1 }}
          >
            {activeDrawerTab === 0 ? (
              <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
                {emptyStateHint ? (
                  <Alert severity="info" sx={{ mb: 1, flexShrink: 0 }}>
                    {emptyStateHint}
                  </Alert>
                ) : null}
                <PatientGrid
                  data={patientGridRows}
                  // A count for earlier filters is not this cohort's size while the new one loads.
                  cohortSize={isCountLoading ? 0 : cohortSize}
                  totalCohortCount={isCountLoading ? 0 : cohortSize}
                  totalPages={totalPatientGridPages}
                  currentPage={currentPatientGridPage}
                  pageSize={pageSize}
                  onPageChange={onPageChange}
                  isLoading={isTableLoading}
                  error={pageError}
                  onRetry={onRetryPatientSummary}
                  embedded
                  title=""
                  subtitle={statusText}
                  compactHeader
                  collapsiblePanelId={panelId}
                  onPatientOpen={onOpenPatientTab}
                  openPatientIds={openPatientIds}
                />
              </Box>
            ) : null}
          </Box>

          {openPatientIds.map((patientId, index) => (
            <Box
              key={patientId}
              role="tabpanel"
              id={`drawer-tabpanel-${index + 1}`}
              aria-labelledby={`drawer-tab-${index + 1}`}
              hidden={activeDrawerTab !== index + 1 || !isBodyShown}
              style={{
                display: activeDrawerTab === index + 1 && isBodyShown ? "flex" : "none",
              }}
              sx={{
                flex: 1,
                minHeight: 0,
                overflowX: "hidden",
                overflowY: "auto",
                overscrollBehavior: "contain",
                // No padding here: it would show as a strip of the drawer's color between the tabs
                // and the patient view's own background.
                flexDirection: "column",
              }}
            >
              {activeDrawerTab === index + 1 && isBodyShown ? <EmbeddedPatientView patientId={patientId} /> : null}
            </Box>
          ))}
        </Collapse>
      </Paper>
    </Box>
  );
}

PatientDrawer.propTypes = {
  isVisible: PropTypes.bool,
  isMaximized: PropTypes.bool,
  isExpanded: PropTypes.bool,
  filterSummaryText: PropTypes.string,
  activeDrawerTab: PropTypes.number,
  setActiveDrawerTab: PropTypes.func,
  openPatientIds: PropTypes.array,
  cohortSize: PropTypes.number,
  isCountLoading: PropTypes.bool,
  onClosePatientTab: PropTypes.func,
  panelId: PropTypes.string,
  patientGridRows: PropTypes.array,
  totalPatientGridPages: PropTypes.number,
  currentPatientGridPage: PropTypes.number,
  pageSize: PropTypes.number,
  onPageChange: PropTypes.func,
  isTableLoading: PropTypes.bool,
  pageError: PropTypes.string,
  onRetryPatientSummary: PropTypes.func,
  statusText: PropTypes.string,
  emptyStateHint: PropTypes.string,
  onOpenPatientTab: PropTypes.func,
  setIsExpanded: PropTypes.func,
  setIsMaximized: PropTypes.func,
};

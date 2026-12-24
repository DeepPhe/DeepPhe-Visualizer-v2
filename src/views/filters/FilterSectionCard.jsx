import React, { memo, useId } from "react";
import PropTypes from "prop-types";
import { Alert, Box, Button, Paper, Tooltip } from "@mui/material";
import HorizontalBarFilter from "../../components/HorizontalBarFilter";
import ConceptMarker from "../../components/ConceptMarker";
import { describeCardKind } from "../../constants/uiExplanations";
import { getAttributeLevelSuffix, parseAttributeClassKey } from "../../utils/attributeLevels";
import { ProfileBoundary, countRender, profilePropsComparator } from "../../utils/renderProfile";
import { TYPE } from "../../constants/typography";

// Profiling only: groups the chart timings by how many rows the chart has.
function rowCountBucket(rowCount) {
  return rowCount <= 30 ? "le30" : rowCount <= 300 ? "le300" : rowCount <= 2000 ? "le2000" : "gt2000";
}

function FilterSectionCard({
  classNameKey = "",
  classDisplayName = "",
  sectionLabel = "",
  classError = "",
  sortMode = "",
  density = "standard",
  data = [],
  selectedValues = [],
  selectedCount = 0,
  onSelectionChange = undefined,
  onRowToggleExpand = undefined,
  fontScale = 1,
  customSortOrder = [],
  inlinePatientIdsThreshold = 20,
  showBarBehindDots = false,
  barLengthMode = "scaled",
  barLengthTotal = null,
  patientCount = null,
  patientsWithValue = null,
  getPatientSummary = undefined,
  onOpenPatientDocumentView = undefined,
  onOpenFilterModal = undefined,
  filterType = "attributes",
  // The card's values come from concepts and from another source, so it is not marked as either.
  combinesSources = false,
  headerControl = null,
  labelColumnMaxShare = undefined,
  measureRef = undefined,
  cardOuterStyle = undefined,
  cardMarginBottom = 0,
  cardHeightCapPx = 0,
  // The card's height when not stretched into free space (its own, row-snapped
  // cap). Stretching changes the rendered height, so measurement reads this
  // instead of trusting an old reading of it.
  cardNaturalCapPx = 0,
  cardHeightOverride = undefined,
  cardSx = undefined,
  contentAreaSx = undefined,
  isCompactDensity = false,
}) {
  countRender("card");
  const isConceptCard = filterType === "concepts" && !combinesSources;
  const kindDescriptionId = useId();
  const kindExplanation = describeCardKind({
    filterType,
    level: parseAttributeClassKey(classNameKey).level,
    combinesSources,
  });
  const openButtonText = selectedCount > 0 ? `${selectedCount} selected` : "Details";
  // The level says which values the card counts, so it is never cut off; a long name is.
  const levelSuffix = filterType === "attributes" ? getAttributeLevelSuffix(classNameKey) : "";
  const hasLevelSuffix = Boolean(levelSuffix) && classDisplayName.endsWith(levelSuffix);
  const cardName = hasLevelSuffix ? classDisplayName.slice(0, -levelSuffix.length) : classDisplayName;
  return (
    <ProfileBoundary id="FilterSectionCard">
    <Paper
      elevation={0}
      className="filter-card"
      ref={measureRef}
      style={cardOuterStyle}
      data-card-margin-bottom={Math.round(cardMarginBottom)}
      data-card-height-cap={cardHeightCapPx}
      data-card-natural-cap={cardNaturalCapPx || undefined}
      data-card-height-override={cardHeightOverride}
      sx={cardSx}
    >
      <Box className="filter-card-content" sx={contentAreaSx}>
        <Box
          className="filter-card-body"
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 0,
            flex: 1,
            minHeight: 0,
          }}
        >
          {/* Opens on hover and on keyboard focus. Screen readers get the same text from the hidden copy,
              which is there before the tooltip opens. */}
          <Tooltip
            describeChild
            enterDelay={400}
            placement="top-start"
            title={
              kindExplanation ? (
                <>
                  <Box component="span" sx={{ display: "block", fontWeight: 600 }}>
                    {classDisplayName}
                  </Box>
                  {kindExplanation}
                </>
              ) : (
                ""
              )
            }
          >
            <Button
              className="filter-card-open-button"
              type="button"
              variant={selectedCount > 0 ? "contained" : "outlined"}
              onClick={() => onOpenFilterModal?.(filterType, classNameKey, classDisplayName)}
              // Starts with the visible text, so voice control can find the button by it (WCAG 2.5.3).
              aria-label={`${classDisplayName} ${openButtonText}, open ${isConceptCard ? "concept " : ""}filter`}
              aria-describedby={kindExplanation ? kindDescriptionId : undefined}
              sx={{
                justifyContent: "space-between",
                textTransform: "none",
                fontWeight: 700,
                flexShrink: 0,
                minHeight: isCompactDensity ? "max(24px, 1.5rem)" : "2rem",
                py: isCompactDensity ? 0 : 0.25,
                px: isCompactDensity ? 0.75 : 1.25,
                fontSize: isCompactDensity ? TYPE.caption.fontSize : undefined,
              }}
            >
              <Box
                component="span"
                sx={{
                  display: "flex",
                  flex: 1,
                  minWidth: 0,
                  whiteSpace: "pre",
                  textAlign: "left",
                  pr: 1,
                  // Enlarged, a long name takes a second line instead of being cut off. The level beside it
                  // has the same line height, so the two stay on one line.
                  ...(fontScale > 1 ? { lineHeight: 1.25 } : {}),
                }}
                title={kindExplanation ? undefined : classDisplayName}
              >
                <Box
                  component="span"
                  sx={{
                    minWidth: 0,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    ...(fontScale > 1 ? { whiteSpace: "pre-wrap" } : {}),
                  }}
                >
                  {cardName}
                </Box>
                {hasLevelSuffix ? (
                  <Box component="span" sx={{ flexShrink: 0 }}>
                    {levelSuffix}
                  </Box>
                ) : null}
              </Box>
              {isConceptCard ? <ConceptMarker sx={{ mr: 1 }} /> : null}
              <Box component="span" sx={{ flexShrink: 0 }}>
                {openButtonText}
              </Box>
            </Button>
          </Tooltip>
          {kindExplanation ? (
            <span id={kindDescriptionId} hidden>
              {kindExplanation}
            </span>
          ) : null}
          {headerControl}
          {classError ? <Alert severity="error">{classError}</Alert> : null}
          <ProfileBoundary id={`HorizontalBarFilter:${rowCountBucket(data.length)}`}>
          <HorizontalBarFilter
            key={`inline:${filterType}:${classNameKey}:${sortMode}`}
            className="filter-card-chart"
            title={classDisplayName}
            sectionLabel={sectionLabel}
            showTitle={false}
            allowCollapse={false}
            showSortDimensionToggle={false}
            showSortCycleButton={false}
            fillContainer
            density={density}
            data={data}
            selectedValues={selectedValues}
            keepSelectedInPlace
            onSelectionChange={onSelectionChange}
            onRowToggleExpand={onRowToggleExpand}
            fontScale={fontScale}
            defaultSort={sortMode}
            customSortOrder={customSortOrder}
            inlinePatientIdsThreshold={inlinePatientIdsThreshold}
            showBarBehindDots={showBarBehindDots}
            barLengthMode={barLengthMode}
            barLengthTotal={barLengthTotal}
            patientCount={patientCount}
            patientsWithValue={patientsWithValue}
            getPatientSummary={getPatientSummary}
            onOpenPatientDocumentView={onOpenPatientDocumentView}
            labelColumnMaxShare={labelColumnMaxShare}
          />
          </ProfileBoundary>
        </Box>
      </Box>
    </Paper>
    </ProfileBoundary>
  );
}

FilterSectionCard.propTypes = {
  classNameKey: PropTypes.string,
  classDisplayName: PropTypes.string,
  sectionLabel: PropTypes.string,
  classError: PropTypes.string,
  sortMode: PropTypes.string,
  density: PropTypes.string,
  data: PropTypes.array,
  selectedValues: PropTypes.array,
  selectedCount: PropTypes.number,
  onSelectionChange: PropTypes.func,
  onRowToggleExpand: PropTypes.func,
  fontScale: PropTypes.number,
  customSortOrder: PropTypes.array,
  inlinePatientIdsThreshold: PropTypes.number,
  showBarBehindDots: PropTypes.bool,
  barLengthMode: PropTypes.oneOf(["scaled", "absolute"]),
  barLengthTotal: PropTypes.number,
  patientCount: PropTypes.number,
  patientsWithValue: PropTypes.number,
  getPatientSummary: PropTypes.func,
  onOpenPatientDocumentView: PropTypes.func,
  onOpenFilterModal: PropTypes.func,
  filterType: PropTypes.string,
  combinesSources: PropTypes.bool,
  headerControl: PropTypes.node,
  labelColumnMaxShare: PropTypes.number,
  measureRef: PropTypes.oneOfType([PropTypes.func, PropTypes.object]),
  cardOuterStyle: PropTypes.object,
  cardMarginBottom: PropTypes.number,
  cardHeightCapPx: PropTypes.number,
  cardNaturalCapPx: PropTypes.number,
  cardHeightOverride: PropTypes.number,
  cardSx: PropTypes.object,
  contentAreaSx: PropTypes.object,
  isCompactDensity: PropTypes.bool,
};

export default memo(FilterSectionCard, profilePropsComparator("FilterSectionCard"));

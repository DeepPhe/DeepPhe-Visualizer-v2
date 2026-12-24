import React, { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { Box, Chip, Paper, Popper, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { getTintedTextColor } from "../utils/colorContrast";
import { TYPE } from "../constants/typography";

const NOOP = () => {};

const sectionLabelSx = {
  ...TYPE.badge,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: "text.secondary",
  mb: 0.4,
};

function joinNames(items = []) {
  return items.map((item) => item.name).filter(Boolean).join(" \u00b7 ");
}

const CHIP_TINT_OPACITY = 0.16;
const getChipSx = (tone) => ({
  bgcolor: (theme) => alpha(theme.palette[tone].main, CHIP_TINT_OPACITY),
  color: (theme) => getTintedTextColor(theme, theme.palette[tone].main, CHIP_TINT_OPACITY),
});

function sortByDocFreq(items) {
  return [...(Array.isArray(items) ? items : [])].sort((leftItem, rightItem) => {
    if ((rightItem.docFreq || 0) !== (leftItem.docFreq || 0)) {
      return (rightItem.docFreq || 0) - (leftItem.docFreq || 0);
    }
    return String(leftItem.name || "").localeCompare(String(rightItem.name || ""), undefined, {
      numeric: true,
      sensitivity: "base",
    });
  });
}

/**
 * Summary card for one patient dot. Its headings are DeepPhe's own attribute names. It stays open while the pointer is on it (`onPointerInside`
 * tells the owner) and Escape closes it without moving the pointer or the focus (WCAG 1.4.13).
 */
export default function PatientSummaryTooltip({
  id = undefined,
  open = false,
  anchorEl = null,
  summaryData = null,
  onClose = NOOP,
  onPointerInside = NOOP,
}) {
  const treatments = useMemo(() => sortByDocFreq(summaryData?.treatments), [summaryData?.treatments]);
  const procedures = useMemo(() => sortByDocFreq(summaryData?.procedures), [summaryData?.procedures]);

  const isShown = open && Boolean(anchorEl) && Boolean(summaryData);
  const [card, setCard] = useState(null);
  useEffect(() => {
    if (!isShown) {
      return undefined;
    }
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        // Only the card closes, not the dialog or drawer it is over.
        event.stopPropagation();
        onClose();
        return;
      }
      // The focus stays on the dot, so these keys scroll a card with more than fits (WCAG 2.1.1).
      if (card && (event.key === "PageDown" || event.key === "PageUp")) {
        if (card.scrollHeight > card.clientHeight + 1) {
          event.preventDefault();
          event.stopPropagation();
          card.scrollTop += (event.key === "PageDown" ? 0.8 : -0.8) * card.clientHeight;
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [card, isShown, onClose]);
  const [hasMore, setHasMore] = useState(false);
  useEffect(() => {
    setHasMore(Boolean(card) && card.scrollHeight > card.clientHeight + 1);
  }, [card, summaryData]);

  if (!summaryData) {
    return null;
  }

  const numericDocCount = Number(summaryData.docCount);
  const hasKnownDocCount = Number.isFinite(numericDocCount) && numericDocCount > 0;

  const activeDx = Array.isArray(summaryData.activeDx) ? summaryData.activeDx : [];
  const activeDxRows = activeDx.slice(0, 5);
  const extraDxCount = Math.max(0, activeDx.length - activeDxRows.length);
  const stagingText = joinNames(summaryData.staging);
  const biomarkersText = joinNames(summaryData.biomarkers);
  const activeFindings = Array.isArray(summaryData.activeFindings)
    ? summaryData.activeFindings
    : [];
  const negatedFindings = Array.isArray(summaryData.negatedFindings)
    ? summaryData.negatedFindings
    : [];
  const negatedDx = Array.isArray(summaryData.negatedDx) ? summaryData.negatedDx : [];

  return (
    <Popper
      id={id}
      role="tooltip"
      open={isShown}
      anchorEl={anchorEl}
      placement="bottom-start"
      onMouseEnter={onPointerInside}
      onMouseLeave={onClose}
      modifiers={[{ name: "offset", options: { offset: [0, 8] } }]}
      // Portaled to <body> with no z-index of its own, the card would sit under
      // the Details dialog (modal, 1300), the patient drawer and the sticky toolbar.
      sx={{ zIndex: (theme) => theme.zIndex.tooltip }}
    >
      <Paper
        ref={setCard}
        elevation={8}
        sx={{
          // At least 280 px, so it can still be read on a phone or zoomed in.
          width: "clamp(280px, 25vw, 420px)",
          maxWidth: "calc(100vw - 24px)",
          maxHeight: "50vh",
          overflowY: "auto",
          p: 1,
          border: "1px solid",
          borderColor: "divider",
          bgcolor: (theme) =>
            theme.palette.mode === "dark" ? "rgba(15, 23, 42, 0.98)" : "background.paper",
        }}
      >
        <Typography variant="subtitle2" component="p" sx={{ mb: 0.75 }}>
          Patient {summaryData.patientId}
          {hasKnownDocCount ? ` · ${numericDocCount} notes` : ""}
        </Typography>

        {activeDxRows.length > 0 ? (
          <Box sx={{ mb: 0.9 }}>
            <Typography sx={sectionLabelSx}>Cancers</Typography>
            {activeDxRows.map((item, index) => (
              <Box
                // Two cancers can have the same name.
                key={`${item.name}-${index}`}
                sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 0.35, flexWrap: "wrap" }}
              >
                <Typography variant="body2">
                  {item.name}
                  {item.site ? ` — ${item.site}` : ""}
                  {item.laterality ? `, ${item.laterality}` : ""}
                </Typography>
                {item.uncertain ? (
                  <Chip
                    size="small"
                    label="uncertain"
                    sx={{
                      height: "1.125rem",
                      ...TYPE.badge,
                      fontStyle: "italic",
                      ...getChipSx("warning"),
                    }}
                  />
                ) : null}
              </Box>
            ))}
            {extraDxCount > 0 ? (
              <Typography variant="caption" color="text.secondary">
                +{extraDxCount} more
              </Typography>
            ) : null}
          </Box>
        ) : null}

        {stagingText ? (
          <Box sx={{ mb: 0.9 }}>
            <Typography sx={sectionLabelSx}>Stage</Typography>
            <Typography variant="body2">{stagingText}</Typography>
          </Box>
        ) : null}

        {biomarkersText ? (
          <Box sx={{ mb: 0.9 }}>
            <Typography variant="body2">{biomarkersText}</Typography>
          </Box>
        ) : null}

        {[
          ["Treatments", treatments],
          ["Procedures", procedures],
        ].map(([label, items]) =>
          items.length > 0 ? (
            <Box key={label} sx={{ mb: 0.9 }}>
              <Typography sx={sectionLabelSx}>{label}</Typography>
              <Typography variant="body2">
                {items
                  .map((item) => `${item.name}${item.docFreq ? ` (×${item.docFreq})` : ""}`)
                  .join(" · ")}
              </Typography>
            </Box>
          ) : null
        )}

        {activeFindings.length > 0 || negatedFindings.length > 0 ? (
          <Box sx={{ mb: 0.4 }}>
            <Typography sx={sectionLabelSx}>Test Results</Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
              {activeFindings.map((item) => (
                <Typography key={`active-${item.name}`} variant="body2">
                  {item.name}
                </Typography>
              ))}
              {negatedFindings.map((item) => (
                <Chip
                  key={`negated-${item.name}`}
                  size="small"
                  label={`${item.name}: negated`}
                  sx={{
                    height: "1.125rem",
                    ...TYPE.badge,
                    ...getChipSx("error"),
                  }}
                />
              ))}
            </Box>
          </Box>
        ) : null}

        {/* Plain text, not a disclosure: nothing in this card can be reached with the keyboard. */}
        {negatedDx.length > 0 ? (
          <Box sx={{ mt: 0.4 }}>
            <Typography sx={sectionLabelSx}>Negated</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              {negatedDx.map((item) => item.name).join(", ")}
            </Typography>
          </Box>
        ) : null}
        {hasMore ? (
          <Typography
            data-testid="patient-summary-scroll-hint"
            variant="caption"
            sx={{
              position: "sticky",
              bottom: -8,
              display: "block",
              mx: -1,
              mb: -1,
              px: 1,
              py: 0.25,
              borderTop: "1px solid",
              borderColor: "divider",
              color: "text.secondary",
              bgcolor: (theme) => (theme.palette.mode === "dark" ? "rgb(15, 23, 42)" : "background.paper"),
            }}
          >
            Page Down for more
          </Typography>
        ) : null}
      </Paper>
    </Popper>
  );
}

PatientSummaryTooltip.propTypes = {
  id: PropTypes.string,
  open: PropTypes.bool,
  anchorEl: PropTypes.oneOfType([
    PropTypes.shape({
      nodeType: PropTypes.number,
    }),
    PropTypes.func,
  ]),
  summaryData: PropTypes.shape({
    patientId: PropTypes.string,
    docCount: PropTypes.number,
    activeDx: PropTypes.arrayOf(
      PropTypes.shape({
        name: PropTypes.string,
        site: PropTypes.string,
        laterality: PropTypes.string,
        uncertain: PropTypes.bool,
        docFreq: PropTypes.number,
      })
    ),
    negatedDx: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string })),
    staging: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string })),
    biomarkers: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string })),
    procedures: PropTypes.arrayOf(
      PropTypes.shape({
        name: PropTypes.string,
        docFreq: PropTypes.number,
      })
    ),
    treatments: PropTypes.arrayOf(
      PropTypes.shape({
        name: PropTypes.string,
        docFreq: PropTypes.number,
      })
    ),
    activeFindings: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string })),
    negatedFindings: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string })),
  }),
  onClose: PropTypes.func,
  onPointerInside: PropTypes.func,
};

import React from "react";
import PropTypes from "prop-types";
import { Box, IconButton, Paper, Tooltip, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ConceptMarker from "../../components/ConceptMarker";
import HorizontalBarFilter from "../../components/HorizontalBarFilter";
import { barSwatchSx, totalBarSwatchSx } from "./barSwatch";
import { TYPE } from "../../constants/typography";

// Made-up numbers, drawn by the same chart as the real cards.
const EXAMPLE_ROWS = Object.freeze([
  { label: "Left", value: 118, includedValue: 45 },
  { label: "Right", value: 96, includedValue: 30 },
]);
const EXAMPLE_CHART_HEIGHT_PX = 72;

const Term = ({ children }) => (
  <Box component="dt" sx={{ fontWeight: 600, color: "text.primary", whiteSpace: "nowrap" }}>
    {children}
  </Box>
);
Term.propTypes = { children: PropTypes.node.isRequired };

const Meaning = ({ children }) => (
  <Box component="dd" sx={{ m: 0, color: "text.secondary" }}>
    {children}
  </Box>
);
Meaning.propTypes = { children: PropTypes.node.isRequired };

/**
 * A sample filter card with each of its parts explained beside it, above the real ones. The sample is
 * a picture: the explanation says everything it shows, so screen readers and the keyboard skip it.
 */
function ExampleCard({ id, onClose, fontScale = 1 }) {
  const headingId = `${id}-heading`;
  return (
    <Paper
      id={id}
      component="section"
      elevation={0}
      aria-labelledby={headingId}
      sx={{ border: 1, borderColor: "divider", p: 1.25, width: "fit-content", maxWidth: "100%", boxSizing: "border-box" }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 0.75 }}>
        <Typography id={headingId} component="h2" variant="subtitle2">
          How to read a card, with a filter on
        </Typography>
        <Tooltip title="Close">
          <IconButton size="small" onClick={onClose} aria-label="Close how to read a card">
            <CloseIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 2 }}>
        <Box
          aria-hidden="true"
          // React 18 passes only the string form of `inert`.
          inert=""
          sx={{
            flex: "0 1 18.75rem",
            minWidth: 0,
            width: "18.75rem",
            maxWidth: "100%",
            p: 1,
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
            bgcolor: "background.default",
          }}
        >
          <Typography component="p" variant="subtitle2" sx={{ mb: 0.5 }}>
            Example
          </Typography>
          <HorizontalBarFilter
            title="Example"
            showTitle={false}
            allowCollapse={false}
            showSortCycleButton={false}
            data={EXAMPLE_ROWS}
            height={EXAMPLE_CHART_HEIGHT_PX}
            fontScale={fontScale}
          />
        </Box>
        <Box
          component="dl"
          sx={{
            m: 0,
            flex: "1 1 20rem",
            maxWidth: "38.75rem",
            display: "grid",
            gridTemplateColumns: "max-content minmax(0, 1fr)",
            columnGap: 1.5,
            rowGap: 0.5,
            fontSize: TYPE.body.fontSize,
            lineHeight: 1.4,
          }}
        >
          <Term>Left</Term>
          <Meaning>The value. Click it to select patients who have it.</Meaning>
          <Term>
            <Box component="span" aria-hidden="true" sx={barSwatchSx} />
            <Box component="span" aria-hidden="true" sx={[barSwatchSx, totalBarSwatchSx]} />
            Bar
          </Term>
          <Meaning>The two numbers: solid for the first, light for the second.</Meaning>
          <Term>45</Term>
          <Meaning>The first number: selected patients who have the value.</Meaning>
          <Term>of 118</Term>
          <Meaning>
            The second number: all patients who have the value, selected or not. With no filter on, this is the
            only number.
          </Meaning>
          <Term>Total 75 of 214</Term>
          <Meaning>The rows added up. A patient with two of the values is counted in both.</Meaning>
          <Term>(Cancer), (Tumor)</Term>
          <Meaning>After a card&apos;s name: an attribute, a value DeepPhe gave to a cancer or tumor.</Meaning>
          <Term>
            <ConceptMarker />
          </Term>
          <Meaning>Beside a card&apos;s name: a concept, a term DeepPhe found in the notes.</Meaning>
        </Box>
      </Box>
    </Paper>
  );
}

ExampleCard.propTypes = {
  id: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  fontScale: PropTypes.number,
};

export default React.memo(ExampleCard);

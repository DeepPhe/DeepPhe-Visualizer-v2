import React from "react";
import PropTypes from "prop-types";
import { Box, Tooltip, Typography } from "@mui/material";
import { DEMOGRAPHIC_FIELD_EXPLANATIONS } from "../../constants/uiExplanations";
import { MONOSPACE_STACK } from "../../constants/typography";

/**
 * The patient's demographics as label-over-value fields in one wrapping row:
 * first and last encounter, birth date, gender, age at diagnosis,
 * race/ethnicity and cancer types. It draws no surface or title of its own;
 * PatientDemographicsPanel gives it both.
 */
export default function PatientOverviewStrip({ entries = [] }) {
  if (entries.length === 0) {
    return null;
  }

  return (
    <Box
      data-testid="patient-overview-strip"
      sx={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        // Space, not rules, separates the fields, so wrapped lines start flush left.
        columnGap: 3.5,
        rowGap: 0.75,
        minWidth: 0,
      }}
    >
      {entries.map((entry) => (
        <Box
          key={`${entry.label || "patient-id"}-${entry.value}`}
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: 0.25,
          }}
        >
          {entry.label && DEMOGRAPHIC_FIELD_EXPLANATIONS[entry.label] ? (
            <Tooltip title={DEMOGRAPHIC_FIELD_EXPLANATIONS[entry.label]}>
              <Typography
                variant="caption"
                color="text.secondary"
                tabIndex={0}
                sx={{ cursor: "help", borderBottom: "1px dotted", borderColor: "text.disabled" }}
              >
                {entry.label}
              </Typography>
            </Tooltip>
          ) : entry.label ? (
            <Typography variant="caption" color="text.secondary">
              {entry.label}
            </Typography>
          ) : null}
          <Typography
            variant="body2"
            sx={{
              fontWeight: 600,
              fontFamily: entry.monospace ? MONOSPACE_STACK : undefined,
            }}
          >
            {entry.value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

PatientOverviewStrip.propTypes = {
  entries: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string,
      value: PropTypes.string,
      monospace: PropTypes.bool,
    })
  ),
};

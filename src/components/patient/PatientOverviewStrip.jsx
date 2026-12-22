import React from "react";
import PropTypes from "prop-types";
import { Box, Tooltip, Typography } from "@mui/material";
import { DEMOGRAPHIC_FIELD_EXPLANATIONS } from "../../constants/uiExplanations";
import { getPatientSectionChrome } from "./patientSectionChrome";

/**
 * The patient's demographics as label-over-value fields in one wrapping row:
 * first and last encounter, birth date, gender, age at diagnosis,
 * race/ethnicity and cancer types. It draws no surface of its own, so it sits
 * inside a section header (the Cancer and Tumor Detail title row) instead of
 * taking a row of its own.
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
        columnGap: 2,
        rowGap: 0.75,
        minWidth: 0,
      }}
    >
      {entries.map((entry, index) => (
        <Box
          key={`${entry.label || "patient-id"}-${entry.value}`}
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: 0.25,
            // A subtle left divider keeps the fields legible when they wrap.
            ...(index > 0
              ? {
                  pl: 2,
                  borderLeft: 1,
                  borderColor: (theme) => getPatientSectionChrome(theme).rule,
                }
              : {}),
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
              fontFamily: entry.monospace ? "ui-monospace, monospace" : undefined,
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

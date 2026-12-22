import React from "react";
import PropTypes from "prop-types";
import { Card, CardContent, CardHeader, Typography } from "@mui/material";
import PatientOverviewStrip from "./PatientOverviewStrip";
import usePatientViewPresentation from "../../hooks/usePatientViewPresentation";
import { PATIENT_VIEW_TYPE } from "../../constants/patientViewTypography";
import { SECTION_HEADER_SX } from "./patientSectionChrome";

/**
 * The patient's demographics as a titled section, matching the Cancer and Tumor
 * Detail section it sits beside.
 */
export default function PatientDemographicsPanel({ entries = [] }) {
  const { isImproved } = usePatientViewPresentation();

  return (
    <Card data-testid="patient-demographics-section" elevation={0} sx={{ border: 0, borderRadius: 0 }}>
      <CardHeader
        disableTypography
        title={
          <Typography
            variant="subtitle1"
            component="h2"
            sx={{
              fontWeight: 800,
              fontSize: "0.95rem",
              // As tall as a header with a fold button, so side-by-side titles line up.
              display: "flex",
              alignItems: "center",
              minHeight: 30,
              ...(isImproved ? PATIENT_VIEW_TYPE.panelTitle : {}),
            }}
          >
            Demographics
          </Typography>
        }
        sx={{ py: 0.45, px: 1, ...(isImproved ? SECTION_HEADER_SX : {}) }}
      />
      <CardContent
        sx={{
          px: 1,
          pt: 0,
          "&:last-child": { pb: 0.55 },
          ...(isImproved ? { px: 1.5, "&:last-child": { pb: 1.25 } } : {}),
        }}
      >
        <PatientOverviewStrip entries={entries} />
      </CardContent>
    </Card>
  );
}

PatientDemographicsPanel.propTypes = {
  entries: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string,
      value: PropTypes.string,
      monospace: PropTypes.bool,
    })
  ),
};

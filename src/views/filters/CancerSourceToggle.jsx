import React from "react";
import PropTypes from "prop-types";
import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { CANCER_SOURCE } from "../../hooks/useFilterPagePreferences";

const OPTIONS = [
  { value: CANCER_SOURCE.OMOP, label: "OMOP" },
  { value: CANCER_SOURCE.NLP, label: "NLP (DeepPhe)" },
  { value: CANCER_SOURCE.BOTH, label: "Both" },
];

/** Which diagnoses the Cancer card lists. It does not change which patients are selected. */
export default function CancerSourceToggle({ value, onChange }) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={value}
      // Clicking the chosen one again would report null: one of them always stays on.
      onChange={(event, next) => next && onChange(next)}
      aria-label="Source of the cancer diagnoses"
      sx={{ alignSelf: "flex-start", flexShrink: 0, mt: 0.5 }}
    >
      {OPTIONS.map((option) => (
        <ToggleButton
          key={option.value}
          value={option.value}
          sx={{
            textTransform: "none",
            minHeight: 24,
            py: 0,
            px: 1,
            fontSize: "0.75rem",
            color: "text.primary",
            // Bold as well as tinted, so the chosen one does not depend on color.
            "&.Mui-selected": { color: "text.primary", fontWeight: 700 },
          }}
        >
          {option.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

CancerSourceToggle.propTypes = {
  value: PropTypes.oneOf(Object.values(CANCER_SOURCE)).isRequired,
  onChange: PropTypes.func.isRequired,
};

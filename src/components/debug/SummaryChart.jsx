import React from "react";
import PropTypes from "prop-types";
import { alpha, useTheme } from "@mui/material/styles";
import { BarChart } from "@mui/x-charts/BarChart";
import { sortDistributionAlphanumerically } from "../../utils/dataProcessing";
import FilterableValueCountTable from "./FilterableValueCountTable";
import { TYPE, typePx } from "../../constants/typography";
import { useTextScale } from "../../utils/textSize";

const MAX_BAR_CHART_VALUES = 12;

function SummaryChart({ distribution }) {
  const theme = useTheme();
  const textScale = useTextScale();
  const sortedDistribution = sortDistributionAlphanumerically(distribution);

  if (sortedDistribution.length > MAX_BAR_CHART_VALUES) {
    return <FilterableValueCountTable rows={sortedDistribution} />;
  }

  return (
    <BarChart
      height={260 * Math.max(1, textScale)}
      grid={{ horizontal: true }}
      yAxis={[
        {
          width: 84 * Math.max(1, textScale),
          tickLabelStyle: {
            fontSize: typePx(TYPE.caption, textScale),
            fill: theme.palette.text.secondary,
          },
          valueFormatter: (value) => Number(value).toLocaleString(),
        },
      ]}
      xAxis={[
        {
          scaleType: "band",
          data: sortedDistribution.map((item) => item.label),
          tickLabelStyle: {
            angle: -35,
            textAnchor: "end",
            fontSize: typePx(TYPE.caption, textScale),
            fill: theme.palette.text.secondary,
          },
        },
      ]}
      series={[
        {
          data: sortedDistribution.map((item) => item.count),
          color: alpha(theme.palette.primary.main, 0.85),
        },
      ]}
      margin={{ top: 16, right: 12, bottom: 86 * Math.max(1, textScale), left: 88 }}
      sx={{
        ".MuiChartsGrid-line": {
          stroke: theme.palette.grey[300],
          strokeDasharray: "4 4",
        },
      }}
    />
  );
}

SummaryChart.propTypes = {
  distribution: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      count: PropTypes.number,
    })
  ),
};

export default SummaryChart;

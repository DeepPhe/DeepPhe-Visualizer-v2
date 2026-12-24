import { GRID_ATTRIBUTE_COLUMNS } from "../../views/filters/patientSummaryNormalization";
import React from "react";
import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { MONOSPACE_STACK } from "../../constants/typography";

const MIN_TOOLTIP_TEXT_LENGTH = 25;

function getAgeSortValue(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : Number.POSITIVE_INFINITY;
}

function getDocumentCountValue(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue >= 0 ? numericValue : 0;
}

function getSummaryDisplayValue(summary) {
  if (typeof summary === "string") {
    const text = summary.trim();
    return text || "—";
  }

  const text = String(summary?.display || "").trim();
  return text || "—";
}

function getSummaryOverflowCount(summary) {
  const numericOverflow = Number(summary?.overflow);
  return Number.isFinite(numericOverflow) && numericOverflow > 0 ? numericOverflow : 0;
}

function shouldShowTooltip(fullValue = "") {
  return String(fullValue || "").trim().length >= MIN_TOOLTIP_TEXT_LENGTH;
}

function renderTruncatedCell({ displayValue, fullValue, align = "left", muted = false }) {
  const textValue = String(displayValue ?? "").trim() || "—";
  const tooltipValue = String(fullValue ?? "").trim() || textValue;

  return (
    <Tooltip title={tooltipValue} disableHoverListener={!shouldShowTooltip(tooltipValue)}>
      <Typography
        component="span"
        variant="body2"
        noWrap
        sx={{
          display: "block",
          width: "100%",
          maxWidth: "100%",
          overflow: "hidden",
          textOverflow: "ellipsis",
          textAlign: align,
          color: muted ? "text.secondary" : "text.primary",
        }}
      >
        {textValue}
      </Typography>
    </Tooltip>
  );
}

function renderSummaryCell(summary) {
  const displayValue = getSummaryDisplayValue(summary);
  const overflowCount = getSummaryOverflowCount(summary);
  const fullValue = String(summary?.full || displayValue || "").trim() || "—";

  return (
    <Tooltip title={fullValue} disableHoverListener={!shouldShowTooltip(fullValue)}>
      <Box
        component="span"
        sx={{
          display: "inline-flex",
          alignItems: "baseline",
          gap: 0.75,
          maxWidth: "100%",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        <Typography component="span" variant="body2">
          {displayValue}
        </Typography>
        {overflowCount > 0 ? (
          <Typography component="span" variant="body2" color="text.secondary">
            +{overflowCount} more
          </Typography>
        ) : null}
      </Box>
    </Tooltip>
  );
}

export function attributeColumnId(attributeName) {
  return `attribute:${attributeName}`;
}

export function createColumns({ onToggleRow, textScale = 1 }) {
  // Wider for larger text, never narrower: the widths below are for 100%.
  const widthScale = Math.max(1, textScale);
  const columns = [
    {
      id: "expand",
      header: () => (
        <Box component="span" sx={visuallyHidden}>
          Row details
        </Box>
      ),
      size: 40,
      minSize: 40,
      maxSize: 40,
      meta: { exportable: false, pinned: true, stickyLeft: 0 },
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
      cell: ({ row }) => {
        if (!row.getCanExpand()) {
          return null;
        }

        const actionLabel = row.getIsExpanded() ? "Collapse row details" : "Expand row details";
        return (
          // To the right: above or below, it would cover the next row's chevron.
          <Tooltip title={actionLabel} placement="right">
            <IconButton
              size="small"
              onClick={(event) => {
                event.stopPropagation();
                onToggleRow(row.id);
              }}
              aria-label={actionLabel}
              sx={{
                p: 0.25,
                "&:focus-visible": {
                  outline: (theme) => `2px solid ${theme.palette.primary.main}`,
                  outlineOffset: 2,
                },
              }}
            >
              <ChevronRightIcon
                fontSize="small"
                sx={{
                  transform: row.getIsExpanded() ? "rotate(90deg)" : "rotate(0deg)",
                  transition: "transform 0.18s ease",
                }}
              />
            </IconButton>
          </Tooltip>
        );
      },
    },
    {
      accessorKey: "patientId",
      id: "patientId",
      header: "Patient ID",
      size: 200,
      minSize: 130,
      meta: { pinned: true, stickyLeft: 40 },
      cell: ({ getValue }) => {
        const value = String(getValue() || "");
        return (
          <Tooltip title={value} disableHoverListener={!shouldShowTooltip(value)}>
            <Typography
              component="span"
              variant="body2"
              noWrap
              sx={{
                display: "block",
                width: "100%",
                maxWidth: "100%",
                overflow: "hidden",
                textOverflow: "ellipsis",
                fontFamily: MONOSPACE_STACK,
              }}
            >
              {value}
            </Typography>
          </Tooltip>
        );
      },
    },
    {
      accessorKey: "docCount",
      id: "docCount",
      header: "Document Count",
      size: 160,
      minSize: 130,
      sortingFn: (rowA, rowB, columnId) =>
        getDocumentCountValue(rowA.getValue(columnId)) - getDocumentCountValue(rowB.getValue(columnId)),
      cell: ({ getValue }) => {
        const documentCount = getDocumentCountValue(getValue());
        return renderTruncatedCell({
          displayValue: documentCount.toLocaleString(),
          fullValue: documentCount.toLocaleString(),
          align: "right",
        });
      },
    },
    {
      accessorKey: "ageAtDx",
      id: "ageAtDx",
      header: "Age at Dx",
      size: 90,
      minSize: 85,
      sortingFn: (rowA, rowB, columnId) =>
        getAgeSortValue(rowA.getValue(columnId)) - getAgeSortValue(rowB.getValue(columnId)),
      cell: ({ getValue }) => {
        const value = getValue();
        const textValue = value === null || value === undefined || value === "" ? "—" : String(value);
        return renderTruncatedCell({
          displayValue: textValue,
          fullValue: textValue,
          align: "right",
        });
      },
    },
    {
      accessorKey: "gender",
      id: "gender",
      header: "Gender",
      size: 85,
      minSize: 80,
      cell: ({ getValue }) =>
        renderTruncatedCell({
          displayValue: String(getValue() || "—"),
          fullValue: String(getValue() || "—"),
        }),
    },
    {
      accessorKey: "race",
      id: "race",
      header: "Race",
      size: 100,
      minSize: 90,
      cell: ({ getValue }) =>
        renderTruncatedCell({
          displayValue: String(getValue() || "—"),
          fullValue: String(getValue() || "—"),
        }),
    },
    {
      accessorKey: "ethnicity",
      id: "ethnicity",
      header: "Ethnicity",
      size: 125,
      minSize: 110,
      cell: ({ getValue }) =>
        renderTruncatedCell({
          displayValue: String(getValue() || "—"),
          fullValue: String(getValue() || "—"),
        }),
    },
    {
      accessorKey: "cancerType",
      id: "cancerType",
      header: "Cancer Type",
      size: 110,
      minSize: 100,
      cell: ({ getValue }) =>
        renderTruncatedCell({
          displayValue: String(getValue() || "—"),
          fullValue: String(getValue() || "—"),
        }),
    },
    {
      accessorKey: "stage",
      id: "stage",
      header: "Stage",
      size: 110,
      minSize: 100,
      sortingFn: (rowA, rowB) =>
        Number(rowA.original?.stageSortRank ?? Number.NEGATIVE_INFINITY) -
        Number(rowB.original?.stageSortRank ?? Number.NEGATIVE_INFINITY),
      cell: ({ getValue }) =>
        renderTruncatedCell({
          displayValue: String(getValue() || "—"),
          fullValue: String(getValue() || "—"),
        }),
    },
    {
      accessorKey: "grade",
      id: "grade",
      header: "Grade",
      size: 75,
      minSize: 70,
      cell: ({ getValue }) =>
        renderTruncatedCell({
          displayValue: String(getValue() || "—"),
          fullValue: String(getValue() || "—"),
        }),
    },
    {
      accessorKey: "activeDx",
      id: "activeDx",
      header: "Cancers",
      size: 200,
      minSize: 150,
      cell: ({ row, getValue }) =>
        renderTruncatedCell({
          displayValue: String(getValue() || "—"),
          fullValue: String(getValue() || "—"),
          muted: Boolean(row.original?.activeDxMeta?.historic),
        }),
    },
    ...GRID_ATTRIBUTE_COLUMNS.map((attributeName) => ({
      accessorFn: (row) => row?.attributeSummaries?.[attributeName]?.full || "",
      id: attributeColumnId(attributeName),
      header: attributeName,
      size: 190,
      minSize: 150,
      meta: {
        exportValue: (row) => row?.original?.attributeSummaries?.[attributeName]?.full || "",
      },
      cell: ({ row }) => renderSummaryCell(row.original?.attributeSummaries?.[attributeName]),
    })),
  ];
  return columns.map((column) => ({
    ...column,
    size: column.size * widthScale,
    minSize: column.minSize * widthScale,
    ...(column.maxSize ? { maxSize: column.maxSize * widthScale } : {}),
    ...(column.meta?.stickyLeft
      ? { meta: { ...column.meta, stickyLeft: column.meta.stickyLeft * widthScale } }
      : {}),
  }));
}

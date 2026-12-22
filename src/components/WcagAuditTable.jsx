import React from "react";
import PropTypes from "prop-types";
import { Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import { visuallyHidden } from "@mui/utils";

/** WCAG criteria with their level and audit result, one per row. */
export default function WcagAuditTable({ caption, criteria }) {
  return (
    <Table size="small" sx={{ "& th, & td": { px: { xs: 0.5, sm: 2 }, verticalAlign: "top" } }}>
      <caption style={visuallyHidden}>{caption}</caption>
      <TableHead>
        <TableRow>
          <TableCell>Criterion</TableCell>
          <TableCell>Level</TableCell>
          <TableCell>Result</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {criteria.map((criterion) => (
          <TableRow key={criterion.id}>
            <TableCell component="th" scope="row">
              <Typography component="span" variant="body2" sx={{ display: "block", fontWeight: 600 }}>
                {criterion.id} {criterion.name}
              </Typography>
              {criterion.note ? (
                <Typography component="span" variant="body2" color="text.secondary" sx={{ display: "block" }}>
                  {criterion.note}
                </Typography>
              ) : null}
            </TableCell>
            <TableCell>{criterion.level}</TableCell>
            <TableCell>{criterion.result}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

WcagAuditTable.propTypes = {
  caption: PropTypes.string.isRequired,
  criteria: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      level: PropTypes.string.isRequired,
      result: PropTypes.string.isRequired,
      note: PropTypes.string,
    })
  ).isRequired,
};

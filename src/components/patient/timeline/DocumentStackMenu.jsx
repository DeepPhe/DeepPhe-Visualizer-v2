import React from "react";
import PropTypes from "prop-types";
import { Box, ListSubheader, Menu, MenuItem, Typography } from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import { TYPE } from "../../../constants/typography";

/**
 * The documents of one collapsed stack on the document timeline, in date order, each of which can
 * be opened. Closing it gives the focus back to the element that had it when the menu opened.
 */
export default function DocumentStackMenu({
  open,
  documents,
  position = null,
  selectedDocumentId = "",
  onSelect,
  onClose,
}) {
  const [firstDocument] = documents;
  const title = firstDocument
    ? `${documents.length} documents · Episode: ${firstDocument.episodeLabel}`
    : "";

  return (
    <Menu
      open={open}
      onClose={onClose}
      anchorReference="anchorPosition"
      anchorPosition={position || undefined}
      MenuListProps={{ dense: true, "aria-label": title }}
      slotProps={{ paper: { sx: { maxHeight: 360, maxWidth: "min(26.25rem, calc(100vw - 32px))" } } }}
      data-testid="document-timeline-stack-menu"
    >
      <ListSubheader
        component="div"
        role="presentation"
        sx={{ py: 0.5, lineHeight: 1.35, color: "text.secondary", bgcolor: "background.paper" }}
      >
        <Box sx={TYPE.label}>{title}</Box>
        <Box sx={{ ...TYPE.axisTick, mt: 0.25 }}>Select to open</Box>
      </ListSubheader>
      {documents.map((document) => {
        const isOpen = document.id === selectedDocumentId;
        const label = `${document.dateLabel} · ${document.type}`;
        return (
          <MenuItem
            key={document.id}
            selected={isOpen}
            onClick={() => onSelect(document.id)}
            aria-label={`${label}, ${document.name}${isOpen ? ", currently open" : ""}`}
            data-document-id={document.id}
            sx={{ py: 0.5, gap: 0.5 }}
          >
            <CheckIcon
              fontSize="small"
              color="primary"
              sx={{ visibility: isOpen ? "visible" : "hidden", flexShrink: 0 }}
            />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: isOpen ? 700 : 500 }}>
                {label}
              </Typography>
              {/* Tells documents of one date apart. */}
              <Typography variant="caption" noWrap component="div" color="text.secondary">
                {document.name}
              </Typography>
            </Box>
          </MenuItem>
        );
      })}
    </Menu>
  );
}

DocumentStackMenu.propTypes = {
  open: PropTypes.bool.isRequired,
  documents: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      type: PropTypes.string.isRequired,
      dateLabel: PropTypes.string.isRequired,
      episodeLabel: PropTypes.string.isRequired,
    })
  ).isRequired,
  position: PropTypes.shape({ top: PropTypes.number, left: PropTypes.number }),
  selectedDocumentId: PropTypes.string,
  onSelect: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

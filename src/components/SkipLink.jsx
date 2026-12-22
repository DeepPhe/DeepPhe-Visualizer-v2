import React from "react";
import PropTypes from "prop-types";
import { Box } from "@mui/material";

/** First Tab stop on a page: jumps over the toolbar. Hidden until it has focus. */
export default function SkipLink({ targetId, children }) {
  return (
    <Box
      component="a"
      href={`#${targetId}`}
      onClick={(event) => {
        // Move focus without touching the URL: the router would treat a new hash as navigation.
        event.preventDefault();
        const target = document.getElementById(targetId);
        target?.focus();
        target?.scrollIntoView?.({ block: "start" });
      }}
      sx={{
        position: "fixed",
        top: 8,
        left: 8,
        zIndex: (theme) => theme.zIndex.tooltip,
        px: 1.5,
        py: 1,
        borderRadius: 1,
        bgcolor: "primary.main",
        color: "primary.contrastText",
        fontWeight: 600,
        transform: "translateY(-200%)",
        "&:focus": { transform: "none", outline: "2px solid", outlineColor: "text.primary", outlineOffset: 2 },
      }}
    >
      {children}
    </Box>
  );
}

SkipLink.propTypes = {
  targetId: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

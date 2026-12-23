import React from "react";
import PropTypes from "prop-types";
import { ButtonBase, Stack, Tooltip, Typography } from "@mui/material";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import EpisodeMarkerIcon from "./EpisodeMarker";
import {
  describeHiddenDocuments,
  EPISODE_HIDE_EXPLANATION,
  EPISODE_KEY_LABEL,
  EPISODE_SHOW_EXPLANATION,
  STACKED_DOCUMENTS_KEY_LABEL,
} from "../../../constants/uiExplanations";

/**
 * How many documents are hidden. The element stays on the page while it is empty, so that screen
 * readers announce the text when it appears.
 */
export function HiddenDocumentsNote({ hiddenCount, totalCount }) {
  return (
    <Typography
      variant="caption"
      role="status"
      data-testid="document-timeline-hidden-note"
      sx={{ color: "text.primary", fontWeight: 600 }}
    >
      {hiddenCount > 0 ? describeHiddenDocuments(hiddenCount, totalCount) : ""}
    </Typography>
  );
}

HiddenDocumentsNote.propTypes = {
  hiddenCount: PropTypes.number.isRequired,
  totalCount: PropTypes.number.isRequired,
};

/** Two outlined dots, one above the other. Not filled, so they don't suggest an episode. */
function StackedDocumentsIcon({ color }) {
  return (
    <svg width={12} height={20} viewBox="0 0 12 20" aria-hidden="true" focusable="false">
      <circle cx={6} cy={5} r={3.75} fill="none" stroke={color} strokeWidth={1.5} />
      <circle cx={6} cy={15} r={3.75} fill="none" stroke={color} strokeWidth={1.5} />
    </svg>
  );
}

StackedDocumentsIcon.propTypes = { color: PropTypes.string.isRequired };

/**
 * The document timeline's key: each episode's marker, which is also the button that hides or shows
 * that episode's documents, and what a stack of markers means.
 */
export default function EpisodeKey({
  episodes,
  hiddenEpisodes,
  onToggleEpisode,
  hasStacks = false,
  strokeColor,
  textColor,
}) {
  return (
    <>
      <Stack
        direction="row"
        alignItems="center"
        flexWrap="wrap"
        useFlexGap
        sx={{ columnGap: 0.5, rowGap: 0.25 }}
        data-testid="document-timeline-episode-key"
        role="group"
        aria-label="Document marker shapes and colors by episode. Press an episode to hide or show its documents."
      >
        <Typography variant="caption" color="text.secondary">
          {EPISODE_KEY_LABEL}
        </Typography>
        {episodes.map((episode) => {
          const isHidden = hiddenEpisodes.has(episode.label);
          return (
            <Tooltip
              key={episode.key}
              title={isHidden ? EPISODE_SHOW_EXPLANATION : EPISODE_HIDE_EXPLANATION}
              describeChild
            >
              <ButtonBase
                onClick={() => onToggleEpisode(episode.label)}
                aria-pressed={!isHidden}
                data-episode-toggle={episode.label}
                sx={{
                  gap: 0.5,
                  minHeight: 24,
                  px: 0.5,
                  borderRadius: 0.75,
                  "&:hover": { bgcolor: "action.hover" },
                  "&:focus-visible": {
                    outline: (theme) => `2px solid ${theme.palette.primary.main}`,
                  },
                }}
              >
                {isHidden ? (
                  <VisibilityOffOutlinedIcon
                    aria-hidden="true"
                    sx={{ fontSize: 14, color: "text.secondary" }}
                  />
                ) : (
                  <EpisodeMarkerIcon
                    episodeLabel={episode.label}
                    color={episode.color}
                    strokeColor={strokeColor}
                  />
                )}
                <Typography
                  component="span"
                  variant="caption"
                  color="text.secondary"
                  sx={{ textDecoration: isHidden ? "line-through" : "none" }}
                >
                  {`${episode.label} (${episode.count})`}
                </Typography>
              </ButtonBase>
            </Tooltip>
          );
        })}
      </Stack>
      {hasStacks ? (
        <Stack
          direction="row"
          spacing={0.5}
          alignItems="center"
          data-testid="document-timeline-stack-key"
        >
          <StackedDocumentsIcon color={textColor} />
          <Typography variant="caption" color="text.secondary">
            {STACKED_DOCUMENTS_KEY_LABEL}
          </Typography>
        </Stack>
      ) : null}
    </>
  );
}

EpisodeKey.propTypes = {
  episodes: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      count: PropTypes.number.isRequired,
      color: PropTypes.string.isRequired,
    })
  ).isRequired,
  hiddenEpisodes: PropTypes.instanceOf(Set).isRequired,
  onToggleEpisode: PropTypes.func.isRequired,
  hasStacks: PropTypes.bool,
  strokeColor: PropTypes.string.isRequired,
  textColor: PropTypes.string.isRequired,
};

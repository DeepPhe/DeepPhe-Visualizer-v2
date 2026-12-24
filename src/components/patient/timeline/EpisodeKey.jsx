import React from "react";
import PropTypes from "prop-types";
import { Box, ButtonBase, Stack, Tooltip, Typography } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import EpisodeMarkerIcon from "./EpisodeMarker";
import { KEY_SIZE } from "../../../hooks/useTimelineKeyFit";
import {
  COLLAPSE_STACKS_EXPLANATION,
  COLLAPSE_STACKS_LABEL,
  describeHiddenDocuments,
  describeHiddenDocumentsShort,
  EPISODE_EMPTY_EXPLANATION,
  EPISODE_HIDE_EXPLANATION,
  EPISODE_KEY_LABEL,
  EPISODE_KEY_SHORT_LABEL,
  EPISODE_SHOW_EXPLANATION,
  EXPAND_STACKS_EXPLANATION,
  STACKED_DOCUMENTS_EXPLANATION,
  STACKED_DOCUMENTS_KEY_LABEL,
} from "../../../constants/uiExplanations";
import { TYPE, typePx } from "../../../constants/typography";

// Only where the header has no room for the names. The full name stays in the tooltip and in the
// button's accessible name.
const EPISODE_ABBREVIATIONS = {
  "Pre-diagnostic": "Pre-diag.",
  Diagnostic: "Diag.",
  "Medical Decision-making": "Med. Dec.",
  Treatment: "Treat.",
  Unknown: "Unk.",
};

/**
 * How many documents are hidden. The element stays on the page while it is empty, so that screen
 * readers announce the text when it appears.
 */
export function HiddenDocumentsNote({ hiddenCount, totalCount, sx = undefined }) {
  return (
    <Typography
      variant="caption"
      role="status"
      data-testid="document-timeline-hidden-note"
      sx={{ color: "text.primary", fontWeight: 600, ...sx }}
    >
      {hiddenCount > 0 ? describeHiddenDocuments(hiddenCount, totalCount) : ""}
    </Typography>
  );
}

HiddenDocumentsNote.propTypes = {
  hiddenCount: PropTypes.number.isRequired,
  totalCount: PropTypes.number.isRequired,
  sx: PropTypes.object,
};

/**
 * The words in front of the key: what it is or, while an episode is hidden, how many documents
 * that hides. As wide as the longer of the two, so hiding an episode moves nothing.
 */
function EpisodeKeyLabel({ size, align, hiddenCount, totalCount }) {
  const isFull = size === KEY_SIZE.FULL;
  const label = isFull ? EPISODE_KEY_LABEL : EPISODE_KEY_SHORT_LABEL;
  const describe = isFull ? describeHiddenDocuments : describeHiddenDocumentsShort;
  const cell = { gridArea: "1 / 1", whiteSpace: "nowrap" };
  const noteStyle = { ...cell, color: "text.primary", fontWeight: 600 };

  return (
    <Box
      sx={{
        display: "inline-grid",
        alignItems: "center",
        justifyItems: align,
        flexShrink: 0,
        position: "relative",
        mr: 0.5,
      }}
    >
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ ...cell, visibility: hiddenCount > 0 ? "hidden" : "visible" }}
      >
        {label}
      </Typography>
      <Typography variant="caption" aria-hidden="true" sx={{ ...noteStyle, visibility: "hidden" }}>
        {describe(totalCount, totalCount)}
      </Typography>
      {hiddenCount > 0 ? (
        <Typography
          variant="caption"
          aria-hidden="true"
          data-testid="document-timeline-hidden-note-visible"
          sx={noteStyle}
        >
          {describe(hiddenCount, totalCount)}
        </Typography>
      ) : null}
      <HiddenDocumentsNote
        hiddenCount={hiddenCount}
        totalCount={totalCount}
        sx={visuallyHidden}
      />
    </Box>
  );
}

EpisodeKeyLabel.propTypes = {
  size: PropTypes.string.isRequired,
  align: PropTypes.string.isRequired,
  hiddenCount: PropTypes.number.isRequired,
  totalCount: PropTypes.number.isRequired,
};

// 18 by 20 px at 100% text size.
const ICON_SIZE = { width: "1.125rem", height: "1.25rem", flexShrink: 0 };

/** Two outlined dots, one above the other. Not filled, so they don't suggest an episode. */
function StackedDocumentsIcon({ color }) {
  return (
    <svg style={ICON_SIZE} viewBox="-3 0 18 20" aria-hidden="true" focusable="false">
      <circle cx={6} cy={5} r={3.75} fill="none" stroke={color} strokeWidth={1.5} />
      <circle cx={6} cy={15} r={3.75} fill="none" stroke={color} strokeWidth={1.5} />
    </svg>
  );
}

StackedDocumentsIcon.propTypes = { color: PropTypes.string.isRequired };

/** One outlined dot with "n" on it, where a collapsed stack has its number of documents. As wide
 *  as StackedDocumentsIcon, so pressing the button moves nothing. */
function CollapsedStackIcon({ color }) {
  return (
    <svg style={ICON_SIZE} viewBox="0 0 18 20" aria-hidden="true" focusable="false">
      <circle cx={9} cy={10} r={7.75} fill="none" stroke={color} strokeWidth={1.5} />
      <text x={9} y={13} textAnchor="middle" fontSize={typePx(TYPE.badge)} fontWeight={700} fill={color}>
        n
      </text>
    </svg>
  );
}

CollapsedStackIcon.propTypes = { color: PropTypes.string.isRequired };

const ITEM_SX = { gap: 0.375, minHeight: "max(24px, 1.5rem)", px: 0.25, borderRadius: 0.75, flexShrink: 0 };

const focusRing = (theme) => `2px solid ${theme.palette.primary.main}`;

/** One episode: a button that hides or shows its documents, or a disabled one when it has none. */
function EpisodeKeyItem({ episode, size, isHidden, onToggle, strokeColor, emptyColor }) {
  const isEmpty = episode.count === 0;
  const abbreviation =
    size === KEY_SIZE.COMPACT ? EPISODE_ABBREVIATIONS[episode.label] : undefined;
  const action = isEmpty
    ? EPISODE_EMPTY_EXPLANATION
    : isHidden
      ? EPISODE_SHOW_EXPLANATION
      : EPISODE_HIDE_EXPLANATION;

  const button = (
    <ButtonBase
      onClick={() => onToggle(episode.label)}
      disabled={isEmpty}
      aria-pressed={isEmpty ? undefined : !isHidden}
      data-episode-toggle={episode.label}
      sx={{
        ...ITEM_SX,
        "&:hover": { bgcolor: "action.hover" },
        "&:focus-visible": { outline: focusRing },
      }}
    >
      {isHidden && !isEmpty ? (
        <VisibilityOffOutlinedIcon
          aria-hidden="true"
          sx={{ fontSize: "1.125rem", color: "text.secondary" }}
        />
      ) : (
        <EpisodeMarkerIcon
          episodeLabel={episode.label}
          color={isEmpty ? emptyColor : episode.color}
          strokeColor={strokeColor}
          hollow={isEmpty}
        />
      )}
      <Typography
        component="span"
        variant="caption"
        sx={{
          whiteSpace: "nowrap",
          // Fainter without documents, but still 4.5:1: the "(0)" is there to be read.
          color: isEmpty || isHidden ? "text.secondary" : "text.primary",
          textDecoration: isHidden && !isEmpty ? "line-through" : "none",
        }}
      >
        {`${abbreviation || episode.label} (${episode.count})`}
      </Typography>
      {/* Added to the visible text, not in place of it, so speech input still finds the button. */}
      {abbreviation || isEmpty ? (
        <Box component="span" sx={visuallyHidden}>
          {[abbreviation ? episode.label : "", isEmpty ? "no documents" : ""]
            .filter(Boolean)
            .map((part) => `, ${part}`)
            .join("")}
        </Box>
      ) : null}
    </ButtonBase>
  );

  return (
    // Above the key, because below it is the chart's first row of markers.
    <Tooltip
      title={abbreviation ? `${episode.label}: ${action}` : action}
      placement="top"
      describeChild
    >
      {/* A disabled button fires no events, so the tooltip needs a wrapper. */}
      {isEmpty ? (
        <Box component="span" sx={{ display: "inline-flex", flexShrink: 0 }}>
          {button}
        </Box>
      ) : (
        button
      )}
    </Tooltip>
  );
}

/**
 * What a stack of markers means and, when the patient has a stack that can be collapsed, the
 * button that collapses them all and expands them again. Its symbol shows the current state.
 */
function StackKeyItem({ size, isCollapsed, onToggle, color }) {
  const isButton = Boolean(onToggle);
  const explanation = !isButton
    ? STACKED_DOCUMENTS_EXPLANATION
    : isCollapsed
      ? EXPAND_STACKS_EXPLANATION
      : COLLAPSE_STACKS_EXPLANATION;
  const label = isButton ? COLLAPSE_STACKS_LABEL : STACKED_DOCUMENTS_KEY_LABEL;
  const content = (
    <>
      {isButton && isCollapsed ? (
        <CollapsedStackIcon color={color} />
      ) : (
        <StackedDocumentsIcon color={color} />
      )}
      {size === KEY_SIZE.FULL ? (
        <Typography component="span" variant="caption" sx={{ color, whiteSpace: "nowrap" }}>
          {label}
        </Typography>
      ) : null}
    </>
  );
  const sx = {
    ...ITEM_SX,
    justifyContent: "center",
    "&:focus-visible": { outline: focusRing },
  };

  return (
    <Tooltip title={explanation} placement="top" describeChild={isButton}>
      {isButton ? (
        <ButtonBase
          onClick={onToggle}
          aria-pressed={isCollapsed}
          aria-label={label}
          data-testid="document-timeline-stack-toggle"
          sx={{
            ...sx,
            minWidth: 26,
            // The border says it is a button; the other symbols have a name beside them.
            border: 1,
            borderColor: color,
            bgcolor: isCollapsed ? "action.selected" : "transparent",
            "&:hover": { bgcolor: "action.hover" },
          }}
        >
          {content}
        </ButtonBase>
      ) : (
        <Stack
          direction="row"
          alignItems="center"
          tabIndex={0}
          role="note"
          aria-label={explanation}
          data-testid="document-timeline-stack-key"
          sx={{ ...sx, minWidth: 24, cursor: "help" }}
        >
          {content}
        </Stack>
      )}
    </Tooltip>
  );
}

StackKeyItem.propTypes = {
  size: PropTypes.string.isRequired,
  isCollapsed: PropTypes.bool.isRequired,
  onToggle: PropTypes.func,
  color: PropTypes.string.isRequired,
};

const episodeShape = PropTypes.shape({
  key: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  count: PropTypes.number.isRequired,
  color: PropTypes.string.isRequired,
});

EpisodeKeyItem.propTypes = {
  episode: episodeShape.isRequired,
  size: PropTypes.string.isRequired,
  isHidden: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
  strokeColor: PropTypes.string.isRequired,
  emptyColor: PropTypes.string.isRequired,
};

/**
 * The document timeline's key: each episode's marker, which is also the button that hides or shows
 * that episode's documents, and what a stack of markers means. `size` (KEY_SIZE) shortens its
 * words, never its episodes or their counts. Without `onToggleStacks`, the symbol for stacks only
 * explains them. `labelAlign` is the side of its space the label keeps
 * to: "end", next to the episodes, or "start", under the title.
 */
export default function EpisodeKey({
  episodes,
  hiddenEpisodes,
  onToggleEpisode,
  hiddenCount,
  totalCount,
  size = KEY_SIZE.FULL,
  labelAlign = "end",
  hasStacks = false,
  areStacksCollapsed = false,
  onToggleStacks = undefined,
  strokeColor,
  textColor,
}) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      flexWrap="inherit"
      useFlexGap
      sx={{ columnGap: 0.25, rowGap: 0.25 }}
      data-testid="document-timeline-episode-key"
      data-key-size={size}
      role="group"
      aria-label="Document marker shapes and colors by episode. Press an episode to hide or show its documents."
    >
      <EpisodeKeyLabel
        size={size}
        align={labelAlign}
        hiddenCount={hiddenCount}
        totalCount={totalCount}
      />
      {episodes.map((episode) => (
        <EpisodeKeyItem
          key={episode.key}
          episode={episode}
          size={size}
          isHidden={hiddenEpisodes.has(episode.label)}
          onToggle={onToggleEpisode}
          strokeColor={strokeColor}
          emptyColor={textColor}
        />
      ))}
      {hasStacks ? (
        <StackKeyItem
          size={size}
          isCollapsed={areStacksCollapsed}
          onToggle={onToggleStacks}
          color={textColor}
        />
      ) : null}
    </Stack>
  );
}

EpisodeKey.propTypes = {
  episodes: PropTypes.arrayOf(episodeShape).isRequired,
  hiddenEpisodes: PropTypes.instanceOf(Set).isRequired,
  onToggleEpisode: PropTypes.func.isRequired,
  hiddenCount: PropTypes.number.isRequired,
  totalCount: PropTypes.number.isRequired,
  size: PropTypes.oneOf(Object.values(KEY_SIZE)),
  labelAlign: PropTypes.oneOf(["start", "end"]),
  hasStacks: PropTypes.bool,
  areStacksCollapsed: PropTypes.bool,
  onToggleStacks: PropTypes.func,
  strokeColor: PropTypes.string.isRequired,
  textColor: PropTypes.string.isRequired,
};

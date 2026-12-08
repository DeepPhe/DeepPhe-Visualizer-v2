import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Alert, Box, CircularProgress, Tooltip, Typography } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import CancerTumorSummaryCard from "./patient/CancerTumorSummaryCard";
import PatientDocumentsCard from "./patient/PatientDocumentsCard";
import PatientDocumentDrawer from "./patient/PatientDocumentDrawer";
import EventRelationTimelineCard from "./patient/EventRelationTimelineCard";
import TimelineLinkProvider from "./patient/timeline/TimelineLinkProvider";
import PatientViewPresentationToggle from "./patient/PatientViewPresentationToggle";
import PatientSummaryCard from "./patient/PatientSummaryCard";
import { getInstances } from "../controllers/omap";
import { loadPatientFilterSummary } from "../controllers/patient";
import { shouldShowEventRelationTimeline } from "../controllers/eventRelationTimeline";
import { usePatientData } from "../hooks/usePatientData";
import { asRowArray, getValueFromRow } from "../utils/dataProcessing";
import { resolveFactSelection } from "../utils/patientView/factLinking";
import { findDocumentIdsForConceptIds } from "../utils/patientView/documentMentions";
import { resolveSummarySelection } from "../utils/patientView/summarySelection";
import usePatientViewPresentation from "../hooks/usePatientViewPresentation";
import { getPatientSectionChrome, SECTION_RADIUS } from "./patient/patientSectionChrome";
import { DEMOGRAPHIC_FIELD_EXPLANATIONS } from "../constants/uiExplanations";
import { formatDisplayDate } from "../utils/patientView/displayDate";

/**
 * @typedef {Object} SelectionContext
 * @property {"auto"|"timeline"|"fact"|"related-document"|"summary"} source
 * @property {string|null} [documentType]   - report type, e.g. "NOTE"
 * @property {string|null} [documentDate]   - formatted date string, e.g. "2010/02/05"
 * @property {string|null} [episodeLabel]   - e.g. "Treatment"
 * @property {string|null} [categoryName]   - fact category, e.g. "Location"
 * @property {string|null} [prettyName]     - fact value, e.g. "Upper-Outer Quadrant of the Breast"
 * @property {boolean}     [isTumorLevel]   - true when fact is on a tumor, not the cancer
 * @property {number|null} [cancerIndex]    - 1-based position in cancerSummary array
 * @property {number|null} [tumorIndex]     - 1-based position in cancer's tumor list
 * @property {number}      [documentCount]  - number of source documents for a summary item
 */

const DETAIL_SECTION_DEFINITIONS = [
  { key: "diagnoses", label: "Diagnoses" },
  { key: "staging", label: "Staging" },
  { key: "grading", label: "Grading" },
  { key: "biomarkers", label: "Biomarkers" },
  { key: "treatments", label: "Treatments" },
  { key: "procedures", label: "Procedures" },
  { key: "findings", label: "Findings" },
  { key: "behavior", label: "Behavior" },
];

const DETAIL_FLAG_DEFINITIONS = [
  { key: "negated", label: "Negated", color: "error" },
  { key: "historic", label: "Historic", color: "default" },
  { key: "uncertain", label: "Uncertain", color: "warning" },
  { key: "conflicted", label: "Conflicted", color: "info" },
];

function getKnownValue(value) {
  const normalizedValue = String(value || "").trim();
  if (!normalizedValue) {
    return "";
  }
  if (/^(unknown|n\/a|na|none|null|-)$/i.test(normalizedValue)) {
    return "";
  }
  return normalizedValue;
}

function toUniqueKnownValues(values = []) {
  return [
    ...new Set(
      (Array.isArray(values) ? values : [])
        .map((value) => getKnownValue(value))
        .filter(Boolean)
    ),
  ];
}

function toArray(value) {
  return Array.isArray(value) ? value : [];
}

function parseSummaryJsonObject(value) {
  let nextValue = value;
  for (let parsePass = 0; parsePass < 3; parsePass += 1) {
    if (!nextValue) {
      return null;
    }

    if (typeof nextValue === "object") {
      return nextValue;
    }

    if (typeof nextValue === "string") {
      const trimmedValue = nextValue.trim();
      if (!trimmedValue) {
        return null;
      }

      try {
        nextValue = JSON.parse(trimmedValue);
        continue;
      } catch {
        return null;
      }
    }

    return null;
  }

  return typeof nextValue === "object" && nextValue ? nextValue : null;
}

function normalizePatientSummaryRows(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.data)) {
    return payload.data;
  }

  if (Array.isArray(payload?.summaries)) {
    return payload.summaries;
  }

  if (Array.isArray(payload?.rows)) {
    return payload.rows;
  }

  return [];
}

function resolvePatientSummaryPayload(summaryResponse, patientId) {
  const normalizedPatientId = String(patientId || "").trim();
  const summaryRows = normalizePatientSummaryRows(summaryResponse);
  const matchingRow = summaryRows.find((row) => {
    const rowPatientId = String(row?.patient_id ?? row?.patientId ?? "").trim();
    return rowPatientId && rowPatientId === normalizedPatientId;
  }) || summaryRows[0];

  if (!matchingRow) {
    return null;
  }

  return parseSummaryJsonObject(
    matchingRow?.json_text ??
      matchingRow?.jsonText ??
      matchingRow?.summary_json ??
      matchingRow?.summaryJson ??
      matchingRow
  );
}

function getSummaryDetailSections(rawPatientSummary) {
  return DETAIL_SECTION_DEFINITIONS.map((section) => ({
    ...section,
    items: toArray(rawPatientSummary?.[section.key]),
  })).filter((section) => section.items.length > 0);
}

function toCancerTypeDisplayValue(value) {
  const normalizedValue = String(value || "").trim();
  if (!normalizedValue) {
    return "";
  }

  const upperValue = normalizedValue.toUpperCase();
  if (upperValue === "B") return "Breast";
  if (upperValue === "M") return "Melanoma";
  if (upperValue === "O") return "Ovarian Cancer";
  return normalizedValue;
}

function getOmopValuesForAttribute(attribute, payload) {
  const rows = asRowArray(payload);
  const values = rows.map((row) => getValueFromRow(attribute, row));
  if (String(attribute || "").toUpperCase() === "CANCER") {
    return toUniqueKnownValues(values.map(toCancerTypeDisplayValue));
  }
  return toUniqueKnownValues(values);
}

const EMPTY_OMOP_DETAILS = Object.freeze({
  gender: "",
  race: "",
  ethnicity: "",
  ageAtDx: "",
  cancerTypes: [],
});

function normalizePatientConfidenceThreshold(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(numericValue)));
}

async function loadPatientOmopDetails(patientId) {
  const normalizedPatientId = String(patientId || "").trim();
  if (!normalizedPatientId) {
    return EMPTY_OMOP_DETAILS;
  }

  const attributes = ["GENDER", "RACE", "ETHNICITY", "AGE_AT_DX", "CANCER"];
  const results = await Promise.allSettled(
    attributes.map((attribute) =>
      getInstances(attribute, { patientId: normalizedPatientId })
    )
  );

  const valuesByAttribute = {};
  attributes.forEach((attribute, index) => {
    const result = results[index];
    valuesByAttribute[attribute] =
      result?.status === "fulfilled"
        ? getOmopValuesForAttribute(attribute, result.value)
        : [];
  });

  return {
    gender: valuesByAttribute.GENDER?.[0] || "",
    race: valuesByAttribute.RACE?.[0] || "",
    ethnicity: valuesByAttribute.ETHNICITY?.[0] || "",
    ageAtDx: valuesByAttribute.AGE_AT_DX?.[0] || "",
    cancerTypes: valuesByAttribute.CANCER || [],
  };
}

export default function EmbeddedPatientView({ patientId = "" }) {
  const theme = useTheme();
  const { isImproved } = usePatientViewPresentation();
  const { patientData, timelineData, cancerSummary, isLoading, errorMessage, loadPatient } =
    usePatientData();
  const [factSelection, setFactSelection] = useState(null);
  // When embedded in the cohort view's Selected Patients drawer, the document
  // viewer opens inside that panel rather than over the page. Discovered from
  // the DOM so the panel needs no knowledge of this view.
  const [documentDrawerContainer, setDocumentDrawerContainer] = useState(null);
  const setRootNode = useCallback((node) => {
    setDocumentDrawerContainer(
      node ? node.closest('[data-testid="patient-grid-drawer"]') : null
    );
  }, []);
  // Shared between the event relation timeline and the document viewer, the way
  // the alpha shares `clickedTerms` across the patient layout.
  const [timelineConceptIds, setTimelineConceptIds] = useState([]);
  const [summarySelection, setSummarySelection] = useState(null);
  const [selectedDocumentId, setSelectedDocumentId] = useState("");
  const [isDocumentDrawerOpen, setIsDocumentDrawerOpen] = useState(false);
  const [selectionContext, setSelectionContext] = useState(null);
  // Each patient panel can be collapsed independently. All start
  // expanded; collapsing is opt-in and preserves the multi-panel comparison
  // workflow (e.g. keep the timeline + document open, hide the rest).
  const [collapsedSections, setCollapsedSections] = useState({
    cancer: false,
    timeline: false,
    eventTimeline: false,
    summary: false,
  });
  const toggleSection = useCallback((sectionKey) => {
    setCollapsedSections((previous) => ({
      ...previous,
      [sectionKey]: !previous[sectionKey],
    }));
  }, []);
  const panelIdBase = useId();
  const cancerPanelId = `${panelIdBase}-cancer`;
  const timelinePanelId = `${panelIdBase}-timeline`;
  const eventTimelinePanelId = `${panelIdBase}-event-relation-timeline`;
  const summaryPanelId = `${panelIdBase}-summary`;
  const omopRequestIdRef = useRef(0);
  const patientSummaryRequestIdRef = useRef(0);
  const [omopDetails, setOmopDetails] = useState(EMPTY_OMOP_DETAILS);
  const [patientSummaryData, setPatientSummaryData] = useState(null);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0);
  // The document viewer has its own threshold (default 0: show everything), separate from
  // the Patient Summary's slider.
  const [viewerConfidenceThreshold, setViewerConfidenceThreshold] = useState(0);
  const handleViewerConfidenceThresholdChange = useCallback((nextValue) => {
    setViewerConfidenceThreshold(normalizePatientConfidenceThreshold(nextValue));
  }, []);
  const handleConfidenceThresholdChange = useCallback((nextValue) => {
    setConfidenceThreshold(normalizePatientConfidenceThreshold(nextValue));
  }, []);

  useEffect(() => {
    const normalizedId = String(patientId || "").trim();
    if (!normalizedId) {
      setFactSelection(null);
      setSummarySelection(null);
      setSelectedDocumentId("");
      setIsDocumentDrawerOpen(false);
      setTimelineConceptIds([]);
      setSelectionContext(null);
      setOmopDetails(EMPTY_OMOP_DETAILS);
      setPatientSummaryData(null);
      setConfidenceThreshold(0);
      setViewerConfidenceThreshold(0);
      return undefined;
    }

    setConfidenceThreshold(0);
    setViewerConfidenceThreshold(0);

    loadPatient(normalizedId).then((result) => {
      if (!result) return;
      setFactSelection(null);
      setSummarySelection(null);
      setSelectedDocumentId("");
      setIsDocumentDrawerOpen(false);
      setTimelineConceptIds([]);
      setSelectionContext(null);
    });

    return undefined;
  }, [patientId, loadPatient]);

  useEffect(() => {
    const normalizedId = String(patientId || "").trim();
    if (!normalizedId) {
      setPatientSummaryData(null);
      return undefined;
    }

    const requestId = patientSummaryRequestIdRef.current + 1;
    patientSummaryRequestIdRef.current = requestId;

    const run = async () => {
      try {
        const summaryPayload = await loadPatientFilterSummary([normalizedId]);
        if (patientSummaryRequestIdRef.current !== requestId) {
          return;
        }
        setPatientSummaryData(resolvePatientSummaryPayload(summaryPayload, normalizedId));
      } catch {
        if (patientSummaryRequestIdRef.current !== requestId) {
          return;
        }
        setPatientSummaryData(null);
      }
    };

    run();
    return undefined;
  }, [patientId]);

  useEffect(() => {
    const normalizedId = String(patientId || "").trim();
    if (!normalizedId) {
      setOmopDetails(EMPTY_OMOP_DETAILS);
      return undefined;
    }

    const requestId = omopRequestIdRef.current + 1;
    omopRequestIdRef.current = requestId;

    const run = async () => {
      const nextOmopDetails = await loadPatientOmopDetails(normalizedId);
      if (omopRequestIdRef.current !== requestId) {
        return;
      }
      setOmopDetails(nextOmopDetails);
    };

    run();
    return undefined;
  }, [patientId]);

  const selectedDocument = useMemo(() => {
    if (!selectedDocumentId) return null;
    const documents = Array.isArray(patientData?.documents) ? patientData.documents : [];
    return documents.find((doc) => doc.id === selectedDocumentId) || null;
  }, [patientData, selectedDocumentId]);

  const resolveCancerTumorIndex = useCallback(
    (cancerId, tumorId) => {
      const normalizedCancerId = String(cancerId || "").trim();
      const normalizedTumorId = String(tumorId || "").trim();

      if (!normalizedCancerId) {
        return { cancerIndex: null, tumorIndex: null };
      }

      const cancerIndex = cancerSummary.findIndex(
        (cancer) =>
          String(cancer?.cancerId || cancer?.title || "").trim() === normalizedCancerId
      );

      if (cancerIndex === -1) {
        return { cancerIndex: null, tumorIndex: null };
      }

      if (!normalizedTumorId) {
        return { cancerIndex: cancerIndex + 1, tumorIndex: null };
      }

      const tumors = Array.isArray(cancerSummary[cancerIndex]?.tumors?.listViewData)
        ? cancerSummary[cancerIndex].tumors.listViewData
        : [];

      const tumorIndex = tumors.findIndex(
        (tumor) => String(tumor?.id || "").trim() === normalizedTumorId
      );

      return {
        cancerIndex: cancerIndex + 1,
        tumorIndex: tumorIndex === -1 ? null : tumorIndex + 1,
      };
    },
    [cancerSummary]
  );

  const patientOverviewEntries = useMemo(() => {
    const demographics = patientData?.demographics || {};
    const raceValue = getKnownValue(omopDetails?.race) || getKnownValue(demographics?.race);
    const ethnicityValue =
      getKnownValue(omopDetails?.ethnicity) || getKnownValue(demographics?.ethnicity);
    const genderValue = getKnownValue(omopDetails?.gender) || getKnownValue(demographics?.gender);
    const ageAtDxValue = getKnownValue(omopDetails?.ageAtDx);
    const cancerTypes = toUniqueKnownValues(omopDetails?.cancerTypes);
    const cancerTypesLabel = cancerTypes.join(", ");
    const raceEthnicity = [raceValue, ethnicityValue].filter(Boolean).join(" / ");

    return [
      getKnownValue(demographics?.firstEncounterDate)
        ? { label: "First Encounter", value: formatDisplayDate(getKnownValue(demographics?.firstEncounterDate)) }
        : null,
      getKnownValue(demographics?.lastEncounterDate)
        ? { label: "Last Encounter", value: formatDisplayDate(getKnownValue(demographics?.lastEncounterDate)) }
        : null,
      getKnownValue(demographics?.birthDate)
        ? { label: "Birth Date", value: formatDisplayDate(getKnownValue(demographics?.birthDate)) }
        : null,
      genderValue ? { label: "Gender", value: genderValue } : null,
      ageAtDxValue ? { label: "Age at Dx", value: ageAtDxValue } : null,
      raceEthnicity ? { label: "Race/Ethnicity", value: raceEthnicity } : null,
      cancerTypesLabel ? { label: "Cancer Type(s)", value: cancerTypesLabel } : null,
    ].filter(Boolean);
  }, [omopDetails, patientData]);

  const patientSummarySections = useMemo(
    () => getSummaryDetailSections(patientSummaryData || patientData?.rawPatient || patientData),
    [patientData, patientSummaryData]
  );
  const eventRelatedDocumentIds = useMemo(
    () =>
      findDocumentIdsForConceptIds(
        patientData?.documents,
        patientData?.concepts,
        timelineConceptIds
      ),
    [patientData, timelineConceptIds]
  );

  // Timeline report metadata keyed by document id, for labeling the document
  // picker with the same "type · date" the timeline shows.
  const reportById = useMemo(() => {
    const map = new Map();
    (timelineData?.reportData || []).forEach((report) => {
      const id = String(report?.id || "").trim();
      if (id) {
        map.set(id, report);
      }
    });
    return map;
  }, [timelineData]);

  // Resolve each summary item to its source documents from the local mention
  // graph so it can open the document viewer on click. Items that can't be
  // tied to any source document keep no selection and render non-interactive.
  const enrichedSummarySections = useMemo(
    () =>
      patientSummarySections.map((section) => ({
        ...section,
        items: section.items.map((item) => {
          const selection = resolveSummarySelection(patientData, item, {
            sectionKey: section.key,
            sectionLabel: section.label,
          });
          if (!selection) {
            return item;
          }
          const documentRanking = selection.documentRanking.map((entry) => {
            const report = reportById.get(entry.documentId);
            return {
              ...entry,
              type: String(report?.type || entry.document?.type || "").trim(),
              formattedDate: String(report?.formattedDate || entry.document?.date || "").trim(),
            };
          });
          return {
            ...item,
            selection: { ...selection, documentRanking },
            documentIds: selection.documentIds,
          };
        }),
      })),
    [patientSummarySections, patientData, reportById]
  );

  // Picking a fact or a summary item selects its concepts once. The viewer does not re-apply
  // them, so what the user selects afterwards stands when the next document opens.
  const selectConceptsOf = useCallback((selection) => {
    const conceptIds = Array.isArray(selection?.conceptIds) ? selection.conceptIds : [];
    if (conceptIds.length > 0) {
      setTimelineConceptIds(conceptIds);
    }
  }, []);

  // "Reset selection" on the Document Timeline: clears the open document, the
  // selected fact, and the clicked Event Timeline bars, so every ring goes away.
  const handleResetSelection = useCallback(() => {
    setFactSelection(null);
    setSummarySelection(null);
    setSelectedDocumentId("");
    setIsDocumentDrawerOpen(false);
    setTimelineConceptIds([]);
    setSelectionContext(null);
  }, []);

  const handleSelectDocumentFromTimeline = useCallback(
    (docId) => {
      const normalizedDocId = String(docId || "").trim();
      setSelectedDocumentId(normalizedDocId);
      setIsDocumentDrawerOpen(Boolean(normalizedDocId));

      const report = (timelineData?.reportData || []).find(
        (r) => String(r?.id || "").trim() === normalizedDocId
      );

      setSelectionContext({
        source: "timeline",
        documentType: String(report?.type || "").trim() || null,
        documentDate: String(report?.formattedDate || "").trim() || null,
        episodeLabel: String(report?.episode || "").trim() || null,
      });
    },
    [timelineData]
  );

  const handleCloseDocument = useCallback(() => {
    // Keep the current report available to the event timeline after dismissal.
    setIsDocumentDrawerOpen(false);
  }, []);

  const handleSelectRelatedDocument = useCallback(
    (docId) => {
      const normalizedDocId = String(docId || "").trim();
      setSelectedDocumentId(normalizedDocId);
      setIsDocumentDrawerOpen(Boolean(normalizedDocId));

      const report = (timelineData?.reportData || []).find(
        (r) => String(r?.id || "").trim() === normalizedDocId
      );

      // A linked document is opened for the fact, so select the fact's concepts again.
      selectConceptsOf(factSelection);

      const { cancerIndex, tumorIndex } = resolveCancerTumorIndex(
        factSelection?.cancerId,
        factSelection?.tumorId
      );

      setSelectionContext({
        source: "related-document",
        categoryName: factSelection?.categoryName || null,
        prettyName: factSelection?.prettyName || null,
        isTumorLevel: factSelection?.source === "tumor-attribute",
        cancerIndex,
        tumorIndex,
        documentType: String(report?.type || "").trim() || null,
        documentDate: String(report?.formattedDate || "").trim() || null,
      });
    },
    [factSelection, timelineData, resolveCancerTumorIndex, selectConceptsOf]
  );

  // Open a specific source document for a summary item. Summary selections and
  // cancer/tumor fact selections are mutually exclusive — only one drives the
  // viewer at a time.
  const openSummaryDocument = useCallback(
    (selection, documentId) => {
      const normalizedDocId = String(documentId || "").trim();
      if (!selection || !normalizedDocId) {
        return;
      }

      setFactSelection(null);
      setSummarySelection(selection);
      selectConceptsOf(selection);
      setSelectedDocumentId(normalizedDocId);
      setIsDocumentDrawerOpen(Boolean(normalizedDocId));

      const report = (timelineData?.reportData || []).find(
        (r) => String(r?.id || "").trim() === normalizedDocId
      );

      const rankingEntry = Array.isArray(selection.documentRanking)
        ? selection.documentRanking.find(
            (entry) => String(entry?.documentId || "").trim() === normalizedDocId
          )
        : null;

      setSelectionContext({
        source: "summary",
        categoryName: selection.categoryName || null,
        prettyName: selection.prettyName || null,
        documentCount: Array.isArray(selection.documentIds) ? selection.documentIds.length : 0,
        documentConfidence: rankingEntry ? rankingEntry.confidence : null,
        documentType: String(report?.type || "").trim() || null,
        documentDate: String(report?.formattedDate || "").trim() || null,
      });
    },
    [timelineData, selectConceptsOf]
  );

  // Single-source findings: open their one source document on click, toggling
  // off when the same item is clicked again. (Multi-source findings open the
  // document picker instead and route through handleSelectSummaryDocument.)
  const handleSelectSummaryItem = useCallback(
    (selection) => {
      if (!selection || !Array.isArray(selection.documentIds) || selection.documentIds.length === 0) {
        return;
      }

      if (summarySelection?.factId === selection.factId && isDocumentDrawerOpen) {
        setSummarySelection(null);
        setSelectedDocumentId("");
        setIsDocumentDrawerOpen(false);
        setTimelineConceptIds([]);
        setSelectionContext(null);
        return;
      }

      openSummaryDocument(selection, selection.documentIds[0]);
    },
    [summarySelection, openSummaryDocument, isDocumentDrawerOpen]
  );

  // Document picker: open the specific source document chosen from the list.
  const handleSelectSummaryDocument = useCallback(
    (selection, documentId) => {
      openSummaryDocument(selection, documentId);
    },
    [openSummaryDocument]
  );

  const handleFactSelect = (factId) => {
    const normalizedFactId = String(factId || "").trim();
    if (!normalizedFactId || !patientData) return;

    if (factSelection?.factId === normalizedFactId && isDocumentDrawerOpen) {
      setFactSelection(null);
      setSelectionContext(null);
      return;
    }

    // Cancer/tumor fact selection supersedes any active summary selection.
    setSummarySelection(null);
    const nextSelection = resolveFactSelection(patientData, normalizedFactId);
    setFactSelection(nextSelection);
    selectConceptsOf(nextSelection);

    if (nextSelection?.documentIds?.length > 0) {
      const firstDocId = String(nextSelection.documentIds[0] || "").trim();
      setSelectedDocumentId(firstDocId);
      setIsDocumentDrawerOpen(Boolean(firstDocId));

      const { cancerIndex, tumorIndex } = resolveCancerTumorIndex(
        nextSelection.cancerId,
        nextSelection.tumorId
      );

      setSelectionContext({
        source: "fact",
        categoryName: nextSelection.categoryName || null,
        prettyName: nextSelection.prettyName || null,
        isTumorLevel: nextSelection.source === "tumor-attribute",
        cancerIndex,
        tumorIndex,
      });
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", py: 4 }}>
        <CircularProgress size={24} aria-label="Loading patient" />
        <Typography variant="body2" color="text.secondary" sx={{ ml: 1.5 }}>
          Loading {patientId}…
        </Typography>
      </Box>
    );
  }

  if (errorMessage) {
    return (
      <Alert severity="error" sx={{ m: 1.5 }}>
        {errorMessage}
      </Alert>
    );
  }

  if (!patientData) {
    return null;
  }

  // Either a cancer/tumor fact or a Patient Summary item drives the document
  // viewer and the related-document highlights — never both at once.
  const activeSelection = factSelection || summarySelection;

  const hasSummary = enrichedSummarySections.length > 0;
  const summaryExpanded = !collapsedSections.summary;
  const showEventRelationTimeline = shouldShowEventRelationTimeline(
    patientData?.patientId || patientId
  );
  const sectionChrome = getPatientSectionChrome(theme);
  const panelFrameSx = {
    minWidth: 0,
    width: "100%",
    maxWidth: "100%",
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
    ...(isImproved
      ? {
          // One containment level in the improved view: a soft section surface
          // with a hairline border, no shadow. The card inside draws nothing of
          // its own, so its square corners never cover the rounded border.
          border: `1px solid ${sectionChrome.rule}`,
          borderRadius: SECTION_RADIUS,
          bgcolor: sectionChrome.surface,
          "& > .MuiCard-root": { bgcolor: "transparent" },
        }
      : {
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
          bgcolor: "background.paper",
        }),
  };

  return (
    <Box
      ref={setRootNode}
      sx={{
        display: "flex",
        flexDirection: "column",
        // Let the patient tab own vertical scrolling. A natural-height child
        // prevents the lower rows from being clipped when the patient drawer is
        // shorter than the combined panel minimums.
        height: "auto",
        minHeight: "100%",
        overflow: "visible",
        // The improved view's sections sit on a quiet canvas.
        ...(isImproved ? { bgcolor: sectionChrome.canvas } : {}),
      }}
    >
      {patientOverviewEntries.length > 0 ? (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.25,
            px: 1.5,
            py: 1,
            mx: 1.5,
            mt: 1.5,
            // Contextual metadata, not a section: a pale fill and no border in
            // the improved view.
            ...(isImproved
              ? {
                  columnGap: 2,
                  rowGap: 1,
                  mb: 1.5,
                  borderRadius: SECTION_RADIUS,
                  bgcolor: sectionChrome.metaStrip,
                }
              : {
                  mb: 1,
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 1,
                  bgcolor: "background.paper",
                }),
          }}
        >
          {patientOverviewEntries.map((entry, index) => (
            <Box
              key={`${entry.label || "patient-id"}-${entry.value}`}
              sx={{
                display: "flex",
                alignItems: "baseline",
                gap: 0.5,
                // A subtle left divider (instead of a floating "·") keeps entries
                // legible when they wrap onto multiple lines on narrow screens.
                ...(index > 0
                  ? {
                      pl: isImproved ? 2 : 1.25,
                      borderLeft: 1,
                      borderColor: isImproved ? sectionChrome.rule : "divider",
                    }
                  : {}),
                // Improved: the label sits over its value, like a field.
                ...(isImproved
                  ? { flexDirection: "column", alignItems: "flex-start", gap: 0.25 }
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
          <Box sx={{ ml: "auto" }}>
            <PatientViewPresentationToggle dense />
          </Box>
        </Box>
      ) : null}

      {false && patientSummarySections.length > 0 ? (
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "baseline",
            gap: "4px 12px",
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
            px: 1.5,
            py: 0.8,
            mx: 1.5,
            mb: 1,
            bgcolor: theme.custom?.rowHoverBg || alpha(theme.palette.primary.main, 0.08),
          }}
        >
          {patientSummarySections.map((section) => (
            <Box
              key={section.key}
              component="span"
              sx={{
                display: "inline-flex",
                alignItems: "baseline",
                flexWrap: "wrap",
                gap: "2px 4px",
                minWidth: 0,
                mr: 1.25,
              }}
            >
              <Typography
                component="span"
                variant="caption"
                sx={{
                  bgcolor: alpha(theme.palette.success.main, 0.15),
                  color: theme.palette.success.dark,
                  px: 0.75,
                  py: 0.125,
                  borderRadius: "4px",
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  letterSpacing: "0.03em",
                  textTransform: "uppercase",
                  whiteSpace: "nowrap",
                }}
              >
                {section.label}
              </Typography>

              <Box
                component="span"
                sx={{ display: "inline-flex", alignItems: "baseline", flexWrap: "wrap", ml: 0.5 }}
              >
                {section.items.map((item, itemIndex) => {
                  const itemName = String(item?.name ?? item?.value ?? "").trim() || "Unnamed";
                  const badges = DETAIL_FLAG_DEFINITIONS.filter((flag) =>
                    Boolean(item?.[flag.key])
                  ).map((flag) => ({ key: flag.key, label: flag.label, color: flag.color }));

                  if (item?.source) {
                    badges.push({
                      key: "source",
                      label: `source: ${String(item.source)}`,
                      color: "secondary",
                    });
                  }

                  return (
                    <React.Fragment key={`${section.key}-${itemIndex}`}>
                      <Box
                        component="span"
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          whiteSpace: "nowrap",
                          minWidth: 0,
                        }}
                      >
                        <Typography
                          component="span"
                          variant="body2"
                          sx={{
                            color: item?.negated
                              ? "text.disabled"
                              : item?.historic
                              ? "text.secondary"
                              : alpha(theme.palette.text.primary, 0.9),
                            textDecoration: item?.negated ? "line-through" : "none",
                          }}
                        >
                          {itemName}
                        </Typography>

                        {badges.length > 0 ? (
                          <Box
                            component="span"
                            sx={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 0.5,
                              ml: 0.5,
                            }}
                          >
                            {badges.map((badge) => {
                              const badgePalette =
                                badge.color === "error"
                                  ? theme.palette.error
                                  : badge.color === "warning"
                                  ? theme.palette.warning
                                  : badge.color === "info"
                                  ? theme.palette.info
                                  : badge.color === "secondary"
                                  ? theme.palette.secondary
                                  : theme.palette.text;

                              return (
                                <Typography
                                  key={`${section.key}-${itemIndex}-${badge.key}`}
                                  component="span"
                                  variant="caption"
                                  sx={{
                                    px: 0.5,
                                    py: 0,
                                    borderRadius: "3px",
                                    fontSize: "0.65rem",
                                    lineHeight: 1.4,
                                    border: "1px solid",
                                    borderColor: alpha(badgePalette.main || badgePalette.primary || theme.palette.text.primary, 0.5),
                                    color: badgePalette.main || badgePalette.primary || theme.palette.text.secondary,
                                    bgcolor: alpha(badgePalette.main || badgePalette.primary || theme.palette.text.primary, 0.08),
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {badge.label}
                                </Typography>
                              );
                            })}
                          </Box>
                        ) : null}
                      </Box>

                      {itemIndex < section.items.length - 1 ? (
                        <Typography
                          component="span"
                          sx={{
                            mx: 0.5,
                            color: alpha(theme.palette.text.primary, 0.3),
                            fontSize: "0.85rem",
                            lineHeight: 1,
                          }}
                        >
                          ·
                        </Typography>
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </Box>
            </Box>
          ))}
        </Box>
      ) : null}

      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          // Whitespace, more than the border, separates the improved sections.
          gap: isImproved ? 1.5 : 0.75,
          flex: "0 0 auto",
          mx: 1.5,
          mb: isImproved ? 1.5 : 1,
        }}
        data-testid="patient-detail-row-stack"
      >
        <Box
          sx={{
            ...panelFrameSx,
            overflow: "hidden",
          }}
          data-testid="patient-cancer-panel"
        >
          <CancerTumorSummaryCard
            contentAutoHeight
            embedded
            cancers={cancerSummary}
            factSelection={factSelection}
            selectedDocumentId={selectedDocumentId}
            onFactSelect={handleFactSelect}
            onSelectDocument={handleSelectRelatedDocument}
            expanded={!collapsedSections.cancer}
            onToggleExpanded={() => toggleSection("cancer")}
            collapsiblePanelId={cancerPanelId}
          />
        </Box>

        {/* Links the two timelines: one date range, one zoom, aligned strips. */}
        <TimelineLinkProvider resetKey={patientData?.patientId || patientId || ""}>
        <Box
          sx={{
            ...panelFrameSx,
            overflow: "visible",
            height: "auto",
          }}
          data-testid="patient-timeline-panel"
        >
          <PatientDocumentsCard
            embedded
            timelineData={timelineData}
            selectedDocumentId={selectedDocumentId}
            relatedDocumentIds={activeSelection?.documentIds || []}
            eventRelatedDocumentIds={eventRelatedDocumentIds}
            onSelectDocument={handleSelectDocumentFromTimeline}
            onResetSelection={handleResetSelection}
            expanded={!collapsedSections.timeline}
            onToggleExpanded={() => toggleSection("timeline")}
            collapsiblePanelId={timelinePanelId}
          />
        </Box>

        {showEventRelationTimeline ? (
          <Box
            sx={{
              ...panelFrameSx,
              overflow: "visible",
              height: "auto",
            }}
            data-testid="patient-event-relation-panel"
          >
            <EventRelationTimelineCard
              embedded
              patientId={patientData?.patientId || patientId}
              concepts={patientData.concepts}
              selectedDocument={selectedDocument}
              expanded={!collapsedSections.eventTimeline}
              onToggleExpanded={() => toggleSection("eventTimeline")}
              collapsiblePanelId={eventTimelinePanelId}
              birthDate={patientData.demographics?.birthDate}
              selectedConceptIds={timelineConceptIds}
              onSelectConceptIds={setTimelineConceptIds}
              onOpenReport={() => setIsDocumentDrawerOpen(true)}
            />
          </Box>
        ) : null}
        </TimelineLinkProvider>

        {hasSummary ? (
          <Box
            sx={{
              ...panelFrameSx,
              minHeight: summaryExpanded ? 420 : "unset",
              height: summaryExpanded
                ? { xs: "clamp(420px, 70vh, 720px)", lg: "clamp(420px, 58vh, 760px)" }
                : "auto",
              overflow: "hidden",
            }}
            data-testid="patient-summary-panel"
          >
            <PatientSummaryCard
              sections={enrichedSummarySections}
              expanded={summaryExpanded}
              onToggleExpanded={() => toggleSection("summary")}
              collapsiblePanelId={summaryPanelId}
              onSelectItem={handleSelectSummaryItem}
              onSelectDocumentForItem={handleSelectSummaryDocument}
              selectedFactId={summarySelection?.factId || ""}
              selectedDocumentId={selectedDocumentId}
              confidenceThreshold={confidenceThreshold}
              onConfidenceThresholdChange={handleConfidenceThresholdChange}
            />
          </Box>
        ) : null}
      </Box>

      <PatientDocumentDrawer
        key={patientData?.patientId || patientId}
        open={isDocumentDrawerOpen && Boolean(selectedDocument)}
        document={selectedDocument}
        concepts={patientData.concepts}
        selectionContext={selectionContext}
        onClose={handleCloseDocument}
        confidenceThreshold={viewerConfidenceThreshold}
        onConfidenceThresholdChange={handleViewerConfidenceThresholdChange}
        selectedConceptIds={timelineConceptIds}
        onSelectedConceptIdsChange={setTimelineConceptIds}
        container={documentDrawerContainer}
      />
    </Box>
  );
}

EmbeddedPatientView.propTypes = {
  patientId: PropTypes.string,
};

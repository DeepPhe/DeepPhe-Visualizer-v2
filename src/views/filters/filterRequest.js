import { normalizeClassName } from "../../utils/dataProcessing";
import { NOT_DOCUMENTED_NLP, NOT_DOCUMENTED_OMOP, isNotDocumentedValue } from "../../constants/notDocumented";
import { resolveRollupSelections } from "../rollup";
import {
  AGE_AT_DX_CLASS,
  AGE_SELECTION_MODE,
  isAttributeRollupClass,
  normalizeFilterInstances,
  normalizeInstanceValues,
} from "./filterDefinitions";

export function toFilterItem(type, className, values) {
  // A raw "" is not a selection. The "No value" bar is selected by its sentinel, sent to the API as "".
  const instances = normalizeFilterInstances(
    Array.isArray(values) ? values.filter((value) => value !== "") : values
  );

  if (instances.length === 0) {
    return null;
  }

  return {
    type,
    class: className,
    instances,
  };
}

export function getFilterClassKey(type, className) {
  return `${String(type || "")
    .trim()
    .toLowerCase()}:${String(className || "").trim()}`;
}

export function getFilterRowKey(type, className, rowLabel) {
  return `${getFilterClassKey(type, className)}:${String(rowLabel || "").trim()}`;
}

export function isSameFilterClass(filter, type, className) {
  return getFilterClassKey(filter?.type, filter?.class) === getFilterClassKey(type, className);
}

export function getRowInstancesForClass({
  type,
  className,
  rowLabel,
  ageAtDxSelectionMode,
  ageDecileInstanceMap,
  rollupInstanceMapByClass,
}) {
  if (isNotDocumentedValue(rowLabel)) {
    return [rowLabel];
  }

  const normalizedType = String(type || "").toLowerCase();
  const isAgeAtDxDecileClass =
    normalizedType === "omop" &&
    normalizeClassName(className) === AGE_AT_DX_CLASS &&
    ageAtDxSelectionMode === AGE_SELECTION_MODE.DECILE;
  const isAttributeRollupFilter = normalizedType === "attributes" && isAttributeRollupClass(className);

  if (isAgeAtDxDecileClass) {
    const mappedInstances = ageDecileInstanceMap?.[rowLabel];
    if (Array.isArray(mappedInstances) && mappedInstances.length > 0) {
      return mappedInstances;
    }
  }

  if (isAttributeRollupFilter) {
    return resolveRollupSelections([rowLabel], className, rollupInstanceMapByClass?.[className]);
  }

  return [rowLabel];
}

export function buildActiveFilters({
  selectedOmopValuesByClass,
  omopClasses,
  selectedAttributeValuesByClass,
  attributeClasses,
  selectedConceptValuesByClass,
  conceptClasses,
}) {
  const omopFilters = Array.isArray(omopClasses)
    ? omopClasses
        .map((className) => toFilterItem("omop", className, selectedOmopValuesByClass?.[className]))
        .filter(Boolean)
    : [];
  const attributeFilters = Array.isArray(attributeClasses)
    ? attributeClasses
        .map((className) => toFilterItem("attributes", className, selectedAttributeValuesByClass?.[className]))
        .filter(Boolean)
    : [];
  const conceptFilters = Array.isArray(conceptClasses)
    ? conceptClasses
        .map((className) => toFilterItem("concepts", className, selectedConceptValuesByClass?.[className]))
        .filter(Boolean)
    : [];

  return [...omopFilters, ...attributeFilters, ...conceptFilters];
}

// A combined card's filter as the API takes it: one filter per source, any of which may match.
function toMergedRequestFilter(filter, sources) {
  const instances = normalizeFilterInstances(filter.instances);
  const prefixes = sources.map((source) => source.valuePrefix).filter(Boolean);
  const parts = sources
    .map(({ type, className, valuePrefix }) => ({
      type,
      class: className,
      instances: valuePrefix
        ? instances.filter((value) => value.startsWith(valuePrefix)).map((value) => value.slice(valuePrefix.length))
        : instances.filter((value) => !prefixes.some((prefix) => value.startsWith(prefix))),
    }))
    .filter((part) => part.instances.length > 0);
  return parts.length === 1 ? parts[0] : { anyOf: parts };
}

/** The classes of a card that a "Not documented" row is about: all of them, or one source of the Cancer card. */
export function getNotDocumentedSources(value, sources) {
  if (value === NOT_DOCUMENTED_OMOP) {
    return sources.filter((source) => !source.valuePrefix);
  }
  return value === NOT_DOCUMENTED_NLP ? sources.filter((source) => source.valuePrefix) : sources;
}

const toNoneOfFilter = (value, sources) => ({
  noneOf: getNotDocumentedSources(value, sources).map(({ type, className }) => ({ type, class: className })),
});

/** The filters a request filter matches any of: itself, or the parts of a combined card's filter. */
export const getFilterParts = (filter) => (Array.isArray(filter?.anyOf) ? filter.anyOf : [filter]);

export function resolveRequestFilters({
  filters,
  ageAtDxSelectionMode,
  ageDecileInstanceMap,
  rollupInstanceMapByClass,
  mergedSourcesByCardKey,
}) {
  if (!Array.isArray(filters)) {
    return [];
  }

  return filters
    .map((filter) => {
      const mergedSources = mergedSourcesByCardKey?.[getFilterClassKey(filter?.type, filter?.class)];
      const instances = Array.isArray(filter?.instances) ? filter.instances : [];
      const notDocumentedValues = instances.filter(isNotDocumentedValue);
      if (notDocumentedValues.length > 0) {
        // The patients with a selected value, or with none.
        const valueFilters = resolveRequestFilters({
          filters: [{ ...filter, instances: instances.filter((value) => !isNotDocumentedValue(value)) }],
          ageAtDxSelectionMode,
          ageDecileInstanceMap,
          rollupInstanceMapByClass,
          mergedSourcesByCardKey,
        });
        const cardSources = mergedSources || [{ type: filter.type, className: filter.class }];
        const parts = [
          ...valueFilters.flatMap(getFilterParts),
          ...notDocumentedValues.map((value) => toNoneOfFilter(value, cardSources)),
        ];
        return parts.length === 1 ? parts[0] : { anyOf: parts };
      }
      if (mergedSources) {
        return toMergedRequestFilter(filter, mergedSources);
      }

      const normalizedFilterType = String(filter?.type || "").toLowerCase();
      const isAgeAtDxFilter = normalizedFilterType === "omop" && normalizeClassName(filter?.class) === AGE_AT_DX_CLASS;
      const isAttributeRollupFilter = normalizedFilterType === "attributes" && isAttributeRollupClass(filter?.class);

      if (!isAgeAtDxFilter && !isAttributeRollupFilter) {
        return {
          type: filter.type,
          class: filter.class,
          instances: normalizeFilterInstances(filter.instances),
        };
      }

      if (isAgeAtDxFilter && ageAtDxSelectionMode !== AGE_SELECTION_MODE.DECILE) {
        return {
          type: filter.type,
          class: filter.class,
          instances: normalizeFilterInstances(filter.instances),
        };
      }

      let expandedInstances = normalizeFilterInstances(filter.instances);

      if (isAgeAtDxFilter && ageAtDxSelectionMode === AGE_SELECTION_MODE.DECILE) {
        expandedInstances = normalizeInstanceValues(
          expandedInstances.flatMap((selectedValue) => {
            const mappedInstances = ageDecileInstanceMap?.[selectedValue];
            if (Array.isArray(mappedInstances) && mappedInstances.length > 0) {
              return mappedInstances;
            }
            return [selectedValue];
          })
        );
      }

      if (isAttributeRollupFilter) {
        expandedInstances = resolveRollupSelections(
          expandedInstances,
          filter.class,
          rollupInstanceMapByClass?.[filter.class]
        );
      }

      expandedInstances = normalizeFilterInstances(expandedInstances).sort((leftValue, rightValue) =>
        leftValue.localeCompare(rightValue, undefined, {
          numeric: true,
          sensitivity: "base",
        })
      );

      return {
        type: filter.type,
        class: filter.class,
        instances: expandedInstances,
      };
    })
    .filter((filter) => getFilterParts(filter).some((part) => (part.noneOf || part.instances).length > 0));
}

// Shared by every class with nothing selected, so a class whose selection is still empty keeps the same
// array identity (and its memoized card does not re-render) when the selection state is first filled in.
const NO_SELECTED_VALUES = Object.freeze([]);

export function syncSelectionByClass(previousSelections, classes) {
  const nextSelections = {};

  classes.forEach((className) => {
    const existingValues = Array.isArray(previousSelections?.[className]) ? previousSelections[className] : [];
    const values = [...new Set(existingValues.map((value) => String(value).trim()).filter(Boolean))];
    nextSelections[className] = values.length === 0 ? NO_SELECTED_VALUES : values;
  });

  // Keep the previous object when nothing changed. A new but identical object gives activeFilters a
  // new identity, which reruns the row-count effect and refetches every row's count.
  return areSelectionsEqual(previousSelections, nextSelections) ? previousSelections : nextSelections;
}

function areSelectionsEqual(previousSelections, nextSelections) {
  if (!previousSelections || typeof previousSelections !== "object") {
    return false;
  }
  const previousKeys = Object.keys(previousSelections);
  const nextKeys = Object.keys(nextSelections);
  if (previousKeys.length !== nextKeys.length) {
    return false;
  }
  return nextKeys.every((className, index) => {
    const previousValues = previousSelections[className];
    const nextValues = nextSelections[className];
    return (
      previousKeys[index] === className &&
      Array.isArray(previousValues) &&
      previousValues.length === nextValues.length &&
      previousValues.every((value, valueIndex) => value === nextValues[valueIndex])
    );
  });
}

export function syncExpandedParentsByClass(previousState, classes, rolledUpChartDataByClass) {
  const nextState = {};

  classes.forEach((className) => {
    if (!isAttributeRollupClass(className)) {
      nextState[className] = [];
      return;
    }

    const existingParents = Array.isArray(previousState?.[className]) ? previousState[className] : [];
    const availableParents = new Set(
      (rolledUpChartDataByClass?.[className] || []).map((row) => String(row?.label || "").trim()).filter(Boolean)
    );

    nextState[className] = [
      ...new Set(existingParents.map((value) => String(value || "").trim()).filter(Boolean)),
    ].filter((parentKey) => availableParents.has(parentKey));
  });

  // Keep the previous object when nothing changed: a new but identical one rebuilds every attribute
  // card's rows and reruns the layout and row-count work that depends on it.
  return areSelectionsEqual(previousState, nextState) ? previousState : nextState;
}

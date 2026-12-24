import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

const mockHorizontalBarFilter = jest.fn();

jest.mock("../../components/HorizontalBarFilter", () => (props) => {
  mockHorizontalBarFilter(props);
  return <div className={props.className} data-testid={`chart-${props.title}`} />;
});

jest.mock("../../controllers/omap", () => ({ getSummary: jest.fn() }));
jest.mock("../../controllers/attributes", () => ({ getSummary: jest.fn() }));
jest.mock("../../controllers/concepts", () => ({ getSummary: jest.fn() }));
jest.mock("../../clients/deepphe-data-api", () => ({
  fetchDeepPheFilterCount: jest.fn(),
  fetchDeepPheFilterCountBatch: jest.fn(),
  fetchDeepPheFilterSummary: jest.fn(),
  fetchPatientDocuments: jest.fn(),
}));

import FiltersView from "../filters";
import { getSummary as getOmopSummary } from "../../controllers/omap";
import { getSummary as getAttributeSummary } from "../../controllers/attributes";
import { getSummary as getConceptsSummary } from "../../controllers/concepts";
import { fetchDeepPheFilterCountBatch, fetchDeepPheFilterCount } from "../../clients/deepphe-data-api";
import { COLLAPSED_SECTIONS_STORAGE_KEY } from "../filters/collapsibleSections";

function renderComponent(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{element}</MemoryRouter>
    );
  });
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

async function waitFor(assertion, timeoutMs = 3000) {
  const start = Date.now();
  while (true) {
    try {
      assertion();
      return;
    } catch (error) {
      if (Date.now() - start > timeoutMs) {
        throw error;
      }
      // eslint-disable-next-line no-await-in-loop
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
    }
  }
}

const click = async (node) => {
  await act(async () => {
    node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await Promise.resolve();
  });
};

const findSection = (container, sectionId) => container.querySelector(`[data-filter-set-id="${sectionId}"]`);
const findToggle = (container, sectionId) =>
  findSection(container, sectionId).querySelector(".filter-set-header button");
// The only section that starts folded: concept types that no section names.
const EXTRA_CONCEPTS = "uncategorized-concepts";
const cardTitles = (container) =>
  Array.from(container.querySelectorAll(".filter-card"))
    .map((card) => card.querySelector('button[aria-label$="filter"]')?.getAttribute("aria-label"))
    .map((label) => String(label || "").replace(/^(.*) (?:Details|\d+ selected), open (?:concept )?filter$/, "$1"));
const latestChartProps = (title) =>
  [...mockHorizontalBarFilter.mock.calls]
    .reverse()
    .map(([props]) => props)
    .find((props) => props.title === title);

// The classes of the rows a batch call asks about, one entry per query: the class of its last filter.
const queriedClasses = (queries) => queries.map((query) => query.filters[query.filters.length - 1].class);
// Asks for the patients with at least one of a card's values, not for one row.
const isAnyValueQuery = (query) => query.filters.length === 1 && query.filters[0].instances.length > 1;
// Every batch call but the first-load question about the patients without a value, which is for all cards.
const batchCalls = () =>
  fetchDeepPheFilterCountBatch.mock.calls.map(([queries]) => queries).filter((queries) => !queries[0].filters[0].noneOf);
const makeResults = (count) => Array.from({ length: count }, () => ({ count: 1, patient_ids: [] }));

describe("FiltersView collapsible sections", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHorizontalBarFilter.mockClear();
    window.localStorage.clear();
    window.localStorage.setItem("filterPageCompactMode", "compact-plus");

    getOmopSummary.mockResolvedValue({
      classes: ["GENDER", "RACE"],
      instancesByClass: {
        GENDER: [
          { gender: "Female", count: 13 },
          { gender: "Male", count: 9 },
        ],
        RACE: [
          { race: "White", count: 12 },
          { race: "Black", count: 7 },
        ],
      },
    });
    getAttributeSummary.mockResolvedValue({
      classes: ["T Stage"],
      instancesByClass: {
        "T Stage": [
          { value: "T1", count: 9 },
          { value: "T2", count: 4 },
        ],
      },
    });
    // "Severity" shares the staging set with "T Stage"; "Zeta Concept" is in no configured set, so it
    // lands in "Uncategorized Concepts"; "Body Part" is taken off the page.
    getConceptsSummary.mockResolvedValue({
      classes: ["Severity", "Zeta Concept", "Body Part"],
      instancesByClass: {
        Severity: [{ value: "Mild", count: 2 }],
        "Zeta Concept": [
          { value: "Zeta 1", count: 6 },
          { value: "Zeta 2", count: 4 },
          { value: "Zeta 3", count: 1 },
        ],
        "Body Part": [{ value: "Breast", count: 9 }],
      },
    });
    fetchDeepPheFilterCount.mockResolvedValue({ count: 1, patient_ids: [] });
    // No card has patients without a value, so none has a "Not documented" row.
    fetchDeepPheFilterCountBatch.mockImplementation(async (queries) =>
      queries[0].filters[0].noneOf ? queries.map(() => ({ count: 0 })) : makeResults(queries.length)
    );
  });

  it("starts with every section open except the concept types no section names", async () => {
    const { container, unmount } = renderComponent(<FiltersView />);
    await waitFor(() => expect(cardTitles(container)).toContain("Severity"));

    expect(cardTitles(container).sort()).toEqual(["Gender", "Race", "Severity", "T Stage"]);
    expect(findToggle(container, "demographics").getAttribute("aria-expanded")).toBe("true");
    expect(findToggle(container, "staging").getAttribute("aria-expanded")).toBe("true");
    expect(findToggle(container, EXTRA_CONCEPTS).getAttribute("aria-expanded")).toBe("false");
    expect(container.textContent).not.toContain("More cards");
    unmount();
  });

  it("has no card for a concept type taken off the page, not even among the uncategorized ones", async () => {
    const { container, unmount } = renderComponent(<FiltersView />);
    await waitFor(() => expect(cardTitles(container)).toContain("T Stage"));
    await click(findToggle(container, EXTRA_CONCEPTS));
    await waitFor(() => expect(cardTitles(container)).toContain("Zeta Concept"));
    expect(cardTitles(container)).not.toContain("Body Part");
    expect(batchCalls().flatMap(queriedClasses)).not.toContain("Body Part");
    unmount();
  });

  it("asks for no row counts of collapsed cards and mounts none of them", async () => {
    const { container, unmount } = renderComponent(<FiltersView />);
    await waitFor(() => expect(cardTitles(container)).toContain("T Stage"));
    await waitFor(() => expect(batchCalls().flat().some(isAnyValueQuery)).toBe(true));

    const asked = new Set(batchCalls().flatMap(queriedClasses));
    expect(asked.has("Zeta Concept")).toBe(false);
    expect(asked.has("T Stage")).toBe(true);
    expect(latestChartProps("Zeta Concept")).toBeUndefined();
    unmount();
  });

  it("opening a section mounts its cards and asks only for their rows", async () => {
    const { container, unmount } = renderComponent(<FiltersView />);
    await waitFor(() => expect(cardTitles(container)).toContain("T Stage"));
    // The row counts of the open cards, and the patients with any value of each.
    await waitFor(() => expect(batchCalls().flat().some(isAnyValueQuery)).toBe(true));
    const callsBefore = batchCalls().length;

    await click(findToggle(container, EXTRA_CONCEPTS));

    await waitFor(() => expect(cardTitles(container)).toContain("Zeta Concept"));
    await waitFor(() => expect(batchCalls().length).toBeGreaterThan(callsBefore));
    // Three Zeta Concept rows and the patients with any of them; nothing for the cards that were already
    // open (their answers are cached).
    await waitFor(() =>
      expect(batchCalls().slice(callsBefore).flatMap(queriedClasses)).toEqual(Array(4).fill("Zeta Concept"))
    );
    expect(findToggle(container, EXTRA_CONCEPTS).getAttribute("aria-expanded")).toBe("true");
    unmount();
  });

  it("folds and unfolds a whole section from its label", async () => {
    const { container, unmount } = renderComponent(<FiltersView />);
    await waitFor(() => expect(cardTitles(container)).toContain("Gender"));

    const label = findToggle(container, "demographics");
    expect(label.getAttribute("aria-controls")).toBe("filter-section-content-demographics");
    expect(document.getElementById("filter-section-content-demographics")).not.toBeNull();

    await click(label);
    await waitFor(() => expect(cardTitles(container)).not.toContain("Gender"));
    expect(cardTitles(container)).not.toContain("Race");
    expect(findToggle(container, "demographics").getAttribute("aria-expanded")).toBe("false");
    expect(findSection(container, "demographics").textContent).toContain("2 cards");

    await click(findToggle(container, "demographics"));
    await waitFor(() => expect(cardTitles(container)).toContain("Gender"));
    expect(findToggle(container, "demographics").getAttribute("aria-expanded")).toBe("true");
    unmount();
  });

  it("does not ask for the rows of a section folded after the page loaded", async () => {
    const { container, unmount } = renderComponent(<FiltersView />);
    await waitFor(() => expect(cardTitles(container)).toContain("T Stage"));
    await waitFor(() => expect(batchCalls().length).toBeGreaterThan(0));

    await act(async () => {
      latestChartProps("Gender").onSelectionChange(["Female"]);
      await Promise.resolve();
    });
    await waitFor(() => expect(new Set(batchCalls().flatMap(queriedClasses)).has("T Stage")).toBe(true));

    await click(findToggle(container, "staging"));
    await waitFor(() => expect(cardTitles(container)).not.toContain("T Stage"));
    fetchDeepPheFilterCountBatch.mockClear();

    await act(async () => {
      latestChartProps("Gender").onSelectionChange(["Male"]);
      await Promise.resolve();
    });
    await waitFor(() => expect(batchCalls().length).toBeGreaterThan(0));
    const asked = new Set(batchCalls().flatMap(queriedClasses));
    expect(asked.has("RACE")).toBe(true);
    expect(asked.has("T Stage")).toBe(false);
    unmount();
  });

  describe("saved choices", () => {
    it("saves a choice under the versioned key and restores it on the next visit", async () => {
      const first = renderComponent(<FiltersView />);
      await waitFor(() => expect(cardTitles(first.container)).toContain("T Stage"));
      await click(findToggle(first.container, EXTRA_CONCEPTS));
      await waitFor(() => expect(cardTitles(first.container)).toContain("Zeta Concept"));
      expect(JSON.parse(window.localStorage.getItem(COLLAPSED_SECTIONS_STORAGE_KEY))).toEqual({
        [EXTRA_CONCEPTS]: false,
      });
      first.unmount();

      const second = renderComponent(<FiltersView />);
      await waitFor(() => expect(cardTitles(second.container)).toContain("T Stage"));
      expect(cardTitles(second.container)).toContain("Zeta Concept");
      second.unmount();
    });

    it("ignores saved ids that no longer exist and uses the default for sections that are new", async () => {
      window.localStorage.setItem(
        COLLAPSED_SECTIONS_STORAGE_KEY,
        JSON.stringify({ "removed-set": true, "removed-set#concepts": false, demographics: true })
      );
      const { container, unmount } = renderComponent(<FiltersView />);
      await waitFor(() => expect(cardTitles(container)).toContain("T Stage"));
      // The saved choice for a real section applies; the stale ones change nothing.
      expect(cardTitles(container)).not.toContain("Gender");
      expect(cardTitles(container)).not.toContain("Zeta Concept");
      expect(findToggle(container, EXTRA_CONCEPTS).getAttribute("aria-expanded")).toBe("false");
      unmount();
    });

    it("starts from the defaults when the saved value is damaged", async () => {
      window.localStorage.setItem(COLLAPSED_SECTIONS_STORAGE_KEY, "{broken");
      const { container, unmount } = renderComponent(<FiltersView />);
      await waitFor(() => expect(cardTitles(container).sort()).toEqual(["Gender", "Race", "Severity", "T Stage"]));
      unmount();
    });

    it("works when storage throws", async () => {
      const getItem = jest.spyOn(Storage.prototype, "getItem").mockImplementation(function (key) {
        if (key === COLLAPSED_SECTIONS_STORAGE_KEY) {
          throw new Error("storage blocked");
        }
        return Object.getPrototypeOf(this).constructor === Storage ? null : null;
      });
      const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation((key) => {
        if (key === COLLAPSED_SECTIONS_STORAGE_KEY) {
          throw new Error("quota");
        }
      });
      try {
        const { container, unmount } = renderComponent(<FiltersView />);
        await waitFor(() => expect(cardTitles(container)).toContain("T Stage"));
        expect(cardTitles(container)).not.toContain("Zeta Concept");
        await click(findToggle(container, EXTRA_CONCEPTS));
        await waitFor(() => expect(cardTitles(container)).toContain("Zeta Concept"));
        unmount();
      } finally {
        getItem.mockRestore();
        setItem.mockRestore();
      }
    });
  });

  describe("selections in a collapsed section", () => {
    it("keep filtering the other cards and are counted in the header", async () => {
      window.localStorage.setItem(COLLAPSED_SECTIONS_STORAGE_KEY, JSON.stringify({ [EXTRA_CONCEPTS]: false }));
      const { container, unmount } = renderComponent(<FiltersView />);
      await waitFor(() => expect(cardTitles(container)).toContain("Zeta Concept"));

      await act(async () => {
        latestChartProps("Zeta Concept").onSelectionChange(["Zeta 1", "Zeta 2"]);
        await Promise.resolve();
      });
      await waitFor(() => {
        const calls = batchCalls();
        expect(calls.length).toBeGreaterThan(0);
        const last = calls[calls.length - 1];
        // Rows of other cards are counted with the concept selection applied.
        expect(
          last.some((query) =>
            query.filters.some(
              (filter) => filter.class === "Zeta Concept" && filter.instances.join() === "Zeta 1,Zeta 2"
            )
          )
        ).toBe(true);
      });

      await click(findToggle(container, EXTRA_CONCEPTS));
      await waitFor(() => expect(cardTitles(container)).not.toContain("Zeta Concept"));
      expect(findSection(container, EXTRA_CONCEPTS).textContent).toContain("1 card, 2 selected");

      // A change elsewhere is still counted with the hidden selection applied.
      fetchDeepPheFilterCountBatch.mockClear();
      await act(async () => {
        latestChartProps("T Stage").onSelectionChange(["T1"]);
        await Promise.resolve();
      });
      await waitFor(() => expect(batchCalls().length).toBeGreaterThan(0));
      const queries = batchCalls().flat();
      expect(queries.length).toBeGreaterThan(0);
      expect(
        queries.every((query) =>
          query.filters.some((filter) => filter.class === "Zeta Concept" && filter.instances.join() === "Zeta 1,Zeta 2")
        )
      ).toBe(true);

      // Open again: the selection is still there.
      await click(findToggle(container, EXTRA_CONCEPTS));
      await waitFor(() => expect(cardTitles(container)).toContain("Zeta Concept"));
      expect(latestChartProps("Zeta Concept").selectedValues).toEqual(["Zeta 1", "Zeta 2"]);
      unmount();
    });
  });

  describe("opening a section while a count pass is running", () => {
    it("keeps the answers that were already in flight", async () => {
      const passes = [];
      fetchDeepPheFilterCountBatch.mockImplementation(async (queries, options = {}) => {
        // A row filter alone is a load-time dot request; a selection adds a second filter.
        const hasSelection = queries.some((query) => query.filters.length > 1);
        if (!hasSelection) {
          return makeResults(queries.length);
        }
        const pass = { queries, ...options };
        pass.promise = new Promise((resolve) => (pass.resolve = resolve));
        passes.push(pass);
        return pass.promise;
      });

      const { container, unmount } = renderComponent(<FiltersView />);
      await waitFor(() => expect(cardTitles(container)).toContain("Gender"));

      // A selection starts a pass that does not finish.
      await act(async () => {
        latestChartProps("T Stage").onSelectionChange(["T1"]);
        await Promise.resolve();
      });
      await waitFor(() => expect(passes.length).toBe(1));
      const firstPass = passes[0];

      // Opening the section replaces that pass.
      await click(findToggle(container, EXTRA_CONCEPTS));
      await waitFor(() => expect(passes.length).toBe(2));
      expect(firstPass.shouldContinue()).toBe(false);

      // The old pass's chunk lands after it was replaced: it is not shown, but it is kept.
      const answeredByOldPass = firstPass.queries.length;
      await act(async () => {
        firstPass.onChunk(0, makeResults(answeredByOldPass));
        firstPass.resolve(makeResults(answeredByOldPass));
        await Promise.resolve();
      });

      // The page now asks for the rows of the old pass again (the section is folded back). All of them
      // are in the cache, so no request goes out.
      const secondPass = passes[1];
      expect(new Set(queriedClasses(secondPass.queries)).has("Zeta Concept")).toBe(true);
      await click(findToggle(container, EXTRA_CONCEPTS));
      await waitFor(() => expect(cardTitles(container)).not.toContain("Zeta Concept"));
      expect(secondPass.shouldContinue()).toBe(false);
      expect(passes.length).toBe(2);
      unmount();
    });
  });
});

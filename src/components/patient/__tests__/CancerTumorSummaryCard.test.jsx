/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import CancerTumorSummaryCard from "../CancerTumorSummaryCard";
import CancerComparisonMatrix from "../CancerComparisonMatrix";
import { buildCancerComparisonMatrix } from "../../../controllers/cancerComparison";

function renderComponent(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  act(() => {
    root.render(element);
  });

  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

const fact = (id, value) => ({ id, value });

const cancers = [
  {
    cancerId: "cancer-1",
    title: "cancer-1",
    collatedCancerFacts: [
      { categoryName: "Location", facts: [fact("c-location", "Upper-Outer Quadrant of the Breast")] },
      { categoryName: "Grade", facts: [fact("c-grade", "3")] },
      { categoryName: "Genes", facts: [fact("c-gene", "ERBB2 Gene")] },
    ],
    tnm: [
      {
        data: {
          T: [fact("c-t", "1")],
          N: [fact("c-n", "1")],
          M: [fact("c-m", "0")],
        },
      },
    ],
    tumors: {
      listViewData: [
        {
          id: "tumor-1",
          type: "tumor_machine_id_1",
          data: [
            { category: "Location", facts: [fact("t-location", "Upper-Outer Quadrant of the Breast")] },
            { category: "Laterality", facts: [fact("t-laterality", "Left")] },
            { category: "Grade", facts: [fact("t-grade", "3")] },
          ],
        },
      ],
    },
  },
];

describe("CancerTumorSummaryCard", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe("comparison matrix (the narrow-panel fallback of the table)", () => {
    const twoCancers = [
      cancers[0],
      {
        cancerId: "cancer-2",
        title: "cancer-2",
        collatedCancerFacts: [
          {
            categoryName: "Location",
            facts: [fact("c2-location", "Upper-Outer Quadrant of the Breast")],
          },
          { categoryName: "Grade", facts: [fact("c2-grade", "1")] },
        ],
        tnm: [{ data: { T: [fact("c2-t", "1")], N: [], M: [] } }],
        tumors: {
          listViewData: [
            {
              id: "tumor-2",
              data: [{ category: "Location", facts: [fact("t2-location", "Nipple")] }],
            },
          ],
        },
      },
    ];


    const renderMatrix = (cancerList, props = {}) =>
      renderComponent(
        <CancerComparisonMatrix
          matrix={buildCancerComparisonMatrix(cancerList)}
          cancers={cancerList}
          {...props}
        />
      );

    it("always shows every row, including ones no cancer documents", () => {
      // Neither cancer stages N or M, so the TNM row has nothing in it.
      const sparseCancers = twoCancers.map((cancer) => ({
        ...cancer,
        tnm: [{ data: { T: [], N: [], M: [] } }],
      }));
      const { container, unmount } = renderMatrix(sparseCancers);

      try {
        const rowLabels = [...container.querySelectorAll("th[scope='row']")].map((n) => n.textContent);
        expect(rowLabels.some((label) => label.startsWith("TNM"))).toBe(true);
        expect(
          container.querySelector("[data-testid='cancer-comparison-undocumented-toggle']")
        ).toBeNull();
        expect(container.textContent).toMatch(/\d+\/\d+ documented/);
      } finally {
        unmount();
      }
    });

    it("compares the cancers in one matrix instead of separate cards", () => {
      const onFactSelect = jest.fn();
      const { container, unmount } = renderMatrix(twoCancers, { onFactSelect });

      try {
        const matrix = container.querySelector("[data-testid='cancer-comparison-matrix']");
        expect(matrix).not.toBeNull();
        expect(container.querySelectorAll("[data-testid='cancer-summary-record']")).toHaveLength(0);

        const headers = [...matrix.querySelectorAll("th[scope='col']")].map((n) => n.textContent);
        expect(headers[1]).toContain("Cancer 1");
        expect(headers[2]).toContain("Cancer 2");
        // Sparse records read as sparse.
        expect(headers[1]).toMatch(/\d+\/\d+ documented/);

        // The differences are what the reader came for.
        const gradeRow = [...matrix.querySelectorAll("th[scope='row']")].find((n) =>
          n.textContent.startsWith("Grade")
        );
        expect(gradeRow.getAttribute("data-differs")).toBe("true");
        expect(gradeRow.textContent).not.toContain("differs");
        const locationRow = [...matrix.querySelectorAll("th[scope='row']")].find((n) =>
          n.textContent.startsWith("Location")
        );
        expect(locationRow.getAttribute("data-differs")).toBe("false");

        // Undocumented values are demoted, not hidden.
        expect(matrix.textContent).toContain("—");
        expect(matrix.querySelector("[aria-label='Not documented']")).not.toBeNull();

        // A tumor shows its own value, even when it reads like its cancer's.
        expect(matrix.textContent).not.toMatch(/same as cancer/i);
        const tumorLocation = [...matrix.querySelectorAll("button")].filter(
          (button) => button.textContent === "Upper-Outer Quadrant of the Breast"
        );
        act(() => {
          tumorLocation.forEach((button) =>
            button.dispatchEvent(new MouseEvent("click", { bubbles: true }))
          );
        });
        expect(onFactSelect).toHaveBeenCalledWith("t-location");
        expect(matrix.textContent).toContain("Tumor 1");

        // Values stay clickable, and link to their documents.
        const gradeValue = [...matrix.querySelectorAll("button")].find(
          (button) => button.textContent === "3"
        );
        act(() => {
          gradeValue.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });
        expect(onFactSelect).toHaveBeenCalledWith("c-grade");
      } finally {
        unmount();
      }
    });
  });


  describe("compact view (the only view)", () => {
    const renderBeta = (element) => renderComponent(element);
    const betaCancers = [
      cancers[0],
      {
        cancerId: "cancer-2",
        title: "cancer-2",
        collatedCancerFacts: [
          {
            categoryName: "Location",
            facts: [fact("c2-location", "Upper-Outer Quadrant of the Breast")],
          },
          { categoryName: "Grade", facts: [fact("c2-grade", "1")] },
        ],
        tnm: [{ data: { T: [], N: [], M: [] } }],
        tumors: {
          listViewData: [
            {
              id: "tumor-2",
              data: [{ category: "Location", facts: [fact("t2-location", "Nipple")] }],
            },
          ],
        },
      },
    ];

    it("turns the comparison on its side: the cancers as rows, the attributes as columns", () => {
      const onFactSelect = jest.fn();
      const { container, unmount } = renderBeta(
        <CancerTumorSummaryCard cancers={betaCancers} onFactSelect={onFactSelect} />
      );

      try {
        const table = container.querySelector("[data-testid='cancer-comparison-table']");
        expect(table).not.toBeNull();
        expect(container.querySelector("[data-testid='cancer-comparison-matrix']")).toBeNull();
        expect(container.querySelectorAll("[data-testid='cancer-summary-record']")).toHaveLength(0);

        // A row per cancer, so a few short rows rather than one per attribute.
        const rows = [...container.querySelectorAll("[data-testid='cancer-comparison-table-row']")];
        expect(rows).toHaveLength(2);
        expect(rows[0].querySelector("th[scope='row']").textContent).toContain("Cancer 1");
        expect(rows[1].querySelector("th[scope='row']").textContent).toContain("Cancer 2");

        // Attributes are column headings, grouped under Cancer and Tumor.
        const columnHeads = [...table.querySelectorAll("th[scope='col']")].map((n) => n.textContent);
        expect(columnHeads.some((text) => text.startsWith("Grade"))).toBe(true);
        const groups = [...table.querySelectorAll("th[scope='colgroup']")].map((n) => n.textContent);
        expect(groups).toEqual(expect.arrayContaining(["Cancer", "Tumor 1"]));

        // The columns where the cancers disagree carry data-differs, with no visible label.
        const gradeHead = [...table.querySelectorAll("th[scope='col']")].find((n) =>
          n.textContent.startsWith("Grade")
        );
        expect(gradeHead.getAttribute("data-differs")).toBe("true");
        expect(gradeHead.textContent).not.toContain("differs");

        // Values are still clickable and link to their documents.
        const gradeValue = [...rows[0].querySelectorAll("button")].find((b) => b.textContent === "3");
        act(() => {
          gradeValue.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });
        expect(onFactSelect).toHaveBeenCalledWith("c-grade");
      } finally {
        unmount();
      }
    });

    it("always shows every column, including ones no cancer documents", () => {
      const sparse = betaCancers.map((cancer) => ({
        ...cancer,
        tnm: [{ data: { T: [], N: [], M: [] } }],
      }));
      const { container, unmount } = renderBeta(<CancerTumorSummaryCard cancers={sparse} />);

      try {
        const heads = [...container.querySelectorAll("th[scope='col']")].map((n) => n.textContent);
        expect(heads.some((text) => text.startsWith("TNM"))).toBe(true);
        expect(
          container.querySelector("[data-testid='cancer-comparison-undocumented-toggle']")
        ).toBeNull();
      } finally {
        unmount();
      }
    });
  });

  it("renders only the header when collapsed", () => {
    const { container, unmount } = renderComponent(
      <CancerTumorSummaryCard
        cancers={cancers}
        contentAutoHeight
        expanded={false}
        onToggleExpanded={() => {}}
        collapsiblePanelId="cancer-panel-body"
      />
    );

    const toggle = container.querySelector(
      'button[aria-label="Expand Cancer and Tumor Detail section"]'
    );
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector('[data-testid="cancer-summary-record"]')).toBeNull();
    expect(container.querySelector("#cancer-panel-body")).toBeNull();

    unmount();
  });
});

describe("CancerTumorSummaryCard aside", () => {
  const renderWithAside = (props) =>
    renderComponent(
      <CancerTumorSummaryCard
        cancers={cancers}
        asideContent={<span data-testid="demographics">Gender female</span>}
        onToggleExpanded={() => {}}
        {...props}
      />
    );

  it("puts the caller's content beside the cancers, not in the title row", () => {
    const { container, unmount } = renderWithAside();
    try {
      expect(container.querySelectorAll("[data-testid='demographics']")).toHaveLength(1);
      expect(container.querySelector(".MuiCardHeader-root [data-testid='demographics']")).toBeNull();
      const header = container.querySelector(".MuiCardHeader-root");
      expect(header.querySelector(".MuiCardHeader-action").textContent).toContain("1 cancer");
      expect(header.textContent).not.toContain("differ");
    } finally {
      unmount();
    }
  });

  it("moves it into the title row while the card is folded, and keeps it with no cancers", () => {
    const folded = renderWithAside({ expanded: false });
    expect(folded.container.querySelector(".MuiCardHeader-root [data-testid='demographics']")).not.toBeNull();
    folded.unmount();

    const empty = renderWithAside({ cancers: [] });
    expect(empty.container.querySelector("[data-testid='demographics']")).not.toBeNull();
    empty.unmount();
  });
});

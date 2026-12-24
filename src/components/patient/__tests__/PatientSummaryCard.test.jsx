/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import PatientSummaryCard from "../PatientSummaryCard";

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
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

describe("PatientSummaryCard", () => {
  it("labels negated findings only, and keeps every finding (#49)", () => {
    const names = ["Mass", "Nausea", "Lymph Node Metastasis", "Lymph Node Metastasis"];
    const sections = [
      {
        key: "findings",
        label: "Findings",
        items: [
          { name: names[0], uncertain: true, conflicted: true },
          { name: names[1], historic: true, documentIds: ["d1"], selection: { documentIds: ["d1"] } },
          { name: names[2] },
          { name: names[3], negated: true, historic: true },
        ],
      },
    ];

    const { container, unmount } = renderComponent(
      <PatientSummaryCard sections={sections} onSelectItem={() => {}} />
    );

    // A negated finding keeps DeepPhe's name and gets the flag, never a "No ..." name.
    expect(container.textContent).not.toContain("No Lymph Node Metastasis");
    const chips = [...container.querySelectorAll(".MuiChip-label")].map((chip) => chip.textContent);
    expect(chips).toEqual(["negated"]);
    expect(container.innerHTML).not.toMatch(/conflicted|historic|uncertain/i);
    const scroll = container.querySelector('[data-testid="patient-summary-card-scroll"]');
    expect(scroll.textContent).toBe(`Findings${names.join("")}negated`);

    unmount();
  });

  it("names the negated flag on a finding that opens its source documents", () => {
    const sections = [
      {
        key: "findings",
        label: "Findings",
        items: [{ name: "Heart", negated: true, documentIds: ["d1"], selection: { documentIds: ["d1"] } }],
      },
    ];

    const { container, unmount } = renderComponent(
      <PatientSummaryCard sections={sections} onSelectItem={() => {}} />
    );

    expect(container.querySelector('button[aria-label="Heart, negated: open source document"]')).not.toBeNull();

    unmount();
  });

  it("gives a historic finding the same color as any other", () => {
    const linked = { documentIds: ["d1"], selection: { documentIds: ["d1"] } };
    const sections = [
      {
        key: "findings",
        label: "Findings",
        items: [
          { name: "Nausea", ...linked },
          { name: "Nausea", ...linked, historic: true },
          { name: "Heart" },
          { name: "Heart", historic: true },
        ],
      },
    ];

    const { container, unmount } = renderComponent(
      <PatientSummaryCard sections={sections} onSelectItem={() => {}} />
    );
    const colors = (selector) =>
      [...container.querySelectorAll(selector)].map((node) => getComputedStyle(node).color);
    const [link, historicLink] = colors('button[aria-label^="Nausea"]');
    expect(historicLink).toBe(link);
    const [plain, historicPlain] = colors(
      '[data-testid="patient-summary-card-scroll"] span.MuiTypography-body2'
    );
    expect(historicPlain).toBe(plain);

    unmount();
  });

  it("shows the highest confidence before a multi-document source count", () => {
    const sections = [
      {
        key: "diagnoses",
        label: "Diagnoses",
        items: [
          {
            name: "Multi-source Finding",
            documentIds: ["d1", "d2"],
            selection: {
              bestConfidence: 0.9,
              documentIds: ["d1", "d2"],
              documentRanking: [
                { documentId: "d1", confidence: 0.9 },
                { documentId: "d2", confidence: 0.7 },
              ],
            },
          },
        ],
      },
    ];

    const { container, unmount } = renderComponent(
      <PatientSummaryCard
        sections={sections}
        confidenceThreshold={50}
        onSelectItem={jest.fn()}
      />
    );

    expect(container.textContent).toContain("Multi-source Finding90% (2)");
    expect(container.querySelector('button[aria-label*="90% confidence"]')).not.toBeNull();

    unmount();
  });

  it("does not show a highest chip in the source document picker", () => {
    const sections = [
      {
        key: "diagnoses",
        label: "Diagnoses",
        items: [
          {
            name: "Multi-source Finding",
            documentIds: ["d1", "d2"],
            selection: {
              bestConfidence: 1,
              documentIds: ["d1", "d2"],
              documentRanking: [
                {
                  documentId: "d1",
                  type: "Clinical Note",
                  formattedDate: "2011/03/01",
                  confidence: 1,
                },
                {
                  documentId: "d2",
                  type: "Surgical Pathology Report",
                  formattedDate: "2010/07/10",
                  confidence: 1,
                },
              ],
            },
          },
        ],
      },
    ];

    const { container, unmount } = renderComponent(
      <PatientSummaryCard
        sections={sections}
        confidenceThreshold={50}
        onSelectItem={jest.fn()}
      />
    );

    const trigger = container.querySelector(
      'button[aria-label*="choose from 2 source documents"]'
    );
    expect(trigger).not.toBeNull();

    act(() => {
      trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(document.body.textContent).toContain("Clinical Note");
    expect(document.body.textContent).toContain("Surgical Pathology Report");
    expect(document.body.textContent).not.toContain("highest");
    expect(document.body.querySelector('[aria-label*="highest confidence"]')).toBeNull();

    unmount();
  });

  it("uses the summary body as the scroll container", () => {
    const sections = [
      {
        key: "diagnoses",
        label: "Diagnoses",
        items: [{ name: "Invasive Breast Carcinoma" }],
      },
    ];

    const { container, unmount } = renderComponent(
      <PatientSummaryCard sections={sections} />
    );

    const scrollBody = container.querySelector(
      '[data-testid="patient-summary-card-scroll"]'
    );

    expect(scrollBody).not.toBeNull();
    expect(window.getComputedStyle(scrollBody).overflowY).toBe("auto");

    unmount();
  });

  describe("findings below the confidence level", () => {
    const scored = (name, bestConfidence, extra = {}) => ({
      name,
      documentIds: ["d1"],
      selection: { factId: name, bestConfidence, documentRanking: [{ documentId: "d1", confidence: bestConfidence }] },
      ...extra,
    });
    const sections = [
      {
        key: "a",
        label: "Mixed",
        items: [scored("Low", 0.2), scored("At the level", 0.85), { name: "Unscored" }, scored("Sure", 1)],
      },
      { key: "b", label: "All low", items: [scored("Weak", 0.84, { negated: true }), scored("Weaker", 0.3)] },
    ];
    const render = (props) => renderComponent(<PatientSummaryCard sections={sections} {...props} />);
    const names = (container) =>
      [...container.querySelectorAll("button[aria-label*=\"open source document\"]")].map(
        (button) => button.getAttribute("aria-label")
      );
    const noticeText = (container) =>
      container.querySelector('[data-testid="below-level-notice"] [aria-live="polite"]').textContent;
    const click = (container, label) =>
      act(() => {
        [...container.querySelectorAll("button")].find((button) => button.textContent === label).click();
      });

    it("hides nothing at 0%", () => {
      const { container, unmount } = render({ onSelectItem: () => {} });
      expect(names(container)).toHaveLength(5);
      expect(noticeText(container)).toBe("");
      const slider = container.querySelector('input[type="range"]');
      expect(slider.getAttribute("aria-label")).toBe("Minimum finding confidence percent");
      expect(slider.value).toBe("0");
      unmount();
    });

    it("hides them, and counts them for the patient and in each section", () => {
      const { container, unmount } = render({ confidenceThreshold: 85, onSelectItem: () => {} });
      // One exactly at the level stays, and so does one with no score.
      expect(names(container)).toEqual(["At the level: open source document", "Sure: open source document"]);
      expect(container.textContent).toContain("Unscored");
      expect(noticeText(container)).toBe("3 of 6 findings are below 85% confidence and hidden.");
      expect(
        [...container.querySelectorAll('[data-testid="section-below-level"]')].map((node) => node.textContent)
      ).toEqual([
        "1 of 4 findings is below 85% confidence and hidden.",
        "All 2 findings are below 85% confidence and hidden.",
      ]);
      unmount();
    });

    it("shows them under a heading, with their confidence, and hides them again", () => {
      const onSelectItem = jest.fn();
      const { container, unmount } = render({ confidenceThreshold: 85, onSelectItem });
      click(container, "Show findings below 85%");
      expect(noticeText(container)).toBe("3 of 6 findings are below 85% confidence and shown.");
      expect([...container.querySelectorAll("h4")].map((node) => node.textContent)).toEqual([
        "Below 85% confidence (1)",
        "Below 85% confidence (2)",
      ]);
      const low = [...container.querySelectorAll('[data-below-confidence="true"]')];
      expect(low.map((node) => node.textContent)).toEqual(["Low20%", "Weak84%negated", "Weaker30%"]);
      const button = low[0].querySelector("button");
      expect(button.getAttribute("aria-label")).toBe(
        "Low: 20% confidence, open source document. Below the confidence level"
      );
      expect(getComputedStyle(button).borderTopStyle).not.toBe("dashed");
      act(() => button.click());
      expect(onSelectItem).toHaveBeenCalledTimes(1);

      click(container, "Hide findings below 85%");
      expect(names(container)).toHaveLength(2);
      unmount();
    });

    it("starts over with them hidden after the level was back at 0%", () => {
      function Harness() {
        const [level, setLevel] = React.useState(85);
        return (
          <>
            <button type="button" onClick={() => setLevel(0)}>zero</button>
            <button type="button" onClick={() => setLevel(85)}>raise</button>
            <PatientSummaryCard sections={sections} confidenceThreshold={level} onSelectItem={() => {}} />
          </>
        );
      }
      const { container, unmount } = renderComponent(<Harness />);
      click(container, "Show findings below 85%");
      expect(names(container)).toHaveLength(5);
      click(container, "zero");
      click(container, "raise");
      expect(names(container)).toHaveLength(2);
      unmount();
    });
  });

  it("collapses to its header, hiding the findings body and confidence slider", () => {
    const sections = [
      {
        key: "diagnoses",
        label: "Diagnoses",
        items: [{ name: "Some Finding" }],
      },
    ];
    const onToggleExpanded = jest.fn();

    const { container, unmount } = renderComponent(
      <PatientSummaryCard
        sections={sections}
        expanded={false}
        onToggleExpanded={onToggleExpanded}
        collapsiblePanelId="summary-panel-body"
      />
    );

    const toggle = container.querySelector(
      'button[aria-label="Expand Patient Summary section"]'
    );
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    // The body is not on the page now, so nothing may point at it.
    expect(toggle.getAttribute("aria-controls")).toBeNull();
    // Body + confidence slider are gone while collapsed.
    expect(container.querySelector('[data-testid="patient-summary-card-scroll"]')).toBeNull();
    expect(container.querySelector('input[type="range"]')).toBeNull();
    expect(container.textContent).not.toContain("Some Finding");

    act(() => {
      toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onToggleExpanded).toHaveBeenCalledTimes(1);

    unmount();
  });
});

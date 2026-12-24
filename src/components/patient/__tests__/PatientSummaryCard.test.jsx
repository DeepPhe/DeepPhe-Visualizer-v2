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
    const [plain, historicPlain] = colors("span.MuiTypography-body2");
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

  it("greys out findings below the confidence slider threshold, in place, and reports how many", () => {
    const sections = [
      {
        key: "diagnoses",
        label: "Diagnoses",
        items: [
          {
            name: "High Confidence Finding",
            selection: {
              bestConfidence: 1,
              documentRanking: [{ documentId: "d1", confidence: 1 }],
            },
          },
          {
            name: "Low Confidence Finding",
            selection: {
              bestConfidence: 0.2,
              documentRanking: [{ documentId: "d2", confidence: 0.2 }],
            },
          },
        ],
      },
    ];

    const { container, unmount } = renderComponent(<PatientSummaryCard sections={sections} />);

    // The confidence filter starts at 0%, so nothing is greyed.
    expect(container.textContent).toContain("High Confidence Finding");
    expect(container.textContent).toContain("Low Confidence Finding");
    expect(container.textContent).not.toContain("greyed out");

    const slider = container.querySelector('input[type="range"]');
    expect(slider).not.toBeNull();
    expect(slider.getAttribute("aria-label")).toBe("Minimum finding confidence percent");

    expect(slider.value).toBe("0");

    unmount();

    const onSelectItem = jest.fn();
    sections[0].items[1].documentIds = ["d2"];
    sections[0].items.push({ name: "Unscored Finding" });
    const filtered = renderComponent(
      <PatientSummaryCard sections={sections} confidenceThreshold={100} onSelectItem={onSelectItem} />
    );
    expect(filtered.container.textContent).toContain("High Confidence Finding");
    expect(filtered.container.textContent).toContain("1 finding below 100% confidence greyed out.");
    // Only the low one: a finding with no score is never greyed.
    const greyed = filtered.container.querySelectorAll('[data-greyed="true"]');
    expect(greyed).toHaveLength(1);
    const button = greyed[0].querySelector("button");
    expect(button.getAttribute("aria-label")).toBe(
      "Low Confidence Finding: open source document. Below the confidence setting"
    );
    // Marked by more than color (#48), and only the low one.
    expect(getComputedStyle(button).borderTopStyle).toBe("dashed");
    act(() => button.click());
    expect(onSelectItem).toHaveBeenCalledTimes(1);
    filtered.unmount();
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

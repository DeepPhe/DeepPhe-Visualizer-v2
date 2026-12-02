/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import PatientDocumentViewerCard from "../PatientDocumentViewerCard";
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

function buildDocumentPayload() {
  return {
    id: "doc-1",
    name: "Clinical Note",
    text: "Tumor in left breast.",
    mentions: [
      { id: "m-neoplasm", begin: 0, end: 5, confidence: 0.95, negated: false },
      { id: "m-side", begin: 9, end: 13, confidence: 0.87, negated: true },
    ],
  };
}

function buildConceptPayload() {
  return [
    {
      id: "c-neoplasm",
      name: "Neoplasm",
      preferredText: "Tumor",
      classUri: "Neoplasm",
      dpheGroup: "Neoplasm",
      codingScheme: "SNOMED CT",
      mentionIds: ["m-neoplasm"],
    },
    {
      id: "c-side",
      name: "Side",
      classUri: "Side",
      dpheGroup: "Side",
      mentionIds: ["m-side"],
    },
  ];
}

function SyncedConfidenceHarness() {
  // The Patient Summary slider and the viewer slider are independent (viewer starts at 0).
  const [confidenceThreshold, setConfidenceThreshold] = React.useState(100);
  const [viewerThreshold, setViewerThreshold] = React.useState(0);
  const sections = [
    {
      key: "diagnoses",
      label: "Diagnoses",
      items: [
        {
          name: "High Confidence Finding",
          selection: { bestConfidence: 0.9 },
        },
      ],
    },
  ];

  return (
    <>
      <PatientSummaryCard
        sections={sections}
        confidenceThreshold={confidenceThreshold}
        onConfidenceThresholdChange={setConfidenceThreshold}
      />
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
        confidenceThreshold={viewerThreshold}
        onConfidenceThresholdChange={setViewerThreshold}
      />
    </>
  );
}

function findButton(container, label) {
  return (
    [...container.querySelectorAll("button")].find(
      (button) => button.textContent.trim() === label
    ) || null
  );
}

function clickButton(container, label) {
  act(() => {
    findButton(container, label).dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

// Selected chips render a bold label.
function selectedChipCount(container) {
  return [...container.querySelectorAll(".MuiChip-root")].filter(
    (chip) => getComputedStyle(chip).fontWeight === "700"
  ).length;
}

function chipCount(container) {
  return container.querySelectorAll(".MuiChip-root").length;
}

describe("PatientDocumentViewerCard", () => {
  test("confidence slider and histogram span 0 to 100", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
      />
    );
    const slider = container.querySelector('input[aria-label="Document viewer confidence percent"]');
    expect(slider.getAttribute("min")).toBe("0");
    expect(slider.getAttribute("max")).toBe("100");
    expect(slider.value).toBe("0");
    expect(container.textContent).toContain("Confidence: 0%");
    unmount();
  });

  test("mentions below the threshold stay in the text, greyed and clickable", () => {
    const lowDocument = {
      ...buildDocumentPayload(),
      mentions: [
        { id: "m-neoplasm", begin: 0, end: 5, confidence: 0.95, negated: false },
        { id: "m-side", begin: 9, end: 13, confidence: 0.2, negated: false },
      ],
    };
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={lowDocument}
        concepts={buildConceptPayload()}
        confidenceThreshold={50}
      />
    );
    const mentions = container.querySelectorAll('[role="button"][aria-label^="Mention "]');
    expect(mentions.length).toBe(2);
    expect(mentions[0].hasAttribute("data-greyed")).toBe(false);
    expect(mentions[1].getAttribute("data-greyed")).toBe("true");
    expect(getComputedStyle(mentions[1]).backgroundColor).toBe("rgb(224, 224, 224)");
    act(() => {
      mentions[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(selectedChipCount(container)).toBe(1);
    unmount();

    const view = renderComponent(
      <PatientDocumentViewerCard
        document={lowDocument}
        concepts={buildConceptPayload()}
        confidenceThreshold={0}
      />
    );
    expect(view.container.querySelectorAll("[data-greyed]").length).toBe(0);
    view.unmount();
  });

  test("By Concept greys by the concept's own confidence, By Mention by each mention", () => {
    const doc = {
      id: "d",
      text: "Tumor and tumor.",
      mentions: [
        { id: "m1", begin: 0, end: 5, confidence: 90 },
        { id: "m2", begin: 10, end: 15, confidence: 30 },
      ],
    };
    const concepts = [
      { id: "c1", name: "Neoplasm", dpheGroup: "Neoplasm", mentionIds: ["m1", "m2"], confidence: 20 },
    ];
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard document={doc} concepts={concepts} confidenceThreshold={50} />
    );
    // By Mention (default): only the 30% mention is below 50.
    expect(container.querySelectorAll("[data-greyed]").length).toBe(1);
    act(() => {
      container.querySelector("#document-viewer-tab-2").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    const byConcept = container.querySelector('input[value="byConcept"]');
    act(() => {
      byConcept.click();
    });
    // Concept confidence 20 < 50: both mentions grey.
    expect(container.querySelectorAll("[data-greyed]").length).toBe(2);
    unmount();
  });

  test("a selected concept's mentions and chip are outlined, others keep their colours", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
      />
    );
    const mentions = () => [...container.querySelectorAll('[role="button"][aria-label^="Mention "]')];
    expect(mentions().length).toBe(2);
    expect(mentions().some((node) => node.hasAttribute("data-selected"))).toBe(false);
    act(() => {
      mentions()[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    // Selection never filters: both mentions remain, only the selected one is outlined.
    expect(mentions().length).toBe(2);
    expect(mentions()[0].getAttribute("data-selected")).toBe("true");
    expect(mentions()[1].hasAttribute("data-selected")).toBe(false);
    expect(getComputedStyle(mentions()[0]).boxShadow).not.toBe("none");
    expect(getComputedStyle(mentions()[0]).borderStyle).not.toBe("solid");
    expect(getComputedStyle(mentions()[1]).boxShadow).toBe("none");
    const chips = [...container.querySelectorAll(".MuiChip-root")];
    expect(getComputedStyle(chips[0]).boxShadow).not.toBe("none");
    expect(getComputedStyle(chips[1]).boxShadow).toBe("none");
    // No dimming: unselected chip keeps its colour.
    expect(getComputedStyle(chips[1]).backgroundColor).not.toBe("");
    unmount();
  });

  test("overlapping mentions are all highlighted and listed in the tooltip label", () => {
    const doc = {
      id: "d",
      text: "left breast mass",
      mentions: [
        { id: "a", begin: 0, end: 11, confidence: 80, negated: true },
        { id: "b", begin: 5, end: 16, confidence: 60 },
      ],
    };
    const concepts = [
      { id: "ca", name: "Left Breast", dpheGroup: "Body Part", mentionIds: ["a"] },
      { id: "cb", name: "Breast Mass", dpheGroup: "Mass", mentionIds: ["b"] },
    ];
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard document={doc} concepts={concepts} />
    );
    const nodes = [...container.querySelectorAll('[role="button"][aria-label^="Mention "]')];
    expect(nodes.map((node) => node.textContent.replace(/°/g, ""))).toEqual(["left ", "breast", " mass"]);
    expect(nodes[1].getAttribute("aria-label")).toContain("Left Breast");
    expect(nodes[1].getAttribute("aria-label")).toContain("Breast Mass");
    // Negation mark once, on the last piece of mention "a" only.
    expect(container.querySelectorAll("[data-negation-mark]").length).toBe(1);
    expect(nodes[1].querySelector("[data-negation-mark]")).not.toBeNull();
    // Shift-click selects every covering concept.
    act(() => {
      nodes[1].dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    expect(selectedChipCount(container)).toBe(2);
    unmount();
  });

  test("unchecking a group removes its concepts from the Concept List, with an empty state", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
      />
    );
    expect(chipCount(container)).toBe(2);
    act(() => {
      container.querySelector("#document-viewer-tab-1").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    const boxes = () => [...container.querySelectorAll('input[type="checkbox"]')];
    expect(boxes().length).toBe(2);
    act(() => {
      boxes()[0].click();
    });
    // The Group Filter tab still lists every group.
    expect(boxes().length).toBe(2);
    act(() => {
      container.querySelector("#document-viewer-tab-0").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(chipCount(container)).toBe(1);
    act(() => {
      container.querySelector("#document-viewer-tab-1").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    clickButton(container, "UNCHECK ALL");
    act(() => {
      container.querySelector("#document-viewer-tab-0").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(chipCount(container)).toBe(0);
    expect(container.textContent).toContain("All concept groups are switched off");
    expect(container.querySelectorAll('[role="button"][aria-label^="Mention "]').length).toBe(0);
    unmount();
  });

  test("a selected concept shows counts, confidence and group under the Concept List", () => {
    const concepts = buildConceptPayload();
    concepts[0].confidence = 88;
    concepts[0].mentionIds = ["m-neoplasm", "m-other-doc", "m-other-doc"];
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard document={buildDocumentPayload()} concepts={concepts} />
    );
    expect(container.querySelector('[data-testid="selected-concept-details"]')).toBeNull();
    clickButton(container, "Select all");
    const details = container.querySelectorAll('[data-testid="selected-concept-detail"]');
    expect(details.length).toBe(2);
    expect(details[0].textContent).toContain("Neoplasm");
    expect(details[0].textContent).toContain("Document mentions 1");
    expect(details[0].textContent).toContain("Patient mentions 2");
    expect(details[0].textContent).toContain("Concept confidence 88%");
    const region = container.querySelector('[data-testid="selected-concept-details"]');
    expect(getComputedStyle(region).overflowY).toBe("auto");
    unmount();
  });

  test("the column divider is a keyboard and pointer operable separator", () => {
    window.localStorage.removeItem("dphe.documentViewer.conceptColumnPercent");
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard document={buildDocumentPayload()} concepts={buildConceptPayload()} />
    );
    const separator = container.querySelector('[role="separator"]');
    expect(separator.getAttribute("aria-orientation")).toBe("vertical");
    const initial = Number(separator.getAttribute("aria-valuenow"));
    const min = Number(separator.getAttribute("aria-valuemin"));
    const max = Number(separator.getAttribute("aria-valuemax"));
    expect(min).toBeLessThan(initial);
    expect(max).toBeGreaterThan(initial);
    const key = (name) =>
      act(() => {
        separator.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
      });
    key("ArrowRight");
    expect(Number(separator.getAttribute("aria-valuenow"))).toBe(initial + 2);
    key("Home");
    expect(Number(separator.getAttribute("aria-valuenow"))).toBe(min);
    key("End");
    expect(Number(separator.getAttribute("aria-valuenow"))).toBe(max);
    expect(window.localStorage.getItem("dphe.documentViewer.conceptColumnPercent")).not.toBeNull();
    act(() => {
      separator.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    });
    expect(Number(separator.getAttribute("aria-valuenow"))).toBe(initial);
    expect(window.localStorage.getItem("dphe.documentViewer.conceptColumnPercent")).toBeNull();

    // Pointer drag.
    const layout = container.querySelector('[data-testid="patient-document-viewer-layout"]');
    layout.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 400, right: 1000, bottom: 400 });
    act(() => {
      separator.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true, clientX: 330 }));
    });
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 507 }));
    });
    expect(Number(separator.getAttribute("aria-valuenow"))).toBe(50);
    act(() => {
      window.dispatchEvent(new MouseEvent("pointerup"));
    });
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 800 }));
    });
    expect(Number(separator.getAttribute("aria-valuenow"))).toBe(50);
    window.localStorage.removeItem("dphe.documentViewer.conceptColumnPercent");
    unmount();
  });

  test("Clear empties the selection and Select all restores it (uncontrolled)", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
      />
    );
    expect(chipCount(container)).toBe(2);
    expect(selectedChipCount(container)).toBe(0);
    clickButton(container, "Select all");
    expect(selectedChipCount(container)).toBe(2);
    clickButton(container, "Clear");
    expect(selectedChipCount(container)).toBe(0);
    unmount();
  });

  test("pressing Enter on a mention span toggles its concept like a click", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
        confidenceThreshold={50}
      />
    );
    expect(selectedChipCount(container)).toBe(0);
    const mention = container.querySelector('[role="button"][aria-label^="Mention "]');
    expect(mention.tagName).toBe("SPAN");
    act(() => {
      mention.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(selectedChipCount(container)).toBe(1);
    // A click on the same mention toggles it off the same way.
    act(() => {
      container
        .querySelector('[role="button"][aria-label^="Mention "]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(selectedChipCount(container)).toBe(0);
    unmount();
  });

  test("starts with nothing selected and Select all/Clear report up in controlled mode", () => {
    const handleChange = jest.fn();
    function Harness() {
      const [ids, setIds] = React.useState([]);
      return (
        <PatientDocumentViewerCard
          document={buildDocumentPayload()}
          concepts={buildConceptPayload()}
          selectedConceptIds={ids}
          onSelectedConceptIdsChange={(next) => {
            handleChange(next);
            setIds(next);
          }}
        />
      );
    }
    const { container, unmount } = renderComponent(<Harness />);
    expect(handleChange).not.toHaveBeenCalled();
    expect(selectedChipCount(container)).toBe(0);
    clickButton(container, "Select all");
    expect(handleChange).toHaveBeenLastCalledWith(["c-neoplasm", "c-side"]);
    expect(selectedChipCount(container)).toBe(2);
    clickButton(container, "Clear");
    expect(handleChange).toHaveBeenLastCalledWith([]);
    expect(selectedChipCount(container)).toBe(0);
    unmount();
  });

  test("keeps its own confidence threshold, independent of the patient summary slider", () => {
    const { container, unmount } = renderComponent(<SyncedConfidenceHarness />);

    const documentViewerSlider = container.querySelector(
      'input[aria-label="Document viewer confidence percent"]'
    );
    expect(documentViewerSlider.value).toBe("0");

    const confidenceTab = container.querySelector("#document-viewer-tab-2");
    act(() => {
      confidenceTab.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const histogram = container.querySelector('svg[aria-label="Mention confidence histogram"]');
    histogram.parentElement.getBoundingClientRect = () => ({
      left: 0,
      width: 360,
      top: 0,
      right: 360,
      bottom: 220,
      height: 220,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    act(() => {
      histogram.parentElement.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, cancelable: true, clientX: 289 })
      );
    });

    const summarySlider = container.querySelector(
      'input[aria-label="Minimum finding confidence percent"]'
    );
    expect(summarySlider.getAttribute("min")).toBe("0");
    expect(summarySlider.value).toBe("100");
    expect(documentViewerSlider.value).toBe("80");
    expect(container.textContent).toContain("Confidence: 80%");
    const histogramLabels = [...histogram.querySelectorAll("text")].map(
      (label) => label.textContent
    );
    expect(histogramLabels).toContain("0%");
    expect(histogramLabels).toContain("100%");
    expect(histogramLabels).toContain("10%");

    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value"
    ).set;
    act(() => {
      nativeInputValueSetter.call(summarySlider, "65");
      summarySlider.dispatchEvent(new Event("input", { bubbles: true }));
      summarySlider.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(summarySlider.value).toBe("65");
    expect(documentViewerSlider.value).toBe("80");
    expect(container.textContent).toContain("Confidence: 80%");

    act(() => {
      nativeInputValueSetter.call(documentViewerSlider, "90");
      documentViewerSlider.dispatchEvent(new Event("input", { bubbles: true }));
      documentViewerSlider.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(summarySlider.value).toBe("65");
    expect(documentViewerSlider.value).toBe("90");
    expect(container.textContent).toContain("Confidence: 90%");

    unmount();
  });

  test("renders tabbed controls and does not render legacy slider controls", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
        confidenceThreshold={50}
      />
    );

    expect(container.textContent).toContain("Concept List");
    expect(container.textContent).toContain("Group Filter");
    expect(container.textContent).toContain("Confidence Filter");
    expect(container.querySelector('[aria-label="Mention confidence filter"]')).toBeNull();
    expect(container.textContent).not.toContain("Showing mentions with confidence >=");

    unmount();
  });

  test("renders highlighted mention overlay buttons in text pane", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
        confidenceThreshold={50}
      />
    );

    const mentionButtons = container.querySelectorAll('[role="button"][aria-label^="Mention "]');
    expect(mentionButtons.length).toBeGreaterThan(0);
    expect(container.textContent).toContain("Neoplasm (1)");
    expect(container.textContent).toContain("Side (1)");

    unmount();
  });

  test("lets an embedded viewer grow to its full content without nested scrolling", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        embedded
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
        confidenceThreshold={50}
        collapsiblePanelId="natural-height-viewer"
      />
    );

    const card = container.querySelector('[data-testid="patient-document-viewer-card"]');
    const content = container.querySelector("#natural-height-viewer");
    const textPane = container.querySelector('[data-testid="patient-document-text-pane"]');
    const conceptPanelBody = container.querySelector('[role="tabpanel"]').parentElement;

    expect(window.getComputedStyle(card).height).toBe("auto");
    expect(window.getComputedStyle(content).overflow).toBe("visible");
    expect(window.getComputedStyle(textPane).height).toBe("auto");
    expect(window.getComputedStyle(textPane).overflowY).toBe("visible");
    expect(window.getComputedStyle(conceptPanelBody).overflow).toBe("visible");

    unmount();
  });

  test("shows complete concept and mention details when a concept is hovered", () => {
    jest.useFakeTimers();
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
        confidenceThreshold={50}
      />
    );

    const conceptChip = container.querySelector('[role="button"][aria-label^="Neoplasm."]');
    expect(conceptChip).not.toBeNull();
    expect(conceptChip.getAttribute("aria-label")).toContain("Confidence 95%");

    act(() => {
      conceptChip.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      jest.advanceTimersByTime(300);
    });

    const tooltip = document.body.querySelector('[data-testid="concept-details-tooltip"]');
    expect(tooltip).not.toBeNull();
    expect(tooltip.textContent).toContain("Preferred textTumor");
    expect(tooltip.textContent).toContain("Semantic groupNeoplasm");
    expect(tooltip.textContent).toContain("Mention confidence95%");
    expect(tooltip.textContent).toContain("Concept Confidence95%");
    expect(tooltip.textContent).toContain("Document Mention Count1");
    expect(tooltip.textContent).toContain("Patient Mention Count1");
    expect(tooltip.textContent).toContain("Coding SchemeSNOMED CT");
    expect(tooltip.textContent).toContain("Tumor — 95%");
    expect(tooltip.textContent).toContain("Affirmed · Certain · Current");
    expect(tooltip.textContent).toContain("Offsets 0–5 · ID m-neoplasm");

    unmount();
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  test("collapses the whole viewer to its header while keeping close reachable", () => {
    const onToggleExpanded = jest.fn();
    const onClose = jest.fn();
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        embedded
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
        confidenceThreshold={50}
        expanded={false}
        onToggleExpanded={onToggleExpanded}
        onClose={onClose}
        collapsiblePanelId="viewer-panel-body"
      />
    );

    const toggle = container.querySelector(
      'button[aria-label="Expand Document Viewer section"]'
    );
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-controls")).toBe("viewer-panel-body");
    // Report text + concept controls are hidden while collapsed…
    expect(container.querySelector('[data-testid="patient-document-text-pane"]')).toBeNull();
    expect(container.querySelector("#viewer-panel-body")).toBeNull();
    // …but the close button stays in the header.
    expect(container.querySelector('button[aria-label="Close document"]')).not.toBeNull();

    act(() => {
      toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onToggleExpanded).toHaveBeenCalledTimes(1);

    unmount();
  });

  it("opens with no concept selected and offers Select all", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
      />
    );

    try {
      expect(findButton(container, "Clear")).toBeNull();
      expect(findButton(container, "Select all")).not.toBeNull();
      expect(selectedChipCount(container)).toBe(0);
    } finally {
      unmount();
    }
  });

  it("reports a fact-driven concept selection up when the parent owns it", () => {
    const handleChange = jest.fn();
    const { unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
        selectedConceptIds={[]}
        onSelectedConceptIdsChange={handleChange}
        factSelection={{ factId: "fact-1", conceptIds: ["c-neoplasm"] }}
      />
    );

    try {
      // Selecting a fact elsewhere must still drive the highlight here. Bailing
      // out when the selection is controlled silently broke fact highlighting.
      expect(handleChange).toHaveBeenCalledWith(["c-neoplasm"]);
    } finally {
      unmount();
    }
  });

  it("still applies a fact selection when it owns the selection itself", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
        factSelection={{ factId: "fact-1", conceptIds: ["c-neoplasm"] }}
      />
    );

    try {
      // The clear-selection control only renders while concepts are selected.
      const hasClear = [...container.querySelectorAll("button")].some(
        (button) => button.textContent.trim() === "Clear"
      );
      expect(hasClear).toBe(true);
    } finally {
      unmount();
    }
  });
});

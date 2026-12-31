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

function mentionsIn(container) {
  return [...container.querySelectorAll('[role="button"][aria-label^="Mention "]')];
}

function chipLabels(container) {
  return [...container.querySelectorAll(".MuiChip-root")].map((chip) => chip.textContent);
}

function notice(container) {
  return container.querySelector('[data-testid="below-level-notice"]');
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
    expect(slider.getAttribute("step")).toBe("1");
    expect(slider.value).toBe("0");
    expect(container.textContent).toContain("Confidence: 0%");
    unmount();
  });

  // Neoplasm's own confidence is 20, though one of its mentions has 90. Left's is exactly 50.
  const levelDocument = {
    id: "d",
    text: "Tumor, tumor, left.",
    mentions: [
      { id: "m1", begin: 0, end: 5, confidence: 90 },
      { id: "m2", begin: 7, end: 12, confidence: 30 },
      { id: "m3", begin: 14, end: 18, confidence: 30 },
    ],
  };
  const levelConcepts = [
    { id: "c1", name: "Neoplasm", dpheGroup: "Neoplasm", mentionIds: ["m1", "m2"], confidence: 20 },
    { id: "c2", name: "Left", dpheGroup: "Side", mentionIds: ["m3"], confidence: 50 },
  ];
  const renderLevel = (level, props = {}) =>
    renderComponent(
      <PatientDocumentViewerCard
        document={levelDocument}
        concepts={levelConcepts}
        confidenceThreshold={level}
        {...props}
      />
    );

  test("no mention of a concept below the level is highlighted or a control (#85, #86)", () => {
    const { container, unmount } = renderLevel(50);
    // A concept exactly at the level stays.
    expect(mentionsIn(container).map((node) => node.textContent)).toEqual(["left"]);
    const pane = container.querySelector('[data-testid="patient-document-text-pane"]');
    expect(pane.textContent).toBe(levelDocument.text);
    expect(pane.querySelectorAll("[tabindex], [data-greyed], [data-below-confidence]").length).toBe(1);
    unmount();

    const view = renderLevel(0);
    expect(mentionsIn(view.container)).toHaveLength(3);
    expect(notice(view.container).textContent).toBe("");
    view.unmount();
  });

  test("the list hides concepts below the level, counts them, and shows them on request", () => {
    const { container, unmount } = renderLevel(50);
    expect(chipLabels(container)).toEqual(["Left (1)"]);
    expect(notice(container).querySelector('[aria-live="polite"]').textContent).toBe(
      "1 of 2 concepts is below 50% confidence and hidden."
    );

    clickButton(container, "Show concept below 50%");
    expect(notice(container).textContent).toContain("1 of 2 concepts is below 50% confidence and shown.");
    expect(chipLabels(container)).toEqual(["Left (1)", "Neoplasm (2), 20%"]);
    const below = container.querySelector('[data-testid="below-level-concepts"]');
    expect(below.textContent).toContain("Below 50% confidence (1)");
    const chip = below.querySelector(".MuiChip-root");
    expect(chip.getAttribute("aria-label")).toContain("Concept confidence 20%");
    expect(chip.getAttribute("aria-label")).toContain("Below the confidence level.");
    expect(getComputedStyle(chip).borderTopStyle).toBe("solid");
    // Showing them in the list does not highlight them in the text.
    expect(mentionsIn(container)).toHaveLength(1);

    clickButton(container, "Hide concept below 50%");
    expect(chipLabels(container)).toEqual(["Left (1)"]);
    unmount();
  });

  test("Select all takes only the listed concepts", () => {
    const onSelectedConceptIdsChange = jest.fn();
    const { container, unmount } = renderLevel(50, { selectedConceptIds: [], onSelectedConceptIdsChange });
    clickButton(container, "Select all");
    expect(onSelectedConceptIdsChange).toHaveBeenLastCalledWith(["c2"]);
    unmount();
  });

  test("showing the hidden concepts from another tab opens the Concept List", () => {
    const { container, unmount } = renderLevel(50);
    act(() => {
      container.querySelector("#document-viewer-tab-2").click();
    });
    clickButton(container, "Show concept below 50%");
    expect(container.querySelector("#document-viewer-tab-0").getAttribute("aria-selected")).toBe("true");
    expect(chipLabels(container)).toContain("Neoplasm (2), 20%");
    unmount();
  });

  test("a note whose concepts are all below the level says so", () => {
    const { container, unmount } = renderLevel(100);
    expect(chipLabels(container)).toEqual([]);
    expect(notice(container).textContent).toContain("All 2 concepts are below 100% confidence and hidden.");
    expect(container.querySelector('[data-testid="no-highlights-notice"]').textContent).toBe(
      "Nothing is highlighted: every concept is below 100% confidence."
    );
    unmount();
  });

  test("counts only the groups that are on", () => {
    const { container, unmount } = renderLevel(50, {
      viewerSettings: { activeTab: 0, conceptGrouping: "byLabel", disabledGroups: ["Side"], showsBelowLevel: false },
    });
    expect(notice(container).textContent).toContain(
      "The only concept in the groups that are on is below 50% confidence and hidden."
    );
    unmount();
  });

  test("a selected concept below the level is still outlined, scrolled to and named", () => {
    const originalScrollIntoView = Element.prototype.scrollIntoView;
    const scrollIntoView = jest.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const { container, unmount } = renderLevel(50, { embedded: true, selectedConceptIds: ["c1"] });
    try {
      const outlined = [...container.querySelectorAll("[data-selected]")];
      expect(outlined.map((node) => node.textContent)).toEqual(["Tumor", "tumor"]);
      expect(getComputedStyle(outlined[0]).boxShadow).not.toBe("none");
      expect(getComputedStyle(outlined[0]).backgroundColor).toBe("");
      expect(outlined[0].hasAttribute("tabindex")).toBe(false);
      expect(outlined[0].hasAttribute("role")).toBe(false);
      expect(scrollIntoView.mock.instances).toEqual([outlined[0]]);
      expect(container.querySelector('[data-testid="selected-concept-detail"]').textContent).toContain(
        "Concept confidence 20%, below the 50% level"
      );
    } finally {
      unmount();
      Element.prototype.scrollIntoView = originalScrollIntoView;
    }
  });

  test("only concepts at or above the level color a word, and its label names the others", () => {
    const doc = {
      id: "d",
      text: "ER here",
      mentions: [
        { id: "m1", begin: 0, end: 2, confidence: 90 },
        { id: "m2", begin: 0, end: 2, confidence: 90, negated: true },
      ],
    };
    const concepts = [
      { id: "c1", name: "Estrogen Receptor", dpheGroup: "Gene Product", mentionIds: ["m1"], confidence: 80 },
      { id: "c2", name: "ESR1 Gene", dpheGroup: "Gene", mentionIds: ["m1"], confidence: 40 },
      { id: "c3", name: "Estrogen", dpheGroup: "Finding", mentionIds: ["m2"], confidence: 30 },
    ];
    const onSelectedConceptIdsChange = jest.fn();
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={doc}
        concepts={concepts}
        confidenceThreshold={80}
        selectedConceptIds={[]}
        onSelectedConceptIdsChange={onSelectedConceptIdsChange}
      />
    );
    const [word] = mentionsIn(container);
    expect(word.getAttribute("aria-label")).toContain("Below the confidence level: ESR1 Gene, Estrogen");
    expect(getComputedStyle(word).borderTopStyle).not.toBe("dashed");
    // The negated mention is below the level, so it leaves no mark.
    expect(word.querySelector("[data-negation-mark]")).toBeNull();
    act(() => {
      word.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    expect(onSelectedConceptIdsChange).toHaveBeenLastCalledWith(["c1"]);
    unmount();
  });

  test("the Confidence Filter tab works by concept only and its help has a tooltip name", () => {
    const { container, unmount } = renderLevel(0);
    act(() => {
      container.querySelector("#document-viewer-tab-2").click();
    });
    expect(container.querySelector('input[type="radio"]')).toBeNull();
    expect(container.textContent).not.toMatch(/By Mention|By Concept|Occurrences/);
    const axisLabels = [...container.querySelectorAll('svg[aria-label="Concept confidence histogram"] text')].map(
      (label) => label.textContent
    );
    expect(axisLabels).toEqual(expect.arrayContaining(["Concepts", "Concept confidence"]));
    act(() => {
      container.querySelector('button[aria-label="Confidence filter help"]').click();
    });
    expect(document.body.textContent).toContain("The filter works by concept.");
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
    // Family order: Side (Anatomy) before Neoplasm (Disorder).
    const chips = [...container.querySelectorAll(".MuiChip-root")];
    expect(chips.map((chip) => chip.textContent)).toEqual(["Side (1)", "Neoplasm (1)"]);
    expect(getComputedStyle(chips[1]).boxShadow).not.toBe("none");
    expect(getComputedStyle(chips[0]).boxShadow).toBe("none");
    // No dimming: unselected chip keeps its colour.
    expect(getComputedStyle(chips[0]).backgroundColor).not.toBe("");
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
    expect(nodes.map((node) => node.textContent.replace(/⊘/g, ""))).toEqual(["left ", "breast", " mass"]);
    expect(nodes[1].getAttribute("aria-label")).toContain("Left Breast");
    expect(nodes[1].getAttribute("aria-label")).toContain("Breast Mass");
    // One negation mark on each piece of the negated mention "a", none on the rest of "b".
    expect(container.querySelectorAll("[data-negation-mark]").length).toBe(2);
    expect(nodes[0].querySelector("[data-negation-mark]")).not.toBeNull();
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
    // The text keeps every mention, greyed.
    expect(container.querySelectorAll('[role="button"][aria-label^="Mention "]').length).toBe(2);
    expect(container.querySelectorAll("[data-greyed]").length).toBe(2);
    expect(container.querySelector("[data-greyed]").getAttribute("aria-label")).toContain("Group switched off");
    act(() => {
      container.querySelector("#document-viewer-tab-1").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    clickButton(container, "CHECK ALL");
    expect(container.querySelectorAll("[data-greyed]").length).toBe(0);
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
    expect(details[1].textContent).toContain("Neoplasm");
    expect(details[1].textContent).toContain("Document mentions 1");
    expect(details[1].textContent).toContain("Patient mentions 2");
    expect(details[1].textContent).toContain("Concept confidence 88%");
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
    expect(handleChange).toHaveBeenLastCalledWith(["c-side", "c-neoplasm"]);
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

    const histogram = container.querySelector('svg[aria-label="Concept confidence histogram"]');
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
        new MouseEvent("mousedown", { bubbles: true, cancelable: true, clientX: 284 })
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
    expect(conceptChip.getAttribute("aria-label")).toContain("Concept confidence 95%");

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
    // No flag is set, so no flag line, and no made-up opposite of one.
    expect(tooltip.textContent).not.toMatch(/Affirmed|Certain|Current|Negated|Uncertain|Historic/);
    expect(tooltip.textContent).toContain("Offsets 0–5 · ID m-neoplasm");

    unmount();
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  test("says an unknown episode or document type is unknown, with no reason of our own", () => {
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={{ ...buildDocumentPayload(), episode: "unknown" }}
        concepts={buildConceptPayload()}
        selectionContext={{ source: "timeline", documentType: "unknown" }}
      />
    );

    expect(container.textContent).toContain("Document type unknown");
    expect(container.textContent).toContain("Episode unknown");
    expect(container.textContent).not.toMatch(/source data/i);

    unmount();
  });

  test("names the open document's episode under its name, however it was opened", () => {
    [
      { source: "timeline", documentType: "Clinical note" },
      { source: "fact", prettyName: "Grade 2", documentType: "Clinical note" },
      { source: "summary", prettyName: "Tamoxifen" },
      null,
    ].forEach((selectionContext) => {
      const { container, unmount } = renderComponent(
        <PatientDocumentViewerCard
          document={{ ...buildDocumentPayload(), episode: "Treatment" }}
          concepts={buildConceptPayload()}
          selectionContext={selectionContext}
        />
      );
      const episode = container.querySelector("[data-testid='document-viewer-episode']");
      expect(episode.textContent).toBe("Episode: Treatment");
      expect(episode.querySelector("[data-episode-marker='Treatment']")).not.toBeNull();
      expect(container.textContent.match(/Treatment/g)).toHaveLength(1);
      unmount();
    });
  });

  test("lists only the flags DeepPhe set on a mention", () => {
    jest.useFakeTimers();
    const payload = buildDocumentPayload();
    payload.mentions[0] = { ...payload.mentions[0], uncertain: true, historic: true };
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard
        document={payload}
        concepts={buildConceptPayload()}
        confidenceThreshold={50}
      />
    );

    act(() => {
      container
        .querySelector('[role="button"][aria-label^="Neoplasm."]')
        .dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      jest.advanceTimersByTime(300);
    });

    const tooltip = document.body.querySelector('[data-testid="concept-details-tooltip"]');
    expect(tooltip.textContent).toContain("Uncertain · Historic");
    expect(tooltip.textContent).not.toMatch(/Affirmed|Negated/);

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
    // The body is not on the page now, so nothing may point at it.
    expect(toggle.getAttribute("aria-controls")).toBeNull();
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

  describe("scrolling to the first selected mention", () => {
    const originalScrollIntoView = Element.prototype.scrollIntoView;
    let scrollIntoView;

    beforeEach(() => {
      scrollIntoView = jest.fn();
      Element.prototype.scrollIntoView = scrollIntoView;
    });

    afterEach(() => {
      Element.prototype.scrollIntoView = originalScrollIntoView;
    });

    // Stands in for the patient page, which owns the selection.
    function ScrollHarness() {
      const [selectedConceptIds, setSelectedConceptIds] = React.useState(["c-neoplasm"]);
      const [documentId, setDocumentId] = React.useState("doc-1");
      return (
        <>
          <button type="button" onClick={() => setSelectedConceptIds(["c-side"])}>
            Pick side fact
          </button>
          <button type="button" onClick={() => setDocumentId("doc-2")}>
            Open doc-2
          </button>
          <PatientDocumentViewerCard
            embedded
            document={{ ...buildDocumentPayload(), id: documentId }}
            concepts={buildConceptPayload()}
            selectedConceptIds={selectedConceptIds}
            onSelectedConceptIdsChange={setSelectedConceptIds}
          />
        </>
      );
    }

    it("happens when a document opens or a selection arrives from outside, never on a click", () => {
      const { container, unmount } = renderComponent(<ScrollHarness />);
      const click = (element) =>
        act(() => {
          element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });
      const chip = (label) =>
        [...container.querySelectorAll(".MuiChip-root")].find((node) => node.textContent.startsWith(label));

      try {
        expect(scrollIntoView).toHaveBeenCalledTimes(1);

        click(container.querySelector('[role="button"][aria-label^="Mention left"]'));
        click(chip("Neoplasm"));
        click(chip("Neoplasm"));
        expect(selectedChipCount(container)).toBe(2);
        expect(scrollIntoView).toHaveBeenCalledTimes(1);

        clickButton(container, "Pick side fact");
        expect(scrollIntoView).toHaveBeenCalledTimes(2);

        // The same selection made by hand does not scroll; the fact picked again later does.
        click(chip("Side"));
        click(chip("Side"));
        click(chip("Neoplasm"));
        expect(scrollIntoView).toHaveBeenCalledTimes(2);
        clickButton(container, "Pick side fact");
        expect(scrollIntoView).toHaveBeenCalledTimes(3);

        clickButton(container, "Open doc-2");
        expect(scrollIntoView).toHaveBeenCalledTimes(4);
      } finally {
        unmount();
      }
    });
  });

  it("names the concept's confidence in the mention tooltip", () => {
    jest.useFakeTimers();
    const concepts = buildConceptPayload().map((concept) => ({ ...concept, confidence: 60 }));
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard document={buildDocumentPayload()} concepts={concepts} />
    );

    try {
      act(() => {
        mentionsIn(container)[0].dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      });
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      const tooltip = document.body.querySelector('[role="tooltip"]');
      // It covers the line above, so clicks go through it.
      expect(getComputedStyle(tooltip).pointerEvents).toBe("none");
      expect(tooltip.textContent).toContain("concept confidence 60%");
      expect(tooltip.textContent).not.toContain("mention confidence");
    } finally {
      unmount();
      jest.useRealTimers();
    }
  });

  describe("colors by family (#19)", () => {
    // "left breast" is a Body Part whose "left" is also a Side: two groups of Anatomy.
    function renderFamilies() {
      const document = {
        id: "doc-1",
        name: "Clinical Note",
        text: "Tumor in left breast.",
        mentions: [
          { id: "m-neoplasm", begin: 0, end: 5, confidence: 0.95 },
          { id: "m-side", begin: 9, end: 13, confidence: 0.87 },
          { id: "m-breast", begin: 9, end: 20, confidence: 0.6 },
        ],
      };
      const concepts = [
        { id: "c-neoplasm", name: "Tumor", dpheGroup: "Neoplasm", confidence: 95, mentionIds: ["m-neoplasm"] },
        { id: "c-side", name: "Left", dpheGroup: "Side", confidence: 87, mentionIds: ["m-side"] },
        { id: "c-breast", name: "Breast", dpheGroup: "Body Part", confidence: 60, mentionIds: ["m-breast"] },
      ];
      return renderComponent(<PatientDocumentViewerCard document={document} concepts={concepts} />);
    }
    const legendTexts = (container) =>
      [
        ...container.querySelectorAll('[aria-label="Concept group legend"] [role="listitem"]'),
      ].map((entry) => entry.textContent);
    const background = (element) => getComputedStyle(element).backgroundColor;

    it("has one legend entry per family, naming its groups in the note that are on", () => {
      const { container, unmount } = renderFamilies();
      try {
        expect(legendTexts(container)).toEqual(["Body Part, Side", "Neoplasm"]);

        clickButton(container, "Group Filter");
        const side = [...container.querySelectorAll('input[type="checkbox"]')].find(
          (input) => input.closest("label").textContent === "Side"
        );
        act(() => side.click());
        clickButton(container, "Concept List");
        expect(legendTexts(container)).toEqual(["Body Part", "Neoplasm"]);
      } finally {
        unmount();
      }
    });

    it("uses one color for a family in the text and in both concept groupings", () => {
      const { container, unmount } = renderFamilies();
      try {
        const [tumor, left, breast] = mentionsIn(container);
        expect(background(left)).toBe(background(breast));
        expect(background(left)).not.toBe(background(tumor));

        const chipColors = () =>
          Object.fromEntries(
            [...container.querySelectorAll(".MuiChip-root")].map((chip) => [
              chip.textContent,
              background(chip),
            ])
          );
        const byLabel = chipColors();
        expect(byLabel).toEqual({
          "Tumor (1)": background(tumor),
          "Left (1)": background(left),
          "Breast (1)": background(breast),
        });
        clickButton(container, "By type");
        expect(chipColors()).toEqual(byLabel);
      } finally {
        unmount();
      }
    });

    it("draws a line between touching mentions of two groups with one color", () => {
      const { container, unmount } = renderFamilies();
      try {
        const [tumor, left, breast] = mentionsIn(container);
        expect([left.textContent, breast.textContent]).toEqual(["left", " breast"]);
        expect(tumor.dataset.seam).toBeUndefined();
        expect(left.dataset.seam).toBeUndefined();
        expect(breast.dataset.seam).toBe("true");
      } finally {
        unmount();
      }
    });

    it("names the group in a mention's label while its tooltip is closed", () => {
      const { container, unmount } = renderFamilies();
      try {
        expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
        expect(mentionsIn(container).map((mention) => mention.getAttribute("aria-label"))).toEqual([
          "Mention Tumor. Concept Tumor, Neoplasm",
          "Mention left. Concept Left, Side. Concept Breast, Body Part",
          "Mention  breast. Concept Breast, Body Part",
        ]);
      } finally {
        unmount();
      }
    });
  });

  it("marks a negated concept before its name and for screen readers", () => {
    const concepts = buildConceptPayload();
    concepts[0].negated = true;
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard document={buildDocumentPayload()} concepts={concepts} />
    );

    try {
      // The mention of Side is negated, but the concept Side is not.
      const marked = [...container.querySelectorAll(".MuiChip-root")].filter((chip) =>
        chip.querySelector("[data-negated-concept]")
      );
      expect(marked.map((chip) => chip.textContent)).toEqual(["⊘Neoplasm (1)"]);
      expect(marked[0].getAttribute("aria-label")).toContain("Neoplasm. Negated. Neoplasm.");
    } finally {
      unmount();
    }
  });

  it("gives a concept the mentions it shares with another concept", () => {
    const concepts = buildConceptPayload();
    concepts.push({ ...concepts[0], id: "c-mass", name: "Mass", preferredText: "Mass", dpheGroup: "Mass" });
    const { container, unmount } = renderComponent(
      <PatientDocumentViewerCard document={buildDocumentPayload()} concepts={concepts} />
    );

    try {
      const mass = [...container.querySelectorAll(".MuiChip-root")].find((chip) =>
        chip.textContent.startsWith("Mass")
      );
      expect(mass.getAttribute("aria-label")).toContain("95%");
      expect(mass.getAttribute("aria-label")).not.toContain("Unknown");
    } finally {
      unmount();
    }
  });

  describe("concept tooltip", () => {
    const originalMatchMedia = window.matchMedia;

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
      window.matchMedia = originalMatchMedia;
    });

    function openChipTooltip(container) {
      const chip = container.querySelector(".MuiChip-root");
      chip.getBoundingClientRect = () => ({ left: 20, right: 90, top: 40, bottom: 64, width: 70, height: 24 });
      act(() => {
        chip.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      });
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      return document.body.querySelector('[role="tooltip"]');
    }

    it("lets clicks through on a narrow screen", () => {
      const { container, unmount } = renderComponent(
        <PatientDocumentViewerCard document={buildDocumentPayload()} concepts={buildConceptPayload()} />
      );
      try {
        expect(getComputedStyle(openChipTooltip(container)).pointerEvents).toBe("none");
      } finally {
        unmount();
      }
    });

    it("opens beside the concept column on a wide screen", async () => {
      window.matchMedia = (query) => ({
        matches: /min-width:\s*900px/.test(query),
        media: query,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      });
      Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1200 });
      Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 800 });
      const { container, unmount } = renderComponent(
        <PatientDocumentViewerCard document={buildDocumentPayload()} concepts={buildConceptPayload()} />
      );
      try {
        container.querySelector('[data-testid="patient-document-concept-column"]').getBoundingClientRect = () => ({
          left: 10, right: 310, top: 0, bottom: 600, width: 300, height: 600,
        });
        const tooltip = openChipTooltip(container);
        await act(async () => {});
        // The column's right edge (310) and the chip's top (40).
        expect(tooltip.style.transform).toContain("310px");
        // It covers the text there, so clicks go through it.
        expect(getComputedStyle(tooltip).pointerEvents).toBe("none");
      } finally {
        delete document.documentElement.clientWidth;
        delete document.documentElement.clientHeight;
        unmount();
      }
    });
  });
});

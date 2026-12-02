/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container */
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import PatientDocumentDrawer from "../PatientDocumentDrawer";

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
    mentions: [{ id: "m-neoplasm", begin: 0, end: 5, confidence: 0.95 }],
  };
}

function buildConceptPayload() {
  return [
    {
      id: "c-neoplasm",
      name: "Neoplasm",
      classUri: "Neoplasm",
      dpheGroup: "Neoplasm",
      mentionIds: ["m-neoplasm"],
    },
  ];
}

describe("PatientDocumentDrawer", () => {
  it("keeps the viewer settings over closing and document changes, and resets them per patient", () => {
    const concepts = [
      ...buildConceptPayload(),
      { id: "c-side", name: "Side", classUri: "Side", dpheGroup: "Side", mentionIds: ["m-side"] },
    ];
    const withSide = {
      ...buildDocumentPayload(),
      id: "doc-2",
      mentions: [...buildDocumentPayload().mentions, { id: "m-side", begin: 9, end: 13, confidence: 0.9 }],
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const show = ({ patientId = "patient-1", ...props } = {}) =>
      act(() => {
        root.render(
          <PatientDocumentDrawer key={patientId} open document={withSide} concepts={concepts} {...props} />
        );
      });
    const query = (selector) => document.body.querySelector(selector);
    const click = (element) =>
      act(() => {
        element.click();
      });
    const groupBox = (name) =>
      [...document.body.querySelectorAll('[role="tabpanel"] input[type="checkbox"]')].find((input) =>
        input.closest("label").textContent.includes(name)
      );

    try {
      show();
      click(query("#document-viewer-tab-2"));
      click(query('input[value="byMention"]'));
      click(query("#document-viewer-tab-1"));
      click(groupBox("Side"));
      expect(groupBox("Side").checked).toBe(false);

      // A document without the group, then closed, then the first document again.
      show({ document: buildDocumentPayload() });
      expect(query("#document-viewer-tab-1").getAttribute("aria-selected")).toBe("true");
      expect(groupBox("Side")).toBeUndefined();
      expect(groupBox("Neoplasm").checked).toBe(true);
      show({ open: false });
      show();
      expect(query("#document-viewer-tab-1").getAttribute("aria-selected")).toBe("true");
      expect(groupBox("Side").checked).toBe(false);
      expect(groupBox("Neoplasm").checked).toBe(true);
      click(query("#document-viewer-tab-2"));
      expect(query('input[value="byMention"]').checked).toBe(true);

      show({ patientId: "patient-2" });
      expect(query("#document-viewer-tab-0").getAttribute("aria-selected")).toBe("true");
      click(query("#document-viewer-tab-2"));
      expect(query('input[value="byConcept"]').checked).toBe(true);
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
    }
  });

  it("renders the document viewer in a modal drawer and closes from the header", () => {
    const onClose = jest.fn();
    const { unmount } = renderComponent(
      <PatientDocumentDrawer
        open
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
        onClose={onClose}
        confidenceThreshold={50}
      />
    );

    const drawer = document.body.querySelector('[data-testid="patient-document-drawer"]');
    expect(drawer).not.toBeNull();
    expect(drawer.getAttribute("role")).toBe("dialog");
    expect(drawer.getAttribute("aria-modal")).toBe("true");
    expect(drawer.getAttribute("aria-label")).toContain("Clinical Note");
    expect(document.body.textContent).toContain("Tumor");

    const closeButton = drawer.querySelector('button[aria-label="Close document"]');
    act(() => {
      closeButton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
  });

  it("closes on backdrop click", () => {
    const onClose = jest.fn();
    const { unmount } = renderComponent(
      <PatientDocumentDrawer
        open
        document={buildDocumentPayload()}
        concepts={buildConceptPayload()}
        onClose={onClose}
        confidenceThreshold={50}
      />
    );

    const backdrop = document.body.querySelector(
      '[data-testid="patient-document-drawer-backdrop"]'
    );
    expect(backdrop).not.toBeNull();

    act(() => {
      backdrop.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
  });

  it("handles Escape without bubbling to the parent patient drawer", () => {
    const onClose = jest.fn();
    const onAncestorKeyDown = jest.fn();
    const { unmount } = renderComponent(
      <div onKeyDown={onAncestorKeyDown}>
        <PatientDocumentDrawer
          open
          document={buildDocumentPayload()}
          concepts={buildConceptPayload()}
          onClose={onClose}
          confidenceThreshold={50}
        />
      </div>
    );

    const drawer = document.body.querySelector('[data-testid="patient-document-drawer"]');
    expect(drawer).not.toBeNull();

    act(() => {
      drawer.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          code: "Escape",
          bubbles: true,
          cancelable: true,
        })
      );
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onAncestorKeyDown).not.toHaveBeenCalled();
    unmount();
  });

  it("stacks above the Selected Patients drawer", () => {
    const { unmount } = renderComponent(
      <PatientDocumentDrawer open document={buildDocumentPayload()} concepts={[]} />
    );

    try {
      const paper = global.document.querySelector("[data-testid='patient-document-drawer']");
      const modalRoot = paper.closest(".MuiModal-root");
      const zIndex = Number(getComputedStyle(modalRoot).zIndex);

      // A temporary MUI Drawer defaults to zIndex.drawer (1200), which is below
      // the cohort view's Selected Patients drawer at zIndex.modal - 1 (1299),
      // so the viewer used to open behind it.
      expect(zIndex).toBeGreaterThan(1299);
      expect(zIndex).toBeGreaterThan(1200);
    } finally {
      unmount();
    }
  });

  it("opens inside the given container instead of over the page", () => {
    const container = global.document.createElement("div");
    global.document.body.appendChild(container);

    const { unmount } = renderComponent(
      <PatientDocumentDrawer
        open
        document={buildDocumentPayload()}
        concepts={[]}
        container={container}
      />
    );

    try {
      const paper = container.querySelector("[data-testid='patient-document-drawer']");
      // Portalled into the panel, not document.body.
      expect(paper).not.toBeNull();

      const modalRoot = paper.closest(".MuiModal-root");
      // inset:0 makes the root fill the panel so the paper's right:0 resolves
      // against it; overflow:hidden clips the slide-in transform, which would
      // otherwise widen the panel's scroll area and shift it sideways.
      expect(modalRoot.style.position).toBe("absolute");
      expect(modalRoot.style.inset).toBe("0");
      expect(modalRoot.style.overflow).toBe("hidden");
      expect(paper.style.position).toBe("absolute");

      const backdrop = container.querySelector(
        "[data-testid='patient-document-drawer-backdrop']"
      );
      expect(backdrop.style.position).toBe("absolute");
    } finally {
      unmount();
      container.remove();
    }
  });

  it("still opens as a page-level drawer with no container", () => {
    const { unmount } = renderComponent(
      <PatientDocumentDrawer open document={buildDocumentPayload()} concepts={[]} />
    );

    try {
      const paper = global.document.querySelector("[data-testid='patient-document-drawer']");
      const modalRoot = paper.closest(".MuiModal-root");
      expect(modalRoot.style.position).toBe("");
      expect(Number(getComputedStyle(modalRoot).zIndex)).toBeGreaterThan(1299);
    } finally {
      unmount();
    }
  });
});

/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-node-access, testing-library/no-container */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import AccessibilityStatement from "../AccessibilityStatement";
import { ACCESSIBILITY_CONFORMANCE, ACCESSIBILITY_ISSUES_URL } from "../../constants/accessibility";
import { WCAG_AUDIT_CRITERIA, WCAG_RESULT, countWcagResults } from "../../constants/wcagAudit";

const originalRealData = process.env.REACT_APP_REAL_DATA;
let container;
let root;

function renderStatement() {
  act(() => {
    root.render(
      <MemoryRouter>
        <AccessibilityStatement />
      </MemoryRouter>
    );
  });
}

beforeEach(() => {
  delete process.env.REACT_APP_REAL_DATA;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  if (originalRealData === undefined) {
    delete process.env.REACT_APP_REAL_DATA;
  } else {
    process.env.REACT_APP_REAL_DATA = originalRealData;
  }
});

describe("AccessibilityStatement", () => {
  it("gives the same conformance as the Accessibility menu", () => {
    renderStatement();
    expect(container.textContent).toContain(`Target: ${ACCESSIBILITY_CONFORMANCE.target}`);
    expect(container.textContent).toContain(`Status: ${ACCESSIBILITY_CONFORMANCE.status}`);
    expect(container.textContent).toContain(`Audit: ${ACCESSIBILITY_CONFORMANCE.review}`);
    expect(container.textContent).not.toContain("WCAG 2.1");
  });

  it("reports a result for all 55 Level A and AA criteria, the unmet ones first", () => {
    renderStatement();
    const { total, met, notMet, notApplicable } = countWcagResults();
    expect(total).toBe(55);
    expect(met + notMet + notApplicable).toBe(total);
    expect(new Set(WCAG_AUDIT_CRITERIA.map(({ id }) => id)).size).toBe(total);

    const tables = [...container.querySelectorAll("table")];
    const otherTable = tables.pop();
    expect(tables.flatMap((table) => [...table.querySelectorAll("tbody tr")])).toHaveLength(notMet);
    expect(container.textContent.includes("We know of no criterion that is not met")).toBe(notMet === 0);
    expect(otherTable.querySelectorAll("tbody tr")).toHaveLength(total - notMet);
    expect(otherTable.textContent).not.toContain(WCAG_RESULT.NOT_MET);
  });

  it("says what is wrong with every criterion that is not met", () => {
    const unexplained = WCAG_AUDIT_CRITERIA.filter(({ result, note }) => result === WCAG_RESULT.NOT_MET && !note);
    expect(unexplained).toEqual([]);
  });

  it("does not claim more than the audit found", () => {
    renderStatement();
    // Full conformance needs screen reader tests too, even with no known failure.
    expect(ACCESSIBILITY_CONFORMANCE.review).toContain("Not yet tested with a screen reader");
    expect(ACCESSIBILITY_CONFORMANCE.status).toBe("Partially conformant");
    expect(container.querySelector('a[href*="WCAG2AA-Conformance"]')).toBeNull();
  });

  it("links to every page, so each one can be found (WCAG 2.4.5)", () => {
    renderStatement();
    const links = [...container.querySelectorAll('nav[aria-labelledby="accessibility-pages-title"] a')];
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/", "/patient", "/filter-sets-config", "/debug"]);
  });

  it("gives a real way to report a problem", () => {
    renderStatement();
    expect(container.textContent).not.toContain("[EMAIL]");
    expect(container.querySelector(`a[href="${ACCESSIBILITY_ISSUES_URL}"]`)).not.toBeNull();
  });

  it("points to the institution, not the public issue tracker, in a real-data build", () => {
    process.env.REACT_APP_REAL_DATA = "true";
    renderStatement();
    expect(container.querySelector(`a[href="${ACCESSIBILITY_ISSUES_URL}"]`)).toBeNull();
    expect(container.textContent).toContain("Contact the team that runs DeepPhe-Viz at your institution.");
  });
});

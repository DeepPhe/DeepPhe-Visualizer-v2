/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-node-access */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import AccessibilityMenu from "../AccessibilityMenu";
import { ACCESSIBILITY_CONFORMANCE, ACCESSIBILITY_ISSUES_URL } from "../../constants/accessibility";

const originalRealData = process.env.REACT_APP_REAL_DATA;
let container;
let root;

function openMenu(props = {}) {
  act(() => {
    root.render(
      <MemoryRouter>
        <AccessibilityMenu {...props} />
      </MemoryRouter>
    );
  });
  click(container.querySelector("button"));
  return document.querySelector('[role="dialog"]');
}

function click(element) {
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function getSwitch(panel, name) {
  const label = [...panel.querySelectorAll("label")].find((node) => node.textContent === name);
  return label.querySelector('input[type="checkbox"]');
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

describe("AccessibilityMenu", () => {
  it("opens a named dialog from a button with a visible label", () => {
    const panel = openMenu();
    const button = container.querySelector("button");
    expect(button.textContent).toBe("Accessibility");
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-controls")).toBe(panel.id);
    const title = document.getElementById(panel.getAttribute("aria-labelledby"));
    expect(title.textContent).toBe("Accessibility");
  });

  it("shows each switch's state and calls its handler", () => {
    const onToggleHighContrast = jest.fn();
    const onToggleReducedMotion = jest.fn();
    const panel = openMenu({ highContrast: true, onToggleHighContrast, onToggleReducedMotion });

    const contrast = getSwitch(panel, "High contrast");
    const motion = getSwitch(panel, "Reduce motion");
    expect(contrast.checked).toBe(true);
    expect(motion.checked).toBe(false);

    click(contrast);
    expect(onToggleHighContrast).toHaveBeenCalledTimes(1);
    expect(onToggleReducedMotion).not.toHaveBeenCalled();
    click(motion);
    expect(onToggleReducedMotion).toHaveBeenCalledTimes(1);
  });

  it("steps text size, and keeps the button focusable but inert at the limit", () => {
    const onChangeFontScale = jest.fn();
    const panel = openMenu({
      fontScalePercentLabel: "150%",
      canDecreaseFontScale: true,
      canIncreaseFontScale: false,
      onChangeFontScale,
    });
    expect(panel.querySelector('[role="group"][aria-label="Text size"]').textContent).toBe("150%");

    const increase = panel.querySelector('[aria-label="Increase text size"]');
    expect(increase.disabled).toBe(false);
    expect(increase.getAttribute("aria-disabled")).toBe("true");
    click(increase);
    expect(onChangeFontScale).not.toHaveBeenCalled();

    click(panel.querySelector('[aria-label="Decrease text size"]'));
    expect(onChangeFontScale).toHaveBeenCalledWith(-1);
  });

  it("names each text size button in a tooltip, at the limit too", async () => {
    const panel = openMenu({ canDecreaseFontScale: true, canIncreaseFontScale: false, onChangeFontScale: jest.fn() });
    for (const label of ["Decrease text size", "Increase text size"]) {
      const button = panel.querySelector(`[aria-label="${label}"]`);
      // eslint-disable-next-line no-await-in-loop
      await act(async () => {
        button.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 150));
      });
      const tooltips = [...document.querySelectorAll('[role="tooltip"]')];
      expect(tooltips.map((tooltip) => tooltip.textContent)).toContain(label);
    }
  });

  it("leaves text size out where nothing would respond to it", () => {
    const panel = openMenu();
    expect(panel.querySelector('[aria-label="Text size"]')).toBeNull();
    expect(panel.textContent).not.toContain("Text size");
  });

  it("states the conformance status without a conformance logo", () => {
    const panel = openMenu();
    expect(panel.textContent).toContain(
      `${ACCESSIBILITY_CONFORMANCE.target}: ${ACCESSIBILITY_CONFORMANCE.status.toLowerCase()}`
    );
    expect(panel.textContent).toContain(ACCESSIBILITY_CONFORMANCE.review);
    expect(panel.querySelector("img")).toBeNull();
  });

  it("opens the statement and the problem report in a new tab", () => {
    const panel = openMenu();
    const links = [...panel.querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/accessibility",
      ACCESSIBILITY_ISSUES_URL,
    ]);
    links.forEach((link) => {
      expect(link.target).toBe("_blank");
      expect(link.textContent).toContain("(opens in a new tab)");
    });
  });

  it("has no link to the public issue tracker in a real-data build", () => {
    process.env.REACT_APP_REAL_DATA = "true";
    const panel = openMenu();
    expect(panel.querySelectorAll("a")).toHaveLength(1);
    expect(panel.textContent).not.toContain("Report a problem");
    expect(panel.innerHTML).not.toContain("github.com");
  });
});

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import ExampleCard from "../ExampleCard";

function renderCard(onClose = () => {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<ExampleCard id="example" onClose={onClose} />));
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("ExampleCard", () => {
  it("explains every part of a card in text, under its own heading", () => {
    const { container, unmount } = renderCard();
    const section = container.querySelector("section#example");
    expect(document.getElementById(section.getAttribute("aria-labelledby")).textContent).toBe(
      "How to read a card, with a filter on"
    );
    expect([...section.querySelectorAll("dt")].map((term) => term.textContent)).toEqual([
      "Left",
      "Bar",
      "45",
      "of 118",
      "Total 75 of 214",
      "(Cancer), (Tumor)",
      "C",
    ]);
    expect(section.querySelectorAll("dd")).toHaveLength(7);
    unmount();
  });

  it("explains the numbers its sample card draws", () => {
    const { container, unmount } = renderCard();
    const sample = container.querySelector("[inert]");
    expect(sample.getAttribute("aria-hidden")).toBe("true");
    expect(sample.textContent).toMatch(/45\s*of\s*118/);
    expect(sample.textContent).toContain("Total 75 of 214");
    unmount();
  });

  it("closes from its button", () => {
    const onClose = jest.fn();
    const { container, unmount } = renderCard(onClose);
    act(() => container.querySelector('button[aria-label="Close how to read a card"]').click());
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
  });
});

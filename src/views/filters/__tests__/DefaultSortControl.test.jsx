/* eslint-disable testing-library/no-unnecessary-act */
/* eslint-disable testing-library/no-node-access */
import React, { useState } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import DefaultSortControl from "../DefaultSortControl";

describe("DefaultSortControl", () => {
  let container;
  let root;
  let modes;

  function Harness({ initialMode }) {
    const [sortMode, setSortMode] = useState(initialMode);
    return (
      <DefaultSortControl
        sortMode={sortMode}
        onChangeSortMode={(nextMode) => {
          modes.push(nextMode);
          setSortMode(nextMode);
        }}
      />
    );
  }

  const open = (initialMode = "alpha-asc") => act(() => root.render(<Harness initialMode={initialMode} />));
  const button = (name) => container.querySelector(`button[aria-label^="${name}"]`);
  const click = (name) => act(() => button(name).click());
  const status = () => container.querySelector('[role="status"]').textContent;

  beforeEach(() => {
    modes = [];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("is a named group that shows which sort is on", () => {
    open();
    expect(container.querySelector('[role="group"]').getAttribute("aria-label")).toBe("Sort all filters");
    expect(button("Sort alphabetically").getAttribute("aria-pressed")).toBe("true");
    expect(button("Sort by count").getAttribute("aria-pressed")).toBe("false");
    expect(button("Sort direction").getAttribute("aria-label")).toBe("Sort direction: ascending");
    expect(status()).toBe("");
  });

  it("starts the count sort with the highest first, and the alphabetical one at A", () => {
    open("alpha-desc");
    click("Sort by count");
    expect(modes).toEqual(["value-desc"]);
    expect(status()).toBe("All filters sorted by count, highest first.");
    click("Sort direction");
    click("Sort alphabetically");
    expect(modes).toEqual(["value-desc", "value-asc", "alpha-asc"]);
  });

  it("reverses the direction without changing what it sorts by", () => {
    open();
    click("Sort direction");
    click("Sort direction");
    expect(modes).toEqual(["alpha-desc", "alpha-asc"]);
  });

  it("does nothing when the sort already on is chosen again", () => {
    open("alpha-desc");
    click("Sort alphabetically");
    expect(modes).toEqual([]);
    expect(status()).toBe("");
  });
});

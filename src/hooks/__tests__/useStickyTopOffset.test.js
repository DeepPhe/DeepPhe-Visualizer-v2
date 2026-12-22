/* eslint-disable testing-library/no-unnecessary-act */
import React, { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import useStickyTopOffset, { STICKY_TOP_VAR } from "../useStickyTopOffset";

function Toolbar({ position }) {
  const ref = useRef(null);
  useStickyTopOffset(ref);
  return <div ref={ref} style={{ position, top: "12px" }} />;
}

describe("useStickyTopOffset", () => {
  const readVar = () => document.documentElement.style.getPropertyValue(STICKY_TOP_VAR);
  let spy;
  beforeEach(() => {
    spy = jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ height: 88 });
  });
  afterEach(() => spy.mockRestore());

  it.each([
    ["sticky", "100px"],
    // On a small window the toolbar scrolls away, so it covers nothing.
    ["static", "0px"],
  ])("publishes how far a %s toolbar reaches, and clears it", (position, expected) => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(<Toolbar position={position} />));
    expect(readVar()).toBe(expected);
    act(() => root.unmount());
    expect(readVar()).toBe("");
    container.remove();
  });
});

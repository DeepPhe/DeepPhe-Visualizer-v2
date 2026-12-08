/* eslint-disable testing-library/no-unnecessary-act */
import React, { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import useBottomDockOffset, { BOTTOM_DOCK_VAR } from "../useBottomDockOffset";

function Dock({ enabled }) {
  const ref = useRef(null);
  useBottomDockOffset(ref, enabled);
  return <div ref={ref} />;
}

describe("useBottomDockOffset", () => {
  const readVar = () => document.documentElement.style.getPropertyValue(BOTTOM_DOCK_VAR);

  it("publishes the docked panel's reach from the bottom, and clears it", () => {
    const spy = jest
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({ top: window.innerHeight - 72 });
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => root.render(<Dock enabled />));
    expect(readVar()).toBe("72px");

    act(() => root.render(<Dock enabled={false} />));
    expect(readVar()).toBe("");

    act(() => root.render(<Dock enabled />));
    act(() => root.unmount());
    expect(readVar()).toBe("");

    container.remove();
    spy.mockRestore();
  });
});

/* eslint-disable testing-library/no-unnecessary-act, testing-library/no-container, testing-library/no-node-access */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import useTimelineKeyFit from "../useTimelineKeyFit";

// Natural width of each form of the key; the title is 200 wide and the controls 300.
const KEY_WIDTHS = { full: 900, short: 800, compact: 600 };

function Header({ signature = "a" }) {
  const { headerRef, keyRef, size, isBelow } = useTimelineKeyFit(signature);
  const key = <div ref={keyRef} data-size={size} data-below={String(isBelow)} />;
  return (
    <>
      <div ref={headerRef} data-header>
        <h2 className="MuiCardHeader-title">Title</h2>
        {isBelow ? null : key}
        <div className="MuiCardHeader-action" />
      </div>
      {isBelow ? key : null}
    </>
  );
}

describe("useTimelineKeyFit", () => {
  let headerWidth;
  let resize;
  let container;
  let root;
  const originalResizeObserver = global.ResizeObserver;

  beforeEach(() => {
    jest.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function width() {
      return this.hasAttribute("data-header") ? headerWidth : 0;
    });
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function rect() {
      if (this.dataset.size) return { width: KEY_WIDTHS[this.dataset.size] };
      return { width: this.className === "MuiCardHeader-title" ? 200 : 300 };
    });
    global.ResizeObserver = class {
      constructor(callback) {
        resize = callback;
      }

      observe() {}

      disconnect() {}
    };
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.restoreAllMocks();
    global.ResizeObserver = originalResizeObserver;
  });

  const shown = () => {
    const { size, below } = container.querySelector("[data-size]").dataset;
    return `${size}${below === "true" ? " below" : ""}`;
  };

  it("shortens the key before moving it off the title's line, and gives its words back", () => {
    headerWidth = 1500;
    act(() => root.render(<Header />));
    expect(shown()).toBe("full");

    const at = (width) => {
      headerWidth = width;
      act(() => resize());
      return shown();
    };
    expect(at(1400)).toBe("short");
    expect(at(1200)).toBe("compact");
    // On its own line it has the header's whole width.
    expect(at(1000)).toBe("full below");
    expect(at(850)).toBe("short below");
    expect(at(700)).toBe("compact below");
    expect(at(400)).toBe("compact below");
    expect(at(1500)).toBe("full");
  });

  it("measures again when the key's text changes", () => {
    headerWidth = 1400;
    act(() => root.render(<Header />));
    expect(shown()).toBe("short");
    KEY_WIDTHS.full = 850;
    act(() => root.render(<Header signature="b" />));
    expect(shown()).toBe("full");
    KEY_WIDTHS.full = 900;
  });
});

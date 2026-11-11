import React, { act, memo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createTheme, ThemeProvider as MaterialThemeProvider, useTheme } from "@mui/material/styles";
import StableThemeProvider from "../StableThemeProvider";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function mount(element) {
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(element));
  return () => act(() => root.unmount());
}

function renderCountingThemeConsumer(Provider) {
  const theme = createTheme();
  let consumerRenders = 0;
  let setTick;

  const Consumer = memo(function Consumer() {
    useTheme();
    consumerRenders += 1;
    return <span>consumer</span>;
  });

  function Page() {
    const [, tick] = useState(0);
    setTick = tick;
    return (
      <Provider theme={theme}>
        <Consumer />
      </Provider>
    );
  }

  const unmount = mount(<Page />);
  const rendersAfterMount = consumerRenders;
  act(() => setTick(1));
  act(() => setTick(2));
  const rendersAfterRerenders = consumerRenders;
  unmount();
  return { rendersAfterMount, rendersAfterRerenders };
}

describe("StableThemeProvider", () => {
  it("does not re-render memoized theme consumers when the page re-renders", () => {
    const { rendersAfterMount, rendersAfterRerenders } = renderCountingThemeConsumer(StableThemeProvider);
    expect(rendersAfterRerenders).toBe(rendersAfterMount);
  });

  it("is needed: the material provider hands out a new theme on every render", () => {
    const { rendersAfterMount, rendersAfterRerenders } = renderCountingThemeConsumer(MaterialThemeProvider);
    expect(rendersAfterRerenders).toBeGreaterThan(rendersAfterMount);
  });

  it("still supplies the theme to consumers", () => {
    const theme = createTheme({ palette: { primary: { main: "#123456" } } });
    let seen;
    function Probe() {
      seen = useTheme().palette.primary.main;
      return null;
    }
    const unmount = mount(
      <StableThemeProvider theme={theme}>
        <Probe />
      </StableThemeProvider>
    );
    unmount();
    expect(seen).toBe("#123456");
  });
});

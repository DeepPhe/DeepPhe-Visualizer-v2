import { ThemeProvider } from "@mui/system";

// The filter page's theme provider.
//
// `ThemeProvider` from "@mui/material/styles" copies the theme it is given on every render
// (`{ ...theme, vars: null }`), so every re-render of the page handed a new theme object to every
// component that reads it. All MUI components (Box, Tooltip, ...) and our own `useTheme()` callers
// then re-rendered each time, which made the `memo` on the filter cards pointless.
//
// The system provider does the same job without the copy, so the theme keeps its identity while the
// page's theme inputs are unchanged. `vars` is simply left unset, which MUI treats the same as null.
export default ThemeProvider;

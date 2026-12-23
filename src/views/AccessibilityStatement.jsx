import React, { useMemo } from "react";
import {
  Box,
  Card,
  CardContent,
  Container,
  CssBaseline,
  FormControl,
  InputLabel,
  Link as MuiLink,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { Link as RouterLink } from "react-router-dom";
import AccessibilityBadge from "../components/AccessibilityBadge";
import ReducedMotionStyles from "../components/ReducedMotionStyles";
import WcagAuditTable from "../components/WcagAuditTable";
import { isRealDataDeployment } from "../config";
import { ACCESSIBILITY_CONFORMANCE, ACCESSIBILITY_ISSUES_URL } from "../constants/accessibility";
import { WCAG_AUDIT_CRITERIA, WCAG_AUDIT_DATE, WCAG_RESULT } from "../constants/wcagAudit";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { useFilterPagePreferences } from "../hooks/useFilterPagePreferences";
import { THEME_OPTIONS, getThemeByKey } from "../themes";
import { applyHighContrast } from "./filters/filterAppearance";

// Every page of the app. The Patient View has no other link, on purpose: from the Cohort Explorer,
// patients open in its own drawer. This list is what makes each page findable (WCAG 2.4.5).
const APP_PAGES = [
  { to: "/", name: "Cohort Explorer", description: "Filter the patients and open the selected ones." },
  { to: "/patient", name: "Patient View", description: "One patient on a page of their own, by patient ID." },
  { to: "/filter-sets-config", name: "Filter settings", description: "Which filter cards are shown, and where." },
  { to: "/debug", name: "Debug", description: "Data checks for developers." },
];

const UNMET_CRITERIA = WCAG_AUDIT_CRITERIA.filter(({ result }) => result === WCAG_RESULT.NOT_MET);
const OTHER_CRITERIA = WCAG_AUDIT_CRITERIA.filter(({ result }) => result !== WCAG_RESULT.NOT_MET);

function ExternalToolCard({ title, href, description }) {
  return (
    <Card
      variant="outlined"
      sx={{
        bgcolor: "background.paper",
        borderColor: "divider",
      }}
    >
      <CardContent sx={{ pb: "16px !important" }}>
        <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700 }}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 1 }}>
          {description}
        </Typography>
        <MuiLink
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          underline="always"
          sx={{ wordBreak: "break-all" }}
        >
          {href}
        </MuiLink>
      </CardContent>
    </Card>
  );
}

export default function AccessibilityStatement() {
  useDocumentTitle("Accessibility Statement");
  const { themeKey, highContrast, reducedMotion, changeTheme } = useFilterPagePreferences();
  const activeTheme = useMemo(() => {
    const theme = getThemeByKey(themeKey);
    return highContrast ? applyHighContrast(theme) : theme;
  }, [highContrast, themeKey]);
  const custom = activeTheme.custom || {};

  const currentUrl = typeof window !== "undefined" ? window.location.href : "";
  const encodedCurrentUrl = encodeURIComponent(currentUrl);
  const waveLink = `https://wave.webaim.org/report#/${encodedCurrentUrl}`;

  const auditTools = [
    {
      title: "WAVE Web Accessibility Evaluator",
      href: waveLink,
      description: "Runs WAVE against the current page URL with a visual accessibility overlay.",
    },
    {
      title: "Google Lighthouse",
      href: "https://developer.chrome.com/docs/lighthouse/overview/",
      description: "Use Chrome DevTools > Lighthouse for built-in accessibility auditing.",
    },
    {
      title: "axe DevTools",
      href: "https://www.deque.com/axe/devtools/",
      description: "Browser extension for detailed WCAG testing and issue guidance.",
    },
    {
      title: "ANDI (Section 508)",
      href: "https://www.ssa.gov/accessibility/andi/help/install.html",
      description: "Bookmarklet-based accessibility testing tool for interactive review.",
    },
    {
      title: "Colour Contrast Analyser",
      href: "https://www.tpgi.com/color-contrast-checker/",
      description: "Check color pair contrast ratios against WCAG conformance thresholds.",
    },
    {
      title: "NVDA Screen Reader",
      href: "https://www.nvaccess.org/download/",
      description: "Free Windows screen reader for real-world keyboard and screen reader testing.",
    },
  ];

  return (
    <ThemeProvider theme={activeTheme}>
      <CssBaseline />
      <ReducedMotionStyles forced={reducedMotion} />
      <Box
        sx={{
          minHeight: "100vh",
          bgcolor: "background.default",
          background: custom.pageBgExtra
            ? `${custom.pageBgExtra}, ${activeTheme.palette.background.default}`
            : undefined,
          p: { xs: 2, md: 4 },
        }}
      >
        <Box component="main" aria-labelledby="accessibility-title">
          <Container maxWidth="lg">
            <Stack spacing={2.5}>
              <Box
                component="header"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1.5,
                  flexWrap: "wrap",
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <MuiLink component={RouterLink} to="/filters" underline="hover">
                    Back to Explorer
                  </MuiLink>
                  <AccessibilityBadge />
                </Stack>
                <FormControl
                  size="small"
                  sx={{
                    minWidth: 130,
                    height: 32,
                    bgcolor: "background.paper",
                  }}
                >
                  <InputLabel id="accessibility-theme-select-label">Theme</InputLabel>
                  <Select
                    labelId="accessibility-theme-select-label"
                    id="accessibility-theme-select"
                    value={themeKey}
                    onChange={(event) => changeTheme(event.target.value)}
                    label="Theme"
                    sx={{
                      height: 32,
                      "& .MuiSelect-select": { py: 0.5 },
                    }}
                  >
                    {THEME_OPTIONS.map((option) => (
                      <MenuItem key={option.key} value={option.key} sx={{ fontSize: "0.8rem" }}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>

              <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderColor: "divider" }}>
                <Typography id="accessibility-title" component="h1" variant="h4" sx={{ fontWeight: 700 }}>
                  Accessibility Statement
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mt: 1.25 }}>
                  DeepPhe-Viz is committed to ensuring digital accessibility for all users, including those who use
                  assistive technologies. We aim to conform to {ACCESSIBILITY_CONFORMANCE.target}.
                </Typography>
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderColor: "divider" }}>
                <Typography component="h2" variant="h5" sx={{ fontWeight: 700 }}>
                  Conformance Status
                </Typography>
                <Typography variant="body1" sx={{ mt: 1.25 }}>
                  <strong>Target:</strong> {ACCESSIBILITY_CONFORMANCE.target}
                </Typography>
                <Typography variant="body1" sx={{ mt: 0.5 }}>
                  <strong>Status:</strong> {ACCESSIBILITY_CONFORMANCE.status}
                </Typography>
                <Typography variant="body1" sx={{ mt: 0.5 }}>
                  <strong>Audit:</strong> {ACCESSIBILITY_CONFORMANCE.review}
                </Typography>
                <Typography variant="body1" sx={{ mt: 0.5 }}>
                  <strong>Automated testing:</strong> axe-core accessibility checks are integrated into the development
                  workflow.
                </Typography>
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderColor: "divider" }}>
                <Typography component="h2" variant="h5" sx={{ fontWeight: 700 }}>
                  WCAG 2.2 Audit Report
                </Typography>
                <Typography variant="body1" sx={{ mt: 1.25 }}>
                  On {WCAG_AUDIT_DATE} we checked every Level A and AA criterion on the Cohort Explorer, the Patient
                  View, this page and the filter settings page, with their dialogs and panels, in all three themes, with
                  high contrast on and off. The checks were automated scans, keyboard use, 200% and 400% zoom, text
                  spacing, target sizes and contrast measurements in Chromium, with 500 synthetic patients. This is a
                  self-assessment. It did not include a screen reader or other browsers.
                </Typography>
                <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700, mt: 2 }}>
                  Criteria not met ({UNMET_CRITERIA.length})
                </Typography>
                {UNMET_CRITERIA.length > 0 ? (
                  <WcagAuditTable caption="WCAG 2.2 criteria that are not met" criteria={UNMET_CRITERIA} />
                ) : (
                  <Typography variant="body1" sx={{ mt: 0.5 }}>
                    We know of no criterion that is not met. We still say partially conformant, because nobody has
                    tested the app with a screen reader yet.
                  </Typography>
                )}
                <Box component="details" sx={{ mt: 2 }}>
                  <Box component="summary" sx={{ cursor: "pointer", fontWeight: 700, py: 0.5 }}>
                    Criteria that are met or do not apply ({OTHER_CRITERIA.length})
                  </Box>
                  <WcagAuditTable caption="WCAG 2.2 criteria that are met or do not apply" criteria={OTHER_CRITERIA} />
                </Box>
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderColor: "divider" }}>
                <Typography component="h2" variant="h5" sx={{ fontWeight: 700 }}>
                  Measures Taken
                </Typography>
                <Box component="ul" sx={{ pl: 2.5, mt: 1.25, mb: 0 }}>
                  <li>
                    <Typography variant="body1">
                      Integrated axe-core automated accessibility auditing in development
                    </Typography>
                  </li>
                  <li>
                    <Typography variant="body1">Semantic HTML and page landmarks across key views</Typography>
                  </li>
                  <li>
                    <Typography variant="body1">Keyboard-navigable interactive chart controls</Typography>
                  </li>
                  <li>
                    <Typography variant="body1">
                      ARIA labeling and descriptive semantics on custom SVG-based visuals
                    </Typography>
                  </li>
                  <li>
                    <Typography variant="body1">
                      High contrast, reduced motion and filter-card text size settings, in the Accessibility menu
                    </Typography>
                  </li>
                </Box>
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderColor: "divider" }}>
                <Typography component="h2" variant="h5" sx={{ fontWeight: 700 }}>
                  Known Limitations
                </Typography>
                <Box component="ul" sx={{ pl: 2.5, mt: 1.25, mb: 0 }}>
                  <li>
                    <Typography variant="body1">
                      The app has not been tested with a screen reader yet. Automated tools find only some accessibility
                      problems.
                    </Typography>
                  </li>
                  <li>
                    <Typography variant="body1">
                      Complex SVG chart interactions may have limited support in some assistive technology combinations.
                    </Typography>
                  </li>
                  <li>
                    <Typography variant="body1">Data-dense views can create cognitive load for some users.</Typography>
                  </li>
                </Box>
              </Paper>

              <Paper
                variant="outlined"
                sx={{
                  p: { xs: 2, md: 3 },
                  borderColor: "primary.main",
                  boxShadow: "0 0 0 1px rgba(77,208,225,0.25) inset",
                }}
              >
                <Typography component="h2" variant="h5" sx={{ fontWeight: 700 }}>
                  Audit Your Experience
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>
                  Use these live tools to validate any DeepPhe-Viz screen in your own environment.
                </Typography>
                <Box
                  sx={{
                    mt: 2,
                    display: "grid",
                    gap: 1.5,
                    gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
                  }}
                >
                  {auditTools.map((tool) => (
                    <ExternalToolCard
                      key={tool.title}
                      title={tool.title}
                      href={tool.href}
                      description={tool.description}
                    />
                  ))}
                </Box>
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderColor: "divider" }}>
                <Typography component="h2" variant="h5" sx={{ fontWeight: 700 }}>
                  Feedback and Contact
                </Typography>
                <Typography variant="body1" sx={{ mt: 1.25 }}>
                  We welcome your feedback on the accessibility of DeepPhe-Viz. If something is hard to use, tell us the
                  page, the control, your browser and any assistive technology you use.
                </Typography>
                <Typography variant="body1" sx={{ mt: 1 }}>
                  {isRealDataDeployment() ? (
                    "Contact the team that runs DeepPhe-Viz at your institution."
                  ) : (
                    <>
                      <MuiLink href={ACCESSIBILITY_ISSUES_URL} target="_blank" rel="noopener noreferrer">
                        Report a problem on GitHub (opens in a new tab)
                      </MuiLink>
                      . Reports are public, so don&apos;t include patient information.
                    </>
                  )}
                </Typography>
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderColor: "divider" }}>
                <Typography component="h2" variant="h5" sx={{ fontWeight: 700 }}>
                  Standards Reference
                </Typography>
                <Box component="ul" sx={{ pl: 2.5, mt: 1.25, mb: 0 }}>
                  <li>
                    <MuiLink href="https://www.w3.org/TR/WCAG22/" target="_blank" rel="noopener noreferrer">
                      WCAG 2.2 Specification
                    </MuiLink>
                  </li>
                  <li>
                    <MuiLink
                      href="https://www.w3.org/WAI/WCAG22/Understanding/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Understanding WCAG 2.2
                    </MuiLink>
                  </li>
                  <li>
                    <MuiLink
                      href="https://www.w3.org/WAI/planning/statements/generator/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      W3C Accessibility Statement Generator
                    </MuiLink>
                  </li>
                </Box>
              </Paper>

              <Paper
                component="nav"
                aria-labelledby="accessibility-pages-title"
                variant="outlined"
                sx={{ p: { xs: 2, md: 3 }, borderColor: "divider" }}
              >
                <Typography id="accessibility-pages-title" component="h2" variant="h5" sx={{ fontWeight: 700 }}>
                  All Pages
                </Typography>
                <Box component="ul" sx={{ pl: 2.5, mt: 1.25, mb: 0 }}>
                  {APP_PAGES.map((page) => (
                    <li key={page.to}>
                      <Typography variant="body1">
                        <MuiLink component={RouterLink} to={page.to}>
                          {page.name}
                        </MuiLink>
                        {`: ${page.description}`}
                      </Typography>
                    </li>
                  ))}
                </Box>
              </Paper>

              <Box component="nav" aria-label="Accessibility page navigation">
                <MuiLink component={RouterLink} to="/filters" underline="hover">
                  Back to Explorer
                </MuiLink>
              </Box>
            </Stack>
          </Container>
        </Box>
      </Box>
    </ThemeProvider>
  );
}

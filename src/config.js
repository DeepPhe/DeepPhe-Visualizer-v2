export const DEEPPHE_API_LOCATION =
  process.env.REACT_APP_DEEPPHE_API_LOCATION || "http://localhost:3333";

// True in builds that serve real patient data (set REACT_APP_REAL_DATA=true at build time).
// Such builds drop everything that could send what's on screen outside the deployment,
// such as the feedback form and the link to the public bug tracker.
export function isRealDataDeployment(env = process.env) {
  return env.REACT_APP_REAL_DATA === "true";
}

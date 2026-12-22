import { useEffect } from "react";

const APP_NAME = "DeepPhe Visualizer";

/** Names the browser tab after the page, so tabs, history and screen readers can tell pages apart. */
export default function useDocumentTitle(pageTitle) {
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} - ${APP_NAME}` : APP_NAME;
  }, [pageTitle]);
}

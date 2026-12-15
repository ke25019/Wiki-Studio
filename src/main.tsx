import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import { applyThemeToDocument, useSettings } from "./store/settings";
import { useEditor } from "./store/editor";

applyThemeToDocument(useSettings.getState());

if (import.meta.env.DEV) {
  (window as unknown as { __wikiStudio?: unknown }).__wikiStudio = {
    editor: useEditor,
  };
}

ReactDOM.createRoot(document.getElementById("root")!).render(<App />);

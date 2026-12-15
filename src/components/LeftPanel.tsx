import { useState } from "react";
import {
  Boxes,
  Cloud,
  Files,
  Image as ImageIcon,
  LayoutTemplate,
} from "lucide-react";
import PagesPanel from "./PagesPanel";
import LibraryPanel from "./LibraryPanel";
import CloudPanel from "./CloudPanel";

type LeftTab = "pages" | "templates" | "components" | "materials" | "cloud";

export default function LeftPanel() {
  const [tab, setTab] = useState<LeftTab>("pages");

  return (
    <aside className="left-panel">
      <div className="side-tabs">
        <button
          className={`side-tab ${tab === "pages" ? "active" : ""}`}
          onClick={() => setTab("pages")}
          title="页面"
        >
          <Files size={17} />
          <span>页面</span>
        </button>
        <button
          className={`side-tab ${tab === "templates" ? "active" : ""}`}
          onClick={() => setTab("templates")}
          title="模板"
        >
          <LayoutTemplate size={17} />
          <span>模板</span>
        </button>
        <button
          className={`side-tab ${tab === "components" ? "active" : ""}`}
          onClick={() => setTab("components")}
          title="组件"
        >
          <Boxes size={17} />
          <span>组件</span>
        </button>
        <button
          className={`side-tab ${tab === "materials" ? "active" : ""}`}
          onClick={() => setTab("materials")}
          title="素材"
        >
          <ImageIcon size={17} />
          <span>素材</span>
        </button>
        <button
          className={`side-tab ${tab === "cloud" ? "active" : ""}`}
          onClick={() => setTab("cloud")}
          title="云空间（WebDAV）"
        >
          <Cloud size={17} />
          <span>云空间</span>
        </button>
      </div>
      <div className="left-body">
        {tab === "pages" ? (
          <PagesPanel />
        ) : tab === "cloud" ? (
          <CloudPanel />
        ) : (
          <LibraryPanel tab={tab} />
        )}
      </div>
    </aside>
  );
}

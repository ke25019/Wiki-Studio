import { useMemo, useRef, useState } from "react";
import {
  Boxes,
  Download,
  ImagePlus,
  LayoutTemplate,
  Pencil,
  PlusSquare,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useEditor, useActivePage } from "../store/editor";
import { useLibrary, makeComponent } from "../store/library";
import {
  builtinTemplates,
  createImageElement,
  cloneElement,
  uid,
} from "../lib/defaults";
import { pickTextFile, writeTextToFile } from "../lib/files";
import { fileToAsset, readFilesAsAssets } from "../lib/imageFiles";
import { toast } from "../store/toast";
import {
  Asset,
  ComponentItem,
  Element,
  MaterialItem,
  TemplateItem,
} from "../types";
import Modal from "./Modal";

type Tab = "templates" | "components" | "materials";

export default function LibraryPanel({ tab }: { tab: Tab }) {
  if (tab === "templates") return <TemplatesTab />;
  if (tab === "components") return <ComponentsTab />;
  return <MaterialsTab />;
}

async function exportJson(
  fileName: string,
  obj: unknown,
  ext: string,
  label: string,
) {
  try {
    const path = await writeTextToFile(fileName, JSON.stringify(obj, null, 2), [
      { name: label, extensions: [ext] },
    ]);
    if (path) toast(`已导出：${path}`, "success");
  } catch (err) {
    toast(`导出失败：${(err as Error).message}`, "error");
  }
}

function validatePages(pages: unknown): pages is TemplateItem["pages"] {
  return (
    Array.isArray(pages) &&
    pages.every(
      (p) =>
        p &&
        typeof p === "object" &&
        typeof (p as { id?: unknown }).id === "string" &&
        Array.isArray((p as { elements?: unknown }).elements),
    )
  );
}

/* ------------------------------- 模板 ------------------------------- */

function TemplatesTab() {
  const builtins = useMemo(() => builtinTemplates(), []);
  const userTemplates = useLibrary((s) => s.templates);
  const addTemplate = useLibrary((s) => s.addTemplate);
  const removeTemplate = useLibrary((s) => s.removeTemplate);
  const project = useEditor((s) => s.project);
  const dirty = useEditor((s) => s.dirty);
  const appendTemplate = useEditor((s) => s.appendTemplate);
  const projectFromTemplate = useEditor((s) => s.projectFromTemplate);
  const [keyword, setKeyword] = useState("");

  const all = [...userTemplates, ...builtins].filter((t) =>
    (t.name + t.description + t.category)
      .toLowerCase()
      .includes(keyword.trim().toLowerCase()),
  );

  const importTemplate = async () => {
    const picked = await pickTextFile([
      { name: "Wiki 模板", extensions: ["wikitpl"] },
    ]);
    if (!picked) return;
    try {
      const data = JSON.parse(picked.content) as Partial<TemplateItem>;
      if (data.format !== "wikitpl" || !validatePages(data.pages)) {
        throw new Error("文件格式不正确，不是有效的 .wikitpl 模板");
      }
      const pages = data.pages;
      const assets = (data.assets ?? {}) as Record<string, Asset>;
      const missing: string[] = [];
      pages.forEach((p) => {
        if (p.background.type === "image" && !assets[p.background.assetId]) {
          missing.push(p.background.assetId);
        }
        p.elements.forEach((el) => {
          if (el.type === "image" && !assets[el.assetId]) {
            missing.push(el.assetId);
          }
        });
      });
      if (missing.length) {
        throw new Error(`模板缺少素材文件：${missing.slice(0, 3).join("、")}`);
      }
      const item: TemplateItem = {
        format: "wikitpl",
        formatVersion: 1,
        id: uid("tpl"),
        name: data.name || picked.name.replace(/\.wikitpl$/i, ""),
        description: data.description || "",
        category: data.category || "导入",
        pages,
        assets,
        createdAt: new Date().toISOString(),
      };
      addTemplate(item);
      toast(`模板「${item.name}」已导入`, "success");
    } catch (err) {
      toast(`模板导入失败：${(err as Error).message}`, "error");
    }
  };

  const exportCurrent = async () => {
    const name = window.prompt("模板名称", project.name);
    if (!name) return;
    const usedAssets: Record<string, Asset> = {};
    project.pages.forEach((p) => {
      if (p.background.type === "image" && project.assets[p.background.assetId]) {
        usedAssets[p.background.assetId] = project.assets[p.background.assetId];
      }
      p.elements.forEach((el) => {
        if (el.type === "image" && project.assets[el.assetId]) {
          usedAssets[el.assetId] = project.assets[el.assetId];
        }
      });
    });
    const item: TemplateItem = {
      format: "wikitpl",
      formatVersion: 1,
      id: uid("tpl"),
      name,
      description: "由当前工程保存的模板",
      category: "自定义",
      pages: JSON.parse(JSON.stringify(project.pages)),
      assets: usedAssets,
      createdAt: new Date().toISOString(),
    };
    addTemplate(item);
    await exportJson(`${name}.wikitpl`, item, "wikitpl", "Wiki 模板");
  };

  return (
    <div className="library-panel">
      <div className="search-row">
        <div className="search-box">
          <Search size={14} />
          <input
            placeholder="搜索模板"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
      </div>
      <div className="library-actions">
        <button className="btn small" onClick={importTemplate}>
          <Upload size={14} /> 导入 .wikitpl
        </button>
        <button className="btn small" onClick={exportCurrent}>
          <Download size={14} /> 当前工程存为模板
        </button>
      </div>
      <div className="card-list">
        {all.map((tpl) => {
          const isUser = userTemplates.some((t) => t.id === tpl.id);
          return (
            <div key={tpl.id} className="lib-card">
              <div className="lib-card-head">
                <LayoutTemplate size={15} />
                <span className="lib-card-name">{tpl.name}</span>
                <span className="badge">{tpl.category}</span>
              </div>
              <p className="lib-card-desc">{tpl.description}</p>
              <div className="lib-card-meta">
                {tpl.pages.length} 页 · {tpl.pages[0]?.width}×
                {tpl.pages[0]?.height}
              </div>
              <div className="lib-card-actions">
                <button
                  className="btn small primary"
                  onClick={() => {
                    if (
                      dirty &&
                      !window.confirm(
                        "当前工程有未保存的修改，新建工程会替换当前内容，继续？",
                      )
                    ) {
                      return;
                    }
                    projectFromTemplate(tpl);
                    toast(`已根据「${tpl.name}」创建工程`, "success");
                  }}
                >
                  新建工程
                </button>
                <button
                  className="btn small"
                  onClick={() => {
                    appendTemplate(tpl);
                    toast(`已将「${tpl.name}」添加到当前工程`, "success");
                  }}
                >
                  加入当前工程
                </button>
                <button
                  className="icon-btn"
                  title="导出模板"
                  onClick={() =>
                    exportJson(`${tpl.name}.wikitpl`, tpl, "wikitpl", "Wiki 模板")
                  }
                >
                  <Download size={14} />
                </button>
                {isUser && (
                  <button
                    className="icon-btn danger"
                    title="删除模板"
                    onClick={() => {
                      if (window.confirm(`确定删除模板「${tpl.name}」？`)) {
                        removeTemplate(tpl.id);
                      }
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {!all.length && <p className="panel-hint">没有匹配的模板</p>}
      </div>
    </div>
  );
}

/* ------------------------------- 组件 ------------------------------- */

function ComponentsTab() {
  const project = useEditor((s) => s.project);
  const selectedIds = useEditor((s) => s.selectedIds);
  const insertComponent = useEditor((s) => s.insertComponent);
  const components = useLibrary((s) => s.components);
  const addComponent = useLibrary((s) => s.addComponent);
  const removeComponent = useLibrary((s) => s.removeComponent);
  const renameComponent = useLibrary((s) => s.renameComponent);
  const page = useActivePage();
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("全部");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", category: "未分类" });

  const categories = useMemo(
    () => ["全部", ...Array.from(new Set(components.map((c) => c.category)))],
    [components],
  );
  const list = components.filter(
    (c) =>
      (category === "全部" || c.category === category) &&
      c.name.toLowerCase().includes(keyword.trim().toLowerCase()),
  );

  const saveSelection = () => {
    const els = page.elements.filter((e) => selectedIds.includes(e.id));
    if (!els.length) return;
    const name = form.name.trim();
    if (!name) {
      toast("请填写组件名称", "error");
      return;
    }
    const usedAssets: Record<string, Asset> = {};
    els.forEach((el) => {
      if (el.type === "image" && project.assets[el.assetId]) {
        usedAssets[el.assetId] = project.assets[el.assetId];
      }
    });
    const minX = Math.min(...els.map((e) => e.x));
    const minY = Math.min(...els.map((e) => e.y));
    const maxX = Math.max(...els.map((e) => e.x + e.width));
    const maxY = Math.max(...els.map((e) => e.y + e.height));
    const item = makeComponent(
      name,
      form.category.trim() || "未分类",
      JSON.parse(JSON.stringify(els)),
      usedAssets,
    );
    item.width = maxX - minX;
    item.height = maxY - minY;
    addComponent(item);
    setSaving(false);
    setForm({ name: "", category: form.category });
    toast(`组件「${name}」已保存`, "success");
  };

  const importComponent = async () => {
    const picked = await pickTextFile([
      { name: "Wiki 组件", extensions: ["wikicomponent"] },
    ]);
    if (!picked) return;
    try {
      const data = JSON.parse(picked.content) as Partial<ComponentItem>;
      if (
        data.format !== "wikicomponent" ||
        !Array.isArray(data.elements)
      ) {
        throw new Error("文件格式不正确，不是有效的 .wikicomponent 组件");
      }
      const assets = (data.assets ?? {}) as Record<string, Asset>;
      const missing = data.elements
        .filter((el) => el.type === "image" && !assets[el.assetId])
        .map((el) => (el as { assetId: string }).assetId);
      if (missing.length) {
        throw new Error(`组件缺少素材文件：${missing.slice(0, 3).join("、")}`);
      }
      const item: ComponentItem = {
        format: "wikicomponent",
        formatVersion: 1,
        id: uid("cmp"),
        name: data.name || picked.name.replace(/\.wikicomponent$/i, ""),
        category: data.category || "导入",
        width: data.width ?? 0,
        height: data.height ?? 0,
        elements: data.elements,
        assets,
        createdAt: new Date().toISOString(),
      };
      addComponent(item);
      toast(`组件「${item.name}」已导入`, "success");
    } catch (err) {
      toast(`组件导入失败：${(err as Error).message}`, "error");
    }
  };

  return (
    <div className="library-panel">
      <div className="library-actions">
        <button
          className="btn small primary"
          disabled={!selectedIds.length}
          onClick={() => setSaving(true)}
        >
          <PlusSquare size={14} /> 保存选中为组件
        </button>
        <button className="btn small" onClick={importComponent}>
          <Upload size={14} /> 导入组件
        </button>
      </div>
      <div className="search-row">
        <div className="search-box">
          <Search size={14} />
          <input
            placeholder="搜索组件"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        <select
          className="mini-select wide"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div className="card-list">
        {list.map((c) => (
          <div key={c.id} className="lib-card">
            <div className="lib-card-head">
              <Boxes size={15} />
              <span className="lib-card-name">{c.name}</span>
              <span className="badge">{c.category}</span>
            </div>
            <div className="lib-card-meta">
              {c.elements.length} 个元素 · {Math.round(c.width)}×
              {Math.round(c.height)}
            </div>
            <div className="lib-card-actions">
              <button
                className="btn small primary"
                onClick={() => {
                  insertComponent(c);
                  toast(`已插入组件「${c.name}」`, "success");
                }}
              >
                插入
              </button>
              <button
                className="icon-btn"
                title="重命名 / 修改分类"
                onClick={() => {
                  const name = window.prompt("组件名称", c.name);
                  if (!name || !name.trim()) return;
                  const cat =
                    window.prompt("组件分类", c.category) ?? c.category;
                  renameComponent(c.id, name.trim(), cat.trim() || "未分类");
                }}
              >
                <Pencil size={13} />
              </button>
              <button
                className="icon-btn"
                title="导出组件"
                onClick={() =>
                  exportJson(
                    `${c.name}.wikicomponent`,
                    c,
                    "wikicomponent",
                    "Wiki 组件",
                  )
                }
              >
                <Download size={14} />
              </button>
              <button
                className="icon-btn danger"
                title="删除组件"
                onClick={() => {
                  if (window.confirm(`确定删除组件「${c.name}」？`)) {
                    removeComponent(c.id);
                  }
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
        {!list.length && (
          <p className="panel-hint">
            选中画布上的元素后，点击上方「保存选中为组件」即可创建可复用组件。
          </p>
        )}
      </div>

      {saving && (
        <Modal
          title="保存为组件"
          onClose={() => setSaving(false)}
          footer={
            <>
              <button className="btn" onClick={() => setSaving(false)}>
                取消
              </button>
              <button className="btn primary" onClick={saveSelection}>
                保存
              </button>
            </>
          }
        >
          <label className="form-row">
            <span>组件名称</span>
            <input
              className="text-input"
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="例如：角色信息卡片"
            />
          </label>
          <label className="form-row">
            <span>分类</span>
            <input
              className="text-input"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
          </label>
        </Modal>
      )}
    </div>
  );
}

/* ------------------------------- 素材库 ------------------------------- */

function MaterialsTab() {
  const materials = useLibrary((s) => s.materials);
  const addMaterial = useLibrary((s) => s.addMaterial);
  const removeMaterial = useLibrary((s) => s.removeMaterial);
  const renameMaterial = useLibrary((s) => s.renameMaterial);
  const project = useEditor((s) => s.project);
  const addElementsWithAssets = useEditor((s) => s.addElementsWithAssets);
  const setBackgroundImage = useEditor((s) => s.setBackgroundImage);
  const page = useActivePage();
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("全部");
  const inputRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(
    () => ["全部", ...Array.from(new Set(materials.map((m) => m.category)))],
    [materials],
  );
  const list = materials.filter((m) => {
    const inCat = category === "全部" || m.category === category;
    const kw = keyword.trim().toLowerCase();
    const inKw =
      !kw ||
      m.name.toLowerCase().includes(kw) ||
      m.category.toLowerCase().includes(kw);
    return inCat && inKw;
  });

  const importMaterials = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      try {
        const asset = await fileToAsset(file);
        const material: MaterialItem = {
          id: uid("mat"),
          name: asset.name,
          category: "未分类",
          dataUrl: asset.dataUrl,
          width: asset.width,
          height: asset.height,
          createdAt: new Date().toISOString(),
        };
        addMaterial(material);
      } catch (err) {
        toast((err as Error).message, "error");
      }
    }
    toast("素材已导入到本地素材库", "success");
    if (inputRef.current) inputRef.current.value = "";
  };

  const materialAsset = (m: MaterialItem): Asset => ({
    id: uid("asset"),
    name: m.name,
    dataUrl: m.dataUrl,
    width: m.width,
    height: m.height,
  });

  return (
    <div className="library-panel">
      <div className="library-actions">
        <button
          className="btn small primary"
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus size={14} /> 导入素材
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/webp,image/jpeg"
          multiple
          hidden
          onChange={(e) => importMaterials(e.target.files)}
        />
      </div>
      <div className="search-row">
        <div className="search-box">
          <Search size={14} />
          <input
            placeholder="搜索素材"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        <select
          className="mini-select wide"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div className="material-grid">
        {list.map((m) => (
          <div key={m.id} className="material-card">
            <div className="material-thumb">
              <img src={m.dataUrl} alt={m.name} draggable={false} />
            </div>
            <div className="material-name" title={m.name}>
              {m.name}
            </div>
            <div className="material-meta">
              {m.width}×{m.height} · {m.category}
            </div>
            <div className="material-actions">
              <button
                className="btn tiny primary"
                onClick={() => {
                  const asset = materialAsset(m);
                  const el = createImageElement(asset, 0, 0);
                  el.x = Math.round((page.width - el.width) / 2);
                  el.y = Math.round((page.height - el.height) / 2);
                  addElementsWithAssets([el], { [asset.id]: asset });
                }}
              >
                插入
              </button>
              <button
                className="btn tiny"
                title="设为当前页面背景"
                onClick={() => setBackgroundImage(materialAsset(m))}
              >
                背景
              </button>
              <button
                className="icon-btn small"
                title="重命名 / 修改分类"
                onClick={() => {
                  const name = window.prompt("素材名称", m.name);
                  if (!name || !name.trim()) return;
                  const cat =
                    window.prompt("素材分类", m.category) ?? m.category;
                  renameMaterial(m.id, name.trim(), cat.trim() || "未分类");
                }}
              >
                <Pencil size={12} />
              </button>
              <button
                className="icon-btn small danger"
                title="删除素材"
                onClick={() => {
                  if (window.confirm(`确定删除素材「${m.name}」？`)) {
                    removeMaterial(m.id);
                  }
                }}
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>
        ))}
        {!list.length && (
          <p className="panel-hint">
            把常用图片导入素材库，之后可以反复插入画布或设为背景。素材库保存在本地。
          </p>
        )}
      </div>
    </div>
  );
}

export type { Tab as LibraryTab };

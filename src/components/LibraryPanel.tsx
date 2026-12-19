import { useMemo, useRef, useState, type DragEvent } from "react";
import {
  Boxes,
  Download,
  ImagePlus,
  LayoutTemplate,
  Pencil,
  Plus,
  PlusSquare,
  Search,
  Trash2,
  Upload,
  X,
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
import { readFilesAsAssets } from "../lib/imageFiles";
import { toast } from "../store/toast";
import {
  DEFAULT_MATERIAL_CATEGORIES,
  normalizeCategoryName,
} from "../lib/materialCategories";
import { importMaterialFiles } from "../lib/materialImport";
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

/* --------------------------- 素材库（实用化版本） --------------------------- */

function MaterialsTab() {
  const materials = useLibrary((s) => s.materials);
  const storedCategories = useLibrary((s) => s.materialCategories);
  const addMaterialCategory = useLibrary((s) => s.addMaterialCategory);
  const removeMaterial = useLibrary((s) => s.removeMaterial);
  const renameMaterial = useLibrary((s) => s.renameMaterial);
  const removeMaterialCategory = useLibrary((s) => s.removeMaterialCategory);
  const addElementsWithAssets = useEditor((s) => s.addElementsWithAssets);
  const setBackgroundImage = useEditor((s) => s.setBackgroundImage);
  const page = useActivePage();
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("全部");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const dragDepth = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(() => {
    const names = new Set<string>(["未分类"]);
    const base = storedCategories.length
      ? storedCategories
      : DEFAULT_MATERIAL_CATEGORIES;
    base.forEach((c) => {
      const normalized = normalizeCategoryName(c);
      if (normalized) names.add(normalized);
    });
    materials.forEach((m) => {
      const normalized = normalizeCategoryName(m.category || "未分类");
      if (normalized) names.add(normalized);
    });
    return ["全部", ...Array.from(names)];
  }, [materials, storedCategories]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { 全部: materials.length };
    materials.forEach((m) => {
      const name = normalizeCategoryName(m.category || "未分类") || "未分类";
      map[name] = (map[name] ?? 0) + 1;
    });
    return map;
  }, [materials]);

  const list = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return materials.filter((m) => {
      const mCategory = normalizeCategoryName(m.category || "未分类") || "未分类";
      return (
        (category === "全部" || mCategory === category) &&
        (!kw || m.name.toLowerCase().includes(kw))
      );
    });
  }, [materials, category, keyword]);

  const targetCategory = category === "全部" ? "未分类" : category;

  const deleteCategory = (name: string) => {
    const count = counts[name] ?? 0;
    const message =
      count > 0
        ? `删除分类「${name}」？\n其中的 ${count} 个素材会移到「未分类」，素材本身不会被删除。`
        : `删除分类「${name}」？`;
    if (!window.confirm(message)) return;
    if (removeMaterialCategory(name)) {
      if (category === name) setCategory("全部");
      toast(`已删除分类「${name}」`, "success");
    }
  };

  const importMaterials = async (files: File[]) => {
    if (!files.length) return;
    const { added, errors } = await importMaterialFiles(files, targetCategory);
    errors.forEach((message) => toast(message, "error"));
    if (added > 0) {
      toast(
        category === "全部"
          ? `已导入 ${added} 个素材到「${targetCategory}」`
          : `已导入 ${added} 个素材到「${targetCategory}」分类`,
        "success",
      );
    }
    if (inputRef.current) inputRef.current.value = "";
  };

  const startRename = (id: string, name: string) => {
    setRenamingId(id);
    setRenameText(name);
    window.setTimeout(() => {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }, 0);
  };
  const commitRename = (id: string, categoryName: string) => {
    const name = renameText.trim();
    if (name) renameMaterial(id, name, categoryName || "未分类");
    setRenamingId(null);
  };

  const submitNewCategory = () => {
    const normalized = normalizeCategoryName(newCategory);
    if (!normalized) {
      setAddingCategory(false);
      setNewCategory("");
      return;
    }
    const existing = categories.find(
      (c) => c !== "全部" && c.toLowerCase() === normalized.toLowerCase(),
    );
    if (existing) setCategory(existing);
    else {
      addMaterialCategory(normalized);
      setCategory(normalized);
    }
    setNewCategory("");
    setAddingCategory(false);
  };

  const hasFiles = (e: DragEvent<HTMLDivElement>) =>
    Array.from(e.dataTransfer.types).includes("Files");

  const onDragEnter = (e: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current += 1;
    setDragOver(true);
  };
  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };
  const onDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(e)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragOver(false);
  };
  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = 0;
    setDragOver(false);
    void importMaterials(Array.from(e.dataTransfer.files));
  };

  const materialAsset = (m: MaterialItem): Asset => ({
    id: uid("asset"),
    name: m.name,
    dataUrl: m.dataUrl,
    width: m.width,
    height: m.height,
  });

  return (
    <div
      className={`library-panel material-panel ${dragOver ? "drop-active" : ""}`}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {dragOver && (
        <div className="material-drop-overlay">
          <ImagePlus size={26} />
          <strong>释放图片到素材库</strong>
          <span>导入到「{targetCategory}」分类</span>
        </div>
      )}
      <div className="library-actions">
        <button
          className="btn small primary"
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus size={14} /> 导入素材
        </button>
        <span className="material-import-hint">也可以把图片拖入此区域</span>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/webp,image/jpeg"
          multiple
          hidden
          onChange={(e) => void importMaterials(Array.from(e.target.files ?? []))}
        />
      </div>

      <div className="search-row">
        <div className="search-box">
          <Search size={14} />
          <input
            placeholder="搜索素材名称"
            aria-label="搜索素材名称"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
          {keyword && (
            <button
              type="button"
              className="search-clear"
              title="清空搜索"
              onClick={() => setKeyword("")}
            >
              ×
            </button>
          )}
        </div>
      </div>

      <div className="category-bar">
        <div className="category-chips" role="tablist" aria-label="素材分类">
          {categories.map((c) =>
            c === "全部" ? (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={category === c}
                className={`category-chip ${category === c ? "active" : ""}`}
                onClick={() => setCategory(c)}
              >
                {c}
                <span>{counts[c] ?? 0}</span>
              </button>
            ) : (
              <span className="category-chip-wrap" key={c}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={category === c}
                  className={`category-chip ${category === c ? "active" : ""}`}
                  onClick={() => setCategory(c)}
                >
                  {c}
                  <span>{counts[c] ?? 0}</span>
                </button>
                {c !== "未分类" && (
                  <button
                    type="button"
                    className="category-delete-btn"
                    title={`删除分类「${c}」`}
                    aria-label={`删除分类 ${c}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteCategory(c);
                    }}
                  >
                    <X size={9} />
                  </button>
                )}
              </span>
            ),
          )}
        </div>
        {addingCategory ? (
          <div className="category-add-row">
            <input
              className="text-input"
              autoFocus
              value={newCategory}
              maxLength={24}
              placeholder="新分类名称"
              aria-label="新分类名称"
              onChange={(e) => setNewCategory(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitNewCategory();
                if (e.key === "Escape") {
                  setAddingCategory(false);
                  setNewCategory("");
                }
              }}
            />
            <button className="btn tiny primary" onClick={submitNewCategory}>
              添加
            </button>
            <button
              className="btn tiny"
              onClick={() => {
                setAddingCategory(false);
                setNewCategory("");
              }}
            >
              取消
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="category-add-btn"
            title="新建素材分类"
            onClick={() => setAddingCategory(true)}
          >
            <Plus size={12} /> 新建分类
          </button>
        )}
      </div>

      <div className="material-result-meta">
        {category === "全部" ? "全部素材" : `分类：${category}`}
        <span>
          {list.length} 个{keyword.trim() ? `（搜索“${keyword.trim()}”）` : ""}
        </span>
      </div>

      <div className="material-grid">
        {list.map((m) => {
          const editing = renamingId === m.id;
          return (
            <div key={m.id} className={`material-card ${editing ? "editing" : ""}`}>
              <div className="material-thumb">
                <img src={m.dataUrl} alt={m.name} draggable={false} />
              </div>
              <div className="material-name-row">
                {editing ? (
                  <input
                    ref={renameInputRef}
                    className="material-rename-input"
                    value={renameText}
                    maxLength={80}
                    aria-label="素材名称"
                    onChange={(e) => setRenameText(e.target.value)}
                    onBlur={() => commitRename(m.id, m.category)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                      if (e.key === "Escape") {
                        setRenamingId(null);
                      }
                    }}
                  />
                ) : (
                  <div
                    className="material-name"
                    title={`${m.name}（双击可直接重命名）`}
                    onDoubleClick={() => startRename(m.id, m.name)}
                  >
                    {m.name}
                  </div>
                )}
                {!editing && (
                  <button
                    type="button"
                    className="icon-btn small material-rename-btn"
                    title="重命名素材"
                    onClick={() => startRename(m.id, m.name)}
                  >
                    <Pencil size={11} />
                  </button>
                )}
              </div>
              <div className="material-meta">
                {m.width} × {m.height}
              </div>
              <select
                className="mini-select material-category-select"
                title="素材分类"
                aria-label="素材分类"
                value={m.category || "未分类"}
                onChange={(e) => renameMaterial(m.id, m.name, e.target.value)}
              >
                {!categories.includes(m.category) && (
                  <option value={m.category}>{m.category}</option>
                )}
                {categories
                  .filter((c) => c !== "全部")
                  .map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
              </select>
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
          );
        })}
        {!list.length && (
          <p className="panel-hint material-empty-hint">
            {materials.length === 0
              ? "把常用图片导入素材库，也可以直接将图片拖到此处；之后可以反复插入画布或设为背景。"
              : "当前搜索或分类下没有素材。可以切换分类、清空搜索，或直接拖入图片添加到素材库。"}
          </p>
        )}
      </div>
    </div>
  );
}


export type { Tab as LibraryTab };

import { open, save } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { bytesToBase64 } from "./zip";

export const isTauri =
  typeof window !== "undefined" &&
  ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);

export type FileFilter = { name: string; extensions: string[] };

export async function writeTextToFile(
  defaultFileName: string,
  content: string,
  filters: FileFilter[],
): Promise<string | null> {
  if (isTauri) {
    const path = await save({ defaultPath: defaultFileName, filters });
    if (!path) return null;
    await invoke("write_text_file", { path, contents: content });
    return path;
  }
  downloadText(defaultFileName, content);
  return defaultFileName;
}

export async function pickTextFile(
  filters: FileFilter[],
): Promise<{ name: string; content: string; path?: string } | null> {
  if (isTauri) {
    const path = await open({ multiple: false, filters });
    if (!path || Array.isArray(path)) return null;
    const content = await invoke<string>("read_text_file", { path });
    return { name: fileBaseName(path), content, path };
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = filters
      .flatMap((f) => f.extensions.map((e) => `.${e}`))
      .join(",");
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () =>
        resolve({ name: file.name, content: String(reader.result ?? "") });
      reader.onerror = () => resolve(null);
      reader.readAsText(file);
    };
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

export async function savePngToFile(
  defaultFileName: string,
  dataUrl: string,
): Promise<string | null> {
  if (isTauri) {
    const path = await save({
      defaultPath: defaultFileName,
      filters: [{ name: "PNG 图片", extensions: ["png"] }],
    });
    if (!path) return null;
    await invoke("write_binary_file", {
      path,
      base64: dataUrlToBase64(dataUrl),
    });
    return path;
  }
  downloadDataUrl(defaultFileName, dataUrl);
  return defaultFileName;
}

export async function saveZipToFile(
  defaultFileName: string,
  bytes: Uint8Array,
): Promise<string | null> {
  if (isTauri) {
    const path = await save({
      defaultPath: defaultFileName,
      filters: [{ name: "ZIP 压缩包", extensions: ["zip"] }],
    });
    if (!path) return null;
    await invoke("write_binary_file", {
      path,
      base64: bytesToBase64(bytes),
    });
    return path;
  }
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: "application/zip",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = defaultFileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  return defaultFileName;
}

export async function savePngBatch(
  files: { name: string; dataUrl: string }[],
  defaultFileName: string,
): Promise<number> {
  if (isTauri) {
    const dir = await open({ directory: true, multiple: false });
    if (!dir || Array.isArray(dir)) return 0;
    for (const file of files) {
      const sep = dir.includes("\\") ? "\\" : "/";
      await invoke("write_binary_file", {
        path: `${dir}${sep}${sanitizeFileName(file.name)}.png`,
        base64: dataUrlToBase64(file.dataUrl),
      });
    }
    return files.length;
  }
  for (const file of files) {
    downloadDataUrl(`${sanitizeFileName(file.name)}.png`, file.dataUrl);
    await new Promise((r) => setTimeout(r, 250));
  }
  return files.length;
}

export function downloadText(fileName: string, content: string) {
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function downloadDataUrl(fileName: string, dataUrl: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  a.click();
}

export function dataUrlToBase64(dataUrl: string): string {
  const idx = dataUrl.indexOf(",");
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

export function fileBaseName(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

export function sanitizeFileName(name: string): string {
  return (
    name.replace(/[\\/:*?"<>|]/g, "_").trim() || "未命名"
  );
}

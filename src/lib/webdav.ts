import { invoke } from "@tauri-apps/api/core";
import { isTauri, sanitizeFileName } from "./files";
import type { CloudSource } from "../store/cloud";

export type CloudProjectEntry = {
  href: string;
  fileName: string;
  name: string;
  size: number;
  modified: string;
};

type DavResponse = { status: number; body: string };

type DavOptions = {
  method: "GET" | "PUT" | "DELETE" | "MKCOL" | "PROPFIND";
  headers?: Record<string, string>;
  body?: string;
};

/** 规范化服务器基础地址：补协议、保留子目录并保证以 / 结尾 */
export function normalizeServerUrl(raw: string): string {
  let value = raw.trim();
  if (!value) throw new Error("请填写 WebDAV 服务器地址");
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("服务器地址格式不正确");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("服务器地址仅支持 http 或 https");
  }
  url.hash = "";
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url.toString();
}

export function normalizeFolderName(raw: string): string {
  const parts = raw
    .trim()
    .split(/[\\/]+/)
    .map((part) => sanitizeFileName(part).replace(/^\.+$/, ""))
    .filter(Boolean);
  return parts.length ? parts.join("/") : "WikiStudio";
}

export function cloudFolderUrl(source: CloudSource): string {
  let base: URL;
  try {
    base = new URL(normalizeServerUrl(source.url));
  } catch (err) {
    throw new Error((err as Error).message);
  }
  const folder = normalizeFolderName(source.folder || "WikiStudio");
  const segments = folder.split("/").map((part) => `${encodeURIComponent(part)}/`);
  return new URL(segments.join(""), base).toString();
}

function basicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return `Basic ${btoa(binary)}`;
}

async function davRequest(
  source: CloudSource,
  url: string,
  options: DavOptions,
): Promise<DavResponse> {
  if (isTauri) {
    return invoke<DavResponse>("webdav_request", {
      url,
      method: options.method,
      username: source.username,
      password: source.password,
      body: options.body ?? null,
      headers: options.headers ?? {},
    });
  }
  const headers = new Headers(options.headers ?? {});
  if (source.username || source.password) {
    headers.set("Authorization", basicAuth(source.username, source.password));
  }
  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method,
      headers,
      body: options.body,
    });
  } catch (err) {
    throw new Error(
      `无法连接 WebDAV 服务器：${(err as Error).message}。请检查地址、网络；浏览器预览中还需要服务器允许跨域访问（CORS）。`,
    );
  }
  return { status: response.status, body: await response.text() };
}

function snippet(text: string): string {
  const plain = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return plain.length > 120 ? `${plain.slice(0, 120)}…` : plain;
}

function fail(action: string, response: DavResponse): never {
  const { status, body } = response;
  if (status === 401 || status === 403) {
    throw new Error(
      `${action}失败：认证失败（HTTP ${status}）。请检查用户名、密码 / 授权码，以及该账号对目录的读写权限。`,
    );
  }
  if (status === 404) throw new Error(`${action}失败：服务器上找不到对应地址（404）。`);
  if (status === 409) {
    throw new Error(`${action}失败：服务器地址下的上级目录不存在或不允许创建文件夹（409）。`);
  }
  if (status === 405) throw new Error(`${action}失败：服务器不允许此操作（405）。`);
  if (status === 507) throw new Error(`${action}失败：WebDAV 服务器空间不足（507）。`);
  const detail = snippet(body);
  throw new Error(
    `${action}失败：HTTP ${status}${detail ? `（${detail}）` : ""}`,
  );
}

function expect(action: string, response: DavResponse, ok: number[]) {
  if (!ok.includes(response.status)) fail(action, response);
}

/**
 * 确保云端整理文件夹存在。默认会在服务器地址下创建 `WikiStudio` 文件夹。
 * MKCOL 成功返回 201；部分服务对已存在的集合返回 405 / 301，再用 PROPFIND 确认。
 */
export async function ensureCloudFolder(source: CloudSource): Promise<string> {
  const folderUrl = cloudFolderUrl(source);
  const create = await davRequest(source, folderUrl, { method: "MKCOL" });
  if ([200, 201, 204].includes(create.status)) return folderUrl;
  if ([301, 302, 405, 409, 403].includes(create.status)) {
    // 可能已经存在，也可能是没有权限；用 PROPFIND 判断
    const check = await davRequest(source, folderUrl, {
      method: "PROPFIND",
      headers: { Depth: "0", "Content-Type": "application/xml; charset=utf-8" },
      body:
        '<?xml version="1.0" encoding="utf-8"?>' +
        '<d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>',
    });
    if (check.status === 207 || check.status === 200) return folderUrl;
    if (check.status === 401 || check.status === 403) fail("创建云端文件夹", create);
  }
  fail("创建云端文件夹", create);
}

function descendantsByLocal(root: Element, localName: string): Element[] {
  const lower = localName.toLowerCase();
  return Array.from(root.getElementsByTagName("*")).filter(
    (el) => el.localName.toLowerCase() === lower,
  );
}

const PROPFIND_BODY =
  '<?xml version="1.0" encoding="utf-8"?>' +
  '<d:propfind xmlns:d="DAV:"><d:prop>' +
  "<d:displayname/><d:resourcetype/><d:getlastmodified/>" +
  "<d:getcontentlength/><d:getcontenttype/>" +
  "</d:prop></d:propfind>";

/** 列出云端整理文件夹中的 .wikistudio 工程（只显示直属文件，不同数据源各用各的账号 / 目录） */
export async function listCloudProjects(
  source: CloudSource,
): Promise<CloudProjectEntry[]> {
  const folderUrl = await ensureCloudFolder(source);
  const response = await davRequest(source, folderUrl, {
    method: "PROPFIND",
    headers: { Depth: "1", "Content-Type": "application/xml; charset=utf-8" },
    body: PROPFIND_BODY,
  });
  expect("读取云端工程列表", response, [207, 200]);
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(response.body, "application/xml");
  } catch {
    throw new Error("读取云端工程列表失败：服务器返回的不是有效的 WebDAV XML");
  }
  if (descendantsByLocal(doc.documentElement, "parsererror").length) {
    throw new Error("读取云端工程列表失败：服务器返回的 WebDAV XML 无法解析");
  }
  const folderPath = new URL(folderUrl).pathname.replace(/\/+$/, "");
  const entries: CloudProjectEntry[] = [];
  const responses = Array.from(
    doc.documentElement.getElementsByTagName("*"),
  ).filter((el) => el.localName.toLowerCase() === "response");
  responses.forEach((node) => {
    const hrefNode = descendantsByLocal(node, "href")[0];
    if (!hrefNode?.textContent) return;
    let resolved: URL;
    try {
      resolved = new URL(hrefNode.textContent.trim(), folderUrl);
    } catch {
      return;
    }
    resolved.hash = "";
    const resourceType = descendantsByLocal(node, "resourcetype")[0];
    const isCollection = resourceType
      ? descendantsByLocal(resourceType, "collection").length > 0
      : false;
    const path = resolved.pathname.replace(/\/+$/, "");
    if (path === folderPath) return;
    if (isCollection) return;
    const rawName = path.split("/").pop() ?? "";
    let fileName = rawName;
    try {
      fileName = decodeURIComponent(rawName);
    } catch {
      /* 保持原样 */
    }
    if (!fileName.toLowerCase().endsWith(".wikistudio")) return;
    const displayRaw = descendantsByLocal(node, "displayname")[0]?.textContent;
    const sizeRaw =
      descendantsByLocal(node, "getcontentlength")[0]?.textContent ?? "0";
    const modified =
      descendantsByLocal(node, "getlastmodified")[0]?.textContent ?? "";
    entries.push({
      href: resolved.toString(),
      fileName,
      name: (displayRaw?.trim() || fileName).replace(/\.wikistudio$/i, ""),
      size: Number(sizeRaw) || 0,
      modified,
    });
  });
  entries.sort((a, b) => {
    const at = Date.parse(a.modified) || 0;
    const bt = Date.parse(b.modified) || 0;
    return bt - at || a.name.localeCompare(b.name, "zh-CN");
  });
  return entries;
}

export async function testCloudConnection(
  source: CloudSource,
): Promise<CloudProjectEntry[]> {
  return listCloudProjects(source);
}

export async function uploadCloudProject(
  source: CloudSource,
  projectName: string,
  content: string,
): Promise<{ href: string; fileName: string }> {
  const folderUrl = await ensureCloudFolder(source);
  const fileName = `${sanitizeFileName(projectName)}.wikistudio`;
  const href = new URL(encodeURIComponent(fileName), folderUrl).toString();
  const response = await davRequest(source, href, {
    method: "PUT",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: content,
  });
  expect("上传工程", response, [200, 201, 204]);
  return { href, fileName };
}

export async function downloadCloudProject(
  source: CloudSource,
  href: string,
): Promise<string> {
  const response = await davRequest(source, href, { method: "GET" });
  expect("下载工程", response, [200]);
  return response.body;
}

export async function deleteCloudProject(
  source: CloudSource,
  href: string,
): Promise<void> {
  const response = await davRequest(source, href, { method: "DELETE" });
  if (response.status === 404) return;
  expect("删除云端工程", response, [200, 202, 204]);
}

export function cloudErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  return message.replace(/^Error:\s*/i, "");
}

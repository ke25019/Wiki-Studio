import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Modal from "./Modal";
import { useCloud, type CloudSource } from "../store/cloud";
import {
  cloudErrorMessage,
  normalizeFolderName,
  normalizeServerUrl,
  testCloudConnection,
} from "../lib/webdav";
import { toast } from "../store/toast";

export default function CloudSourceDialog({
  initial,
  onClose,
  onSaved,
}: {
  initial?: CloudSource;
  onClose: () => void;
  onSaved?: (source: CloudSource) => void;
}) {
  const sources = useCloud((s) => s.sources);
  const [name, setName] = useState(
    initial?.name ?? `WebDAV 数据源 ${sources.length + 1}`,
  );
  const [url, setUrl] = useState(initial?.url ?? "");
  const [username, setUsername] = useState(initial?.username ?? "");
  const [password, setPassword] = useState(initial?.password ?? "");
  const [folder, setFolder] = useState(initial?.folder ?? "WikiStudio");
  const [showPassword, setShowPassword] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!url.trim()) {
      setError("请填写 WebDAV 服务器地址。");
      return;
    }
    let normalizedUrl: string;
    try {
      normalizedUrl = normalizeServerUrl(url);
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    const normalizedFolder = normalizeFolderName(folder);
    const now = new Date().toISOString();
    const candidate: CloudSource = {
      id: initial?.id ?? "",
      name: name.trim() || `WebDAV 数据源 ${sources.length + 1}`,
      url: normalizedUrl,
      username: username.trim(),
      password,
      folder: normalizedFolder,
      createdAt: initial?.createdAt ?? now,
      lastConnectedAt: initial?.lastConnectedAt,
      lastSyncAt: initial?.lastSyncAt,
    };
    setTesting(true);
    try {
      await testCloudConnection(candidate);
      let saved: CloudSource;
      if (initial) {
        useCloud.getState().updateSource(initial.id, {
          name: candidate.name,
          url: candidate.url,
          username: candidate.username,
          password: candidate.password,
          folder: candidate.folder,
          lastConnectedAt: now,
        });
        saved = { ...candidate, id: initial.id, lastConnectedAt: now };
        toast("WebDAV 数据源已更新，连接测试通过", "success");
      } else {
        saved = useCloud.getState().addSource({
          name: candidate.name,
          url: candidate.url,
          username: candidate.username,
          password: candidate.password,
          folder: candidate.folder,
          lastConnectedAt: now,
        });
        toast("WebDAV 数据源已添加，云端整理文件夹已就绪", "success");
      }
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(cloudErrorMessage(err));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Modal
      title={initial ? "编辑 WebDAV 数据源" : "添加 WebDAV 数据源"}
      width={520}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={testing}>
            取消
          </button>
          <button
            className="btn primary"
            onClick={() => void submit()}
            disabled={testing}
          >
            {testing ? "正在连接并创建文件夹…" : "测试连接并保存"}
          </button>
        </>
      }
    >
      <p className="muted small-text cloud-form-lead">
        支持坚果云、Nextcloud、ownCloud、群晖 / NAS、InfiniCLOUD 等提供 WebDAV 接口的服务。应用仅在点击同步或打开云端工程时连接该服务器。
      </p>
      <label className="form-row">
        <span>显示名称</span>
        <input
          className="text-input"
          value={name}
          placeholder="例如：坚果云 / 家里的 NAS"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="form-row">
        <span>服务器地址（WebDAV URL）</span>
        <input
          className="text-input"
          value={url}
          placeholder="https://dav.example.com/dav/"
          spellCheck={false}
          onChange={(e) => setUrl(e.target.value)}
        />
        <span className="field-hint">
          填写 WebDAV 基础地址，可包含子目录；保存时会在其下创建整理文件夹。
        </span>
      </label>
      <div className="form-grid2">
        <label className="form-row">
          <span>用户名 / 账号</span>
          <input
            className="text-input"
            value={username}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <label className="form-row">
          <span>密码 / 授权码</span>
          <span className="password-input">
            <input
              className="text-input"
              type={showPassword ? "text" : "password"}
              value={password}
              autoComplete="new-password"
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="icon-btn small"
              title={showPassword ? "隐藏密码" : "显示密码"}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </span>
        </label>
      </div>
      <label className="form-row">
        <span>云端整理文件夹</span>
        <input
          className="text-input"
          value={folder}
          placeholder="WikiStudio"
          spellCheck={false}
          onChange={(e) => setFolder(e.target.value)}
        />
        <span className="field-hint">
          首次连接 / 同步时会自动创建该文件夹，工程文件以 .wikistudio 保存在其中。同一服务器的多个数据源建议使用不同文件夹。
        </span>
      </label>
      {error && (
        <p className="form-warning" role="alert">
          {error}
        </p>
      )}
      <p className="muted small-text">
        账号与授权码只保存在本机应用数据中，仅用于向你填写的 WebDAV 服务器发送请求；不会上传到其他服务。
      </p>
    </Modal>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  FilePlus2,
  FileUp,
  GitBranch,
  GitPullRequest,
  History,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDashboard } from '../../context/DashboardContext';
import { useToast } from '../../context/ToastContext';
import {
  getGithubConfigApi,
  getGithubFileApi,
  listGithubFilesApi,
  pushGithubCommitApi,
  saveGithubConfigApi,
} from '../../services/api';
import type {
  GithubCommitSummary,
  GithubConfigState,
  GithubPushMode,
  GithubPushResult,
  GithubTreeFile,
} from '../../types/dashboard';
import { BolaLogo } from '../BolaLogo';

interface GithubPushModalProps {
  open: boolean;
  onClose: () => void;
}

export function GithubPushModal({ open, onClose }: GithubPushModalProps) {
  const { session, isAdmin } = useAuth();
  const { config, customLogo } = useDashboard();
  const { showToast } = useToast();

  const [ghConfig, setGhConfig] = useState<GithubConfigState>({
    owner: 'gaskeunnn48-ops',
    repo: 'BOLACHO',
    branch: 'main',
    hasToken: false,
  });
  const [showSettings, setShowSettings] = useState(false);
  const [cfgOwner, setCfgOwner] = useState('gaskeunnn48-ops');
  const [cfgRepo, setCfgRepo] = useState('BOLACHO');
  const [cfgBranch, setCfgBranch] = useState('main');
  const [cfgToken, setCfgToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  const [files, setFiles] = useState<GithubTreeFile[]>([]);
  const [commits, setCommits] = useState<GithubCommitSummary[]>([]);
  const [loadingTree, setLoadingTree] = useState(false);
  const [fileSearch, setFileSearch] = useState('');

  const [selectedPath, setSelectedPath] = useState('');
  const [isNewFile, setIsNewFile] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [fileSha, setFileSha] = useState('');
  const [isBinary, setIsBinary] = useState(false);
  const [uploadedBase64, setUploadedBase64] = useState('');
  const [uploadedName, setUploadedName] = useState('');
  const [editorText, setEditorText] = useState('');
  const [loadingFile, setLoadingFile] = useState(false);

  const [commitMessage, setCommitMessage] = useState('');
  const [pushMode, setPushMode] = useState<GithubPushMode>('direct');
  const [prBranchName, setPrBranchName] = useState('');
  const [prTitle, setPrTitle] = useState('');
  const [pushing, setPushing] = useState(false);
  const [lastResult, setLastResult] = useState<GithubPushResult | null>(null);

  const isLiveGasAdmin =
    isAdmin && config.dataMode === 'live-gas' && Boolean(session?.token);

  const loadFilesAndCommits = useCallback(
    async (branchOverride?: string) => {
      if (!session?.token || config.dataMode !== 'live-gas') return;
      setLoadingTree(true);
      try {
        const res = await listGithubFilesApi(config, session.token, branchOverride);
        if (!res.ok) {
          throw new Error(res.error || 'Gagal memuat file GitHub.');
        }
        setFiles(res.files || []);
        setCommits(res.commits || []);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal memuat repository GitHub.',
          'error'
        );
      } finally {
        setLoadingTree(false);
      }
    },
    [config, session, showToast]
  );

  const loadInitialConfig = useCallback(async () => {
    if (!session?.token || config.dataMode !== 'live-gas') return;
    setLoadingTree(true);
    try {
      const res = await getGithubConfigApi(config, session.token);
      if (!res.ok || !res.config) {
        throw new Error(res.error || 'Gagal memuat pengaturan GitHub.');
      }
      setGhConfig(res.config);
      setCfgOwner(res.config.owner);
      setCfgRepo(res.config.repo);
      setCfgBranch(res.config.branch);
      if (res.config.hasToken) {
        setShowSettings(false);
        await loadFilesAndCommits(res.config.branch);
      } else {
        setShowSettings(true);
        setFiles([]);
        setCommits([]);
      }
    } catch (err) {
      setShowSettings(true);
      showToast(
        err instanceof Error
          ? err.message
          : 'Pastikan Code.gs v2.3 sudah di-deploy.',
        'error'
      );
    } finally {
      setLoadingTree(false);
    }
  }, [config, loadFilesAndCommits, session, showToast]);

  useEffect(() => {
    if (open && isLiveGasAdmin) {
      setLastResult(null);
      void loadInitialConfig();
    }
  }, [open, isLiveGasAdmin, loadInitialConfig]);

  const handleSelectFile = async (path: string) => {
    if (!session?.token) return;
    setIsNewFile(false);
    setSelectedPath(path);
    setUploadedBase64('');
    setUploadedName('');
    setLastResult(null);
    setLoadingFile(true);
    try {
      const res = await getGithubFileApi(
        config,
        session.token,
        path,
        ghConfig.branch
      );
      if (!res.ok) {
        throw new Error(res.error || 'Gagal membaca isi file.');
      }
      setFileSha(res.sha || '');
      setIsBinary(Boolean(res.isBinary));
      setEditorText(res.content || '');
      setCommitMessage(`update: ${path}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal membaca isi file.',
        'error'
      );
    } finally {
      setLoadingFile(false);
    }
  };

  const handleStartNewFile = () => {
    setIsNewFile(true);
    setSelectedPath('');
    setNewFilePath('');
    setFileSha('');
    setIsBinary(false);
    setUploadedBase64('');
    setUploadedName('');
    setEditorText('');
    setCommitMessage('feat: tambah file baru');
    setLastResult(null);
  };

  const handleUploadReplacement = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToast('Ukuran file maksimal 4 MB.', 'error');
      e.target.value = '';
      return;
    }

    const lower = file.name.toLowerCase();
    const binaryExt = /\.(png|jpe?g|gif|webp|ico|pdf|zip|woff2?|ttf|eot)$/i.test(
      lower
    );

    if (binaryExt) {
      const reader = new FileReader();
      reader.onload = () => {
        const res = typeof reader.result === 'string' ? reader.result : '';
        if (!res) return;
        setIsBinary(true);
        setUploadedBase64(res);
        setUploadedName(file.name);
        if (isNewFile && !newFilePath) {
          setNewFilePath(file.name);
        }
        showToast(`File biner "${file.name}" siap di-commit.`, 'success');
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        setIsBinary(false);
        setUploadedBase64('');
        setUploadedName(file.name);
        setEditorText(text);
        if (isNewFile && !newFilePath) {
          setNewFilePath(file.name);
        }
        showToast(`Isi file "${file.name}" dimuat ke editor.`, 'success');
      };
      reader.readAsText(file, 'UTF-8');
    }
    e.target.value = '';
  };

  const handleSaveGithubConfig = async (
    e: React.FormEvent,
    clearToken = false
  ) => {
    e.preventDefault();
    if (!session?.token) return;
    setSavingConfig(true);
    try {
      const res = await saveGithubConfigApi(config, session.token, {
        owner: cfgOwner.trim(),
        repo: cfgRepo.trim(),
        branch: cfgBranch.trim() || 'main',
        githubToken: clearToken ? undefined : cfgToken.trim() || undefined,
        clearToken,
      });
      if (!res.ok || !res.config) {
        throw new Error(res.error || 'Gagal menyimpan pengaturan GitHub.');
      }
      setGhConfig(res.config);
      setCfgToken('');
      showToast(
        clearToken
          ? 'Token GitHub dihapus dari Script Properties.'
          : 'Koneksi GitHub tersimpan & terverifikasi.',
        'success'
      );
      if (res.config.hasToken) {
        setShowSettings(false);
        await loadFilesAndCommits(res.config.branch);
      } else {
        setFiles([]);
        setCommits([]);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan GitHub.',
        'error'
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handlePushCommit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.token) return;

    const targetPath = (isNewFile ? newFilePath : selectedPath).trim();
    if (!targetPath) {
      showToast('Pilih file atau isi path file tujuan.', 'error');
      return;
    }
    if (!commitMessage.trim()) {
      showToast('Pesan commit wajib diisi.', 'error');
      return;
    }
    if (isBinary && !uploadedBase64) {
      showToast(
        'Untuk file biner (gambar/PDF), unggah file pengganti terlebih dahulu.',
        'error'
      );
      return;
    }

    setPushing(true);
    setLastResult(null);
    try {
      const res = await pushGithubCommitApi(config, session.token, {
        path: targetPath,
        content: isBinary ? undefined : editorText,
        contentBase64: isBinary ? uploadedBase64 : undefined,
        sha: isNewFile ? undefined : fileSha,
        message: commitMessage.trim(),
        mode: pushMode,
        baseBranch: ghConfig.branch,
        branchName: pushMode === 'pr' ? prBranchName.trim() : undefined,
        prTitle: pushMode === 'pr' ? prTitle.trim() : undefined,
      });
      if (!res.ok) {
        throw new Error(res.error || 'Gagal mengirim commit ke GitHub.');
      }
      setLastResult(res);
      showToast(
        res.mode === 'pr'
          ? `Pull Request #${res.prNumber ?? ''} berhasil dibuat di GitHub.`
          : `Commit ${res.commitSha ?? ''} berhasil di-push ke ${res.branch}. Vercel segera rebuild.`,
        'success'
      );
      await loadFilesAndCommits(ghConfig.branch);
      if (res.mode === 'direct') {
        setIsNewFile(false);
        setSelectedPath(targetPath);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal push commit ke GitHub.',
        'error'
      );
    } finally {
      setPushing(false);
    }
  };

  const filteredFiles = useMemo(() => {
    const q = fileSearch.trim().toLowerCase();
    if (!q) return files;
    return files.filter((f) => f.path.toLowerCase().includes(q));
  }, [files, fileSearch]);

  if (!open) return null;

  const activeTargetPath = isNewFile ? newFilePath : selectedPath;

  return (
    <div className="fixed inset-0 z-50 bg-[#091836]/75 backdrop-blur-sm flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-3xl border border-[#DCE6F5] shadow-2xl max-w-5xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bola-hero px-5 py-3.5 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BolaLogo size="sm" customLogo={customLogo} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <GitBranch className="w-4 h-4 text-blue-200 shrink-0" />
                <h3 className="font-extrabold text-sm truncate">
                  Push Commit GitHub (Administrator)
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold">
                  {ghConfig.owner}/{ghConfig.repo} · {ghConfig.branch}
                </span>
              </div>
              <p className="text-[11px] text-blue-100/85 truncate">
                Edit atau unggah file ke GitHub langsung dari panel Administrator · memicu rebuild Vercel bila ke branch utama
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold transition ${
                showSettings
                  ? 'bg-white text-[#0A1D4D]'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              Pengaturan GitHub
            </button>
            <button
              type="button"
              aria-label="Tutup Push Commit GitHub"
              onClick={onClose}
              className="p-1.5 rounded-full text-blue-100 hover:text-white hover:bg-white/15 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4 text-xs">
          {!isLiveGasAdmin ? (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 font-medium">
              Fitur ini hanya tersedia untuk role <strong>Administrator</strong> pada mode{' '}
              <strong>Apps Script (`live-gas`)</strong>.
            </div>
          ) : (
            <>
              {/* Collapsible GitHub PAT Settings */}
              {showSettings && (
                <form
                  onSubmit={(e) => void handleSaveGithubConfig(e, false)}
                  className="p-4 rounded-2xl bg-[#F4F8FF] border border-[#BFD4F2] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-extrabold text-[#0F1F3D]">
                          Pengaturan Koneksi &amp; Fine-Grained Token GitHub
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Token disimpan tersembunyi di{' '}
                          <strong>Script Properties Apps Script</strong> (tidak pernah dikirim balik ke browser).
                          Buat token di GitHub → <em>Settings → Developer settings → Fine-grained tokens</em>,
                          pilih repository <strong>{cfgOwner}/{cfgRepo}</strong> dengan izin{' '}
                          <strong>Contents (Read &amp; write)</strong> dan{' '}
                          <strong>Pull requests (Read &amp; write)</strong>.
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        ghConfig.hasToken
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {ghConfig.hasToken ? 'Token Aktif' : 'Belum Ada Token'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block font-bold text-[#0F1F3D] mb-1">
                        Owner / Org
                      </label>
                      <input
                        type="text"
                        value={cfgOwner}
                        onChange={(e) => setCfgOwner(e.target.value)}
                        required
                        className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#0F1F3D] mb-1">
                        Repository
                      </label>
                      <input
                        type="text"
                        value={cfgRepo}
                        onChange={(e) => setCfgRepo(e.target.value)}
                        required
                        className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#0F1F3D] mb-1">
                        Branch Utama
                      </label>
                      <input
                        type="text"
                        value={cfgBranch}
                        onChange={(e) => setCfgBranch(e.target.value)}
                        required
                        className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#0F1F3D] mb-1">
                        Fine-Grained PAT
                      </label>
                      <div className="relative">
                        <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showToken ? 'text' : 'password'}
                          value={cfgToken}
                          onChange={(e) => setCfgToken(e.target.value)}
                          placeholder={
                            ghConfig.hasToken
                              ? 'Kosongkan jika tetap'
                              : 'github_pat_...'
                          }
                          className="w-full pl-8 pr-8 py-1.5 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowToken((v) => !v)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showToken ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {ghConfig.hasToken && (
                      <button
                        type="button"
                        disabled={savingConfig}
                        onClick={(e) => void handleSaveGithubConfig(e, true)}
                        className="px-3.5 py-1.5 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold"
                      >
                        Hapus Token
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={savingConfig}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bola-btn-primary font-bold shadow disabled:opacity-60"
                    >
                      {savingConfig ? 'Memverifikasi...' : 'Simpan & Uji Koneksi'}
                    </button>
                  </div>
                </form>
              )}

              {/* Main 2-Column File Tree + Editor */}
              {ghConfig.hasToken && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Left: Repo Files + Recent Commits */}
                  <div className="lg:col-span-4 space-y-3">
                    <div className="rounded-2xl border border-[#DCE6F5] bg-[#F8FBFF] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#0F1F3D]">
                          File Repo ({files.length})
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={handleStartNewFile}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E0ECFF] hover:bg-[#DCE9FE] text-[#1D4ED8] text-[10.5px] font-bold transition"
                          >
                            <FilePlus2 className="w-3 h-3" />
                            File Baru
                          </button>
                          <button
                            type="button"
                            onClick={() => void loadFilesAndCommits(ghConfig.branch)}
                            disabled={loadingTree}
                            title="Muat ulang file repo"
                            className="p-1.5 rounded-full bg-white border border-[#DCE6F5] text-slate-600 hover:text-[#1D4ED8]"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${loadingTree ? 'animate-spin' : ''}`}
                            />
                          </button>
                        </div>
                      </div>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={fileSearch}
                          onChange={(e) => setFileSearch(e.target.value)}
                          placeholder="Cari file (cth: src/components...)"
                          className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#DCE6F5] bg-white text-[11px] focus:border-[#3B82F6] focus:outline-none"
                        />
                      </div>

                      <div className="max-h-60 overflow-y-auto custom-scrollbar rounded-xl border border-[#DCE6F5] bg-white divide-y divide-slate-100">
                        {loadingTree && files.length === 0 ? (
                          <div className="py-6 text-center text-slate-400">
                            Memuat daftar file...
                          </div>
                        ) : filteredFiles.length === 0 ? (
                          <div className="py-6 text-center text-slate-400">
                            Tidak ada file yang cocok.
                          </div>
                        ) : (
                          filteredFiles.map((f) => {
                            const active = !isNewFile && selectedPath === f.path;
                            return (
                              <button
                                key={f.path}
                                type="button"
                                onClick={() => void handleSelectFile(f.path)}
                                className={`w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 text-[11px] transition ${
                                  active
                                    ? 'bg-[#E0ECFF] text-[#1D4ED8] font-bold'
                                    : 'hover:bg-[#F5F9FF] text-slate-700'
                                }`}
                              >
                                <span className="truncate font-mono">{f.path}</span>
                                <span className="text-[9.5px] text-slate-400 shrink-0">
                                  {(f.size / 1024).toFixed(1)}k
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>

                    {/* Recent Commits */}
                    <div className="rounded-2xl border border-[#DCE6F5] bg-white p-3 space-y-2">
                      <div className="flex items-center gap-1.5 font-extrabold text-[#0F1F3D]">
                        <History className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        <span>5 Commit Terakhir ({ghConfig.branch})</span>
                      </div>
                      <div className="space-y-1.5">
                        {commits.length === 0 ? (
                          <div className="text-[11px] text-slate-400">
                            Belum ada riwayat commit dimuat.
                          </div>
                        ) : (
                          commits.map((c) => (
                            <a
                              key={c.sha + c.date}
                              href={c.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block p-2 rounded-xl bg-[#F8FBFF] hover:bg-[#EDF4FE] border border-[#E6EEF8] transition"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[10px] font-bold text-[#1D4ED8]">
                                  {c.sha}
                                </span>
                                <span className="text-[9.5px] text-slate-400 truncate">
                                  {c.author}
                                </span>
                              </div>
                              <div className="text-[11px] font-semibold text-[#0F1F3D] truncate mt-0.5">
                                {c.message}
                              </div>
                            </a>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Code Editor + Commit Form */}
                  <form
                    onSubmit={(e) => void handlePushCommit(e)}
                    className="lg:col-span-8 rounded-2xl border border-[#DCE6F5] bg-white p-4 space-y-3 flex flex-col"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <FileCode2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                        {isNewFile ? (
                          <input
                            type="text"
                            value={newFilePath}
                            onChange={(e) => setNewFilePath(e.target.value)}
                            placeholder="cth: src/utils/catatan.ts"
                            className="flex-1 px-3 py-1.5 rounded-xl border border-[#DCE6F5] font-mono text-[11px] focus:border-[#3B82F6] focus:outline-none"
                          />
                        ) : (
                          <span className="font-mono font-bold text-[#0F1F3D] truncate">
                            {selectedPath || 'Pilih file di sebelah kiri atau klik + File Baru'}
                          </span>
                        )}
                      </div>

                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EDF4FE] hover:bg-[#DCE9FE] border border-[#BFD4F2] text-[#1D4ED8] font-bold text-[11px] cursor-pointer transition">
                        <FileUp className="w-3.5 h-3.5" />
                        <span>Upload File Pengganti</span>
                        <input
                          type="file"
                          onChange={handleUploadReplacement}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {uploadedName && (
                      <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                        File terunggah: <strong>{uploadedName}</strong>
                      </div>
                    )}

                    <div className="relative flex-1 min-h-[240px]">
                      {loadingFile ? (
                        <div className="h-64 rounded-xl border border-[#DCE6F5] bg-slate-50 flex items-center justify-center gap-2 text-slate-500">
                          <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                          <span>Mengambil isi file dari GitHub...</span>
                        </div>
                      ) : isBinary ? (
                        <div className="h-64 rounded-xl border border-dashed border-[#BFD4F2] bg-[#F8FBFF] flex flex-col items-center justify-center p-4 text-center text-slate-600 gap-1">
                          <span className="font-bold text-[#0F1F3D]">
                            File Biner / Non-Teks
                          </span>
                          <span className="text-[11px]">
                            {uploadedBase64
                              ? `Siap mengganti file dengan "${uploadedName}".`
                              : 'Gunakan tombol "Upload File Pengganti" di atas untuk mengganti file ini.'}
                          </span>
                        </div>
                      ) : (
                        <textarea
                          rows={12}
                          value={editorText}
                          onChange={(e) => setEditorText(e.target.value)}
                          disabled={!activeTargetPath && !isNewFile}
                          placeholder={
                            activeTargetPath || isNewFile
                              ? 'Tulis atau edit kode di sini...'
                              : 'Pilih file dari daftar sebelah kiri terlebih dahulu.'
                          }
                          spellCheck={false}
                          className="w-full h-64 px-3 py-2.5 rounded-xl border border-[#DCE6F5] bg-[#0B1730] text-slate-100 font-mono text-[11px] leading-relaxed focus:border-[#3B82F6] focus:outline-none disabled:opacity-50"
                        />
                      )}
                    </div>

                    {/* Commit Message & Mode Switcher */}
                    <div className="space-y-2.5 pt-2 border-t border-slate-100">
                      <div>
                        <label className="block font-bold text-[#0F1F3D] mb-1">
                          Pesan Commit
                        </label>
                        <input
                          type="text"
                          value={commitMessage}
                          onChange={(e) => setCommitMessage(e.target.value)}
                          placeholder="cth: update: perbarui daftar shift CHO"
                          required
                          className="w-full px-3 py-2 rounded-xl border border-[#DCE6F5] bg-white focus:border-[#3B82F6] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPushMode('direct')}
                          className={`px-3 py-2 rounded-xl border text-left transition flex items-start gap-2 ${
                            pushMode === 'direct'
                              ? 'bg-[#EDF4FE] border-[#2563EB] text-[#0F1F3D]'
                              : 'bg-white border-[#DCE6F5] text-slate-600 hover:border-[#93C5FD]'
                          }`}
                        >
                          <GitBranch className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                          <div>
                            <div className="font-bold text-[11px]">
                              Langsung ke {ghConfig.branch}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Otomatis rebuild &amp; deploy ke Vercel
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPushMode('pr')}
                          className={`px-3 py-2 rounded-xl border text-left transition flex items-start gap-2 ${
                            pushMode === 'pr'
                              ? 'bg-[#EDF4FE] border-[#2563EB] text-[#0F1F3D]'
                              : 'bg-white border-[#DCE6F5] text-slate-600 hover:border-[#93C5FD]'
                          }`}
                        >
                          <GitPullRequest className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                          <div>
                            <div className="font-bold text-[11px]">
                              Branch Baru + Pull Request
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Di-cek CI dulu sebelum merge ke {ghConfig.branch}
                            </div>
                          </div>
                        </button>
                      </div>

                      {pushMode === 'pr' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block font-bold text-[#0F1F3D] mb-1">
                              Nama Branch Baru (opsional)
                            </label>
                            <input
                              type="text"
                              value={prBranchName}
                              onChange={(e) => setPrBranchName(e.target.value)}
                              placeholder="cth: update/config-admin"
                              className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6F5] bg-white font-mono text-[11px] focus:border-[#3B82F6] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-[#0F1F3D] mb-1">
                              Judul Pull Request (opsional)
                            </label>
                            <input
                              type="text"
                              value={prTitle}
                              onChange={(e) => setPrTitle(e.target.value)}
                              placeholder="Sama dengan pesan commit bila kosong"
                              className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6F5] bg-white text-[11px] focus:border-[#3B82F6] focus:outline-none"
                            />
                          </div>
                        </div>
                      )}

                      {lastResult && lastResult.ok && (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>
                              {lastResult.mode === 'pr'
                                ? `Pull Request #${lastResult.prNumber ?? ''} dibuat dari branch ${lastResult.branch}.`
                                : `Commit ${lastResult.commitSha} berhasil di-push ke ${lastResult.branch}.`}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-bold">
                            {lastResult.commitUrl && (
                              <a
                                href={lastResult.commitUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
                              >
                                Lihat Commit
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {lastResult.prUrl && (
                              <a
                                href={lastResult.prUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                              >
                                Buka PR #{lastResult.prNumber}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={onClose}
                          className="px-4 py-2 rounded-full border border-[#D5E1F2] bg-white hover:bg-slate-50 font-bold text-slate-600"
                        >
                          Tutup
                        </button>
                        <button
                          type="submit"
                          disabled={pushing || !activeTargetPath}
                          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bola-btn-primary font-bold shadow-md disabled:opacity-50 transition"
                        >
                          {pushing ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Mengirim ke GitHub...</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" />
                              <span>
                                {pushMode === 'pr'
                                  ? 'Commit & Buat Pull Request'
                                  : `Commit & Push ke ${ghConfig.branch}`}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Database,
  RefreshCw,
  RotateCcw,
  Wifi,
  X,
} from 'lucide-react';
import appsScriptCodeRaw from '../../../apps-script/Code.gs?raw';
import { useAuth } from '../../context/AuthContext';
import { useDashboard } from '../../context/DashboardContext';
import { useToast } from '../../context/ToastContext';
import { testConnectionApi } from '../../services/api';
import type { DataMode } from '../../types/dashboard';

interface ConfigModalProps {
  open: boolean;
  onClose: () => void;
}

export function ConfigModal({ open, onClose }: ConfigModalProps) {
  const { isAdmin, session } = useAuth();
  const {
    config,
    saveConfig,
    syncData,
    pendingQueue,
    retryPendingQueue,
    resetDemoData,
  } = useDashboard();
  const { showToast } = useToast();

  const [dataMode, setDataMode] = useState<DataMode>(config.dataMode);
  const [webhookUrl, setWebhookUrl] = useState(config.webhookUrl);
  const [csvUrl, setCsvUrl] = useState(config.csvUrl);
  const [spreadsheetUrl, setSpreadsheetUrl] = useState(config.spreadsheetUrl);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string>('');
  const [showScript, setShowScript] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setDataMode(config.dataMode);
      setWebhookUrl(config.webhookUrl);
      setCsvUrl(config.csvUrl);
      setSpreadsheetUrl(config.spreadsheetUrl);
      setTestResult('');
    }
  }, [open, config]);

  if (!open) return null;

  const canEditEndpoints = !session || isAdmin;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const next = {
      dataMode,
      webhookUrl: webhookUrl.trim(),
      csvUrl: csvUrl.trim(),
      spreadsheetUrl: spreadsheetUrl.trim(),
    };
    saveConfig(next);
    if (session) {
      void syncData(true);
    }
    onClose();
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult('');
    try {
      const res = await testConnectionApi({
        dataMode,
        webhookUrl: webhookUrl.trim(),
        csvUrl: csvUrl.trim(),
        spreadsheetUrl: spreadsheetUrl.trim(),
      });
      if (res.ok) {
        setTestResult(
          `Terhubung ke "${res.spreadsheet || 'Google Sheet'}" (OT: ${
            res.tabs?.overtime ?? 0
          }, Briefing: ${res.tabs?.briefing ?? 0}, Issue: ${
            res.tabs?.issue ?? 0
          })`
        );
      } else {
        setTestResult(`Gagal: ${res.error || 'Respons tidak valid'}`);
      }
    } catch (err) {
      setTestResult(
        `Error: ${err instanceof Error ? err.message : 'Koneksi gagal'}`
      );
    } finally {
      setTesting(false);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(appsScriptCodeRaw);
      setCopied(true);
      showToast('Kode Apps Script v2.0 berhasil disalin.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Gagal menyalin ke clipboard.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#091836]/75 backdrop-blur-sm flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-2xl border border-[#DCE6F5] shadow-2xl max-w-2xl w-full overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bola-hero px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
              <Database className="w-4 h-4 text-blue-100" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base">
                Konfigurasi Database &amp; Apps Script
              </h3>
              <p className="text-[11px] text-blue-100/80">
                Pengaturan mode data, URL Web App /exec, dan kode backend aman
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup modal konfigurasi"
            onClick={onClose}
            className="p-1.5 rounded-full text-blue-100 hover:text-white hover:bg-white/15 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSave}
          className="p-5 space-y-3.5 overflow-y-auto custom-scrollbar text-xs"
        >
          <div>
            <label className="block text-[11px] font-bold text-[#0F1F3D] mb-1.5">
              Mode Sumber Data
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EDF4FE] border border-[#D5E1F2]">
              {(
                [
                  { id: 'live-csv', label: 'Live Sheet (Real)' },
                  { id: 'live-gas', label: 'Live Apps Script (Aman)' },
                  { id: 'demo', label: 'Demo Lokal (Browser)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!canEditEndpoints}
                  onClick={() => setDataMode(opt.id)}
                  className={`py-2 px-2.5 rounded-lg text-[11px] font-bold text-center transition ${
                    dataMode === opt.id
                      ? 'bg-[#1D4ED8] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#0F1F3D]'
                  } disabled:opacity-60`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label
                htmlFor="configWebhookUrl"
                className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
              >
                Google Apps Script Web App URL (<code>/exec</code>)
              </label>
              <input
                id="configWebhookUrl"
                name="configWebhookUrl"
                type="url"
                disabled={!canEditEndpoints}
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full px-3 py-2 rounded-xl border border-[#D5E1F2] font-mono text-[11px] disabled:bg-slate-100 focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label
                htmlFor="configCsvUrl"
                className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
              >
                Google Sheets Published CSV URL (Opsional / Mode Legacy)
              </label>
              <input
                id="configCsvUrl"
                name="configCsvUrl"
                type="url"
                disabled={!canEditEndpoints}
                value={csvUrl}
                onChange={(e) => setCsvUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv"
                className="w-full px-3 py-2 rounded-xl border border-[#D5E1F2] font-mono text-[11px] disabled:bg-slate-100 focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label
                htmlFor="configSpreadsheetUrl"
                className="block text-[11px] font-bold text-[#0F1F3D] mb-1"
              >
                Link Google Spreadsheet (Shortcut Admin)
              </label>
              <input
                id="configSpreadsheetUrl"
                name="configSpreadsheetUrl"
                type="url"
                disabled={!canEditEndpoints}
                value={spreadsheetUrl}
                onChange={(e) => setSpreadsheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/.../edit"
                className="w-full px-3 py-2 rounded-xl border border-[#D5E1F2] font-mono text-[11px] disabled:bg-slate-100 focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {dataMode !== 'demo' && (
              <button
                type="button"
                onClick={() => void handleTestConnection()}
                disabled={testing}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EDF4FE] hover:bg-[#DCE9FE] text-[#1D4ED8] text-[11px] font-bold"
              >
                <Wifi className="w-3.5 h-3.5" />
                {testing ? 'Menguji...' : 'Tes koneksi server'}
              </button>
            )}

            {dataMode === 'demo' && session && (
              <button
                type="button"
                onClick={resetDemoData}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EDF4FE] hover:bg-[#DCE9FE] border border-[#BFD4F2] text-[#1D4ED8] text-[11px] font-bold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset data demo ke awal
              </button>
            )}

            {testResult && (
              <span className="text-[11px] font-semibold text-slate-700">
                {testResult}
              </span>
            )}
          </div>

          {pendingQueue.length > 0 && (
            <div className="p-3 rounded-xl bg-[#EDF4FE] border border-[#BFD4F2] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-[#0F1F3D]">
                  Antrean offline: {pendingQueue.length} batch belum terkirim
                </div>
                <div className="text-[11px] text-slate-600">
                  Pastikan URL Apps Script aktif lalu klik kirim ulang.
                </div>
              </div>
              <button
                type="button"
                onClick={() => void retryPendingQueue()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] font-bold"
              >
                <RefreshCw className="w-3 h-3" />
                Kirim ulang antrean
              </button>
            </div>
          )}

          <div className="border border-[#DCE6F5] rounded-xl overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#EDF4FE] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowScript((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0F1F3D]"
              >
                <Code2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>
                  {showScript ? 'Sembunyikan' : 'Lihat'} kode backend Google Apps
                  Script (<code>apps-script/Code.gs</code>)
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyScript()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0F2C6B] hover:bg-[#1D4ED8] text-white text-[10px] font-bold transition"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-300" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Salin kode
                  </>
                )}
              </button>
            </div>

            {showScript && (
              <pre className="p-3.5 bg-[#091836] text-blue-100 text-[10px] font-mono max-h-56 overflow-auto custom-scrollbar">
                {appsScriptCodeRaw}
              </pre>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-[#D5E1F2] font-bold text-slate-600 hover:bg-slate-50"
            >
              Tutup
            </button>
            {canEditEndpoints && (
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#3B82F6] text-white font-bold shadow"
              >
                Simpan &amp; terapkan
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

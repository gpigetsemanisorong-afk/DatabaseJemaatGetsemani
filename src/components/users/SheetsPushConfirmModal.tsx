import React from 'react';
import { useApp } from '../../context/AppContext';
import { getSpreadsheetUrl } from '../../services/googleSheetsDirect';
import { UploadCloud, AlertTriangle, X, ExternalLink, CheckCircle2 } from 'lucide-react';

export const SheetsPushConfirmModal: React.FC = () => {
  const {
    confirmPushModalOpen,
    setConfirmPushModalOpen,
    executeDirectPushToGoogleSheets,
    connectedSpreadsheetId,
    connectedSpreadsheetTitle,
    users,
    jemaat,
    kunjungan,
    inventaris,
    mutasi,
    diakonia,
    auditLogs,
    isLoading,
  } = useApp();

  if (!confirmPushModalOpen || !connectedSpreadsheetId) return null;

  const affectedTables = [
    { name: 'Users', count: users.length, unit: 'akun' },
    { name: 'Jemaat', count: jemaat.length, unit: 'jiwa' },
    { name: 'Kunjungan_Pastoral', count: kunjungan.length, unit: 'catatan' },
    { name: 'Inventaris', count: inventaris.length, unit: 'barang' },
    { name: 'Mutasi', count: mutasi.length, unit: 'riwayat' },
    { name: 'Diakonia_Penyaluran', count: diakonia.length, unit: 'penyaluran' },
    { name: 'Audit_Logs', count: Math.min(200, auditLogs.length), unit: 'log' },
  ];

  const totalRows = affectedTables.reduce((acc, t) => acc + t.count, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-amber-500/40 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0a0a0d] border-b border-amber-500/30 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-400/35 flex items-center justify-center shrink-0">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                Konfirmasi Pembaruan Google Sheets
              </span>
              <h3 className="text-sm font-bold text-white">
                Kirim &amp; Perbarui Data Spreadsheet?
              </h3>
            </div>
          </div>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => setConfirmPushModalOpen(false)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              Tindakan ini akan <strong>memperbarui dan menimpa seluruh isi ke-7 tab</strong> pada Google Spreadsheet tujuan agar sesuai dengan data aplikasi saat ini ({totalRows} total baris data).
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 font-medium">Spreadsheet Tujuan:</span>
              <a
                href={getSpreadsheetUrl(connectedSpreadsheetId)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
              >
                <span>{connectedSpreadsheetTitle || 'Google Spreadsheet'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="text-[11px] font-mono text-slate-500 truncate">
              ID: {connectedSpreadsheetId}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2">
              Rincian Tab &amp; Jumlah Baris yang Akan Diperbarui:
            </div>
            <div className="grid grid-cols-2 gap-2">
              {affectedTables.map((t) => (
                <div
                  key={t.name}
                  className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between"
                >
                  <span className="font-mono font-semibold text-slate-800 truncate pr-2">
                    {t.name}
                  </span>
                  <span className="font-mono font-bold text-amber-700 shrink-0">
                    {t.count} {t.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => setConfirmPushModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={executeDirectPushToGoogleSheets}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 shadow-sm transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isLoading ? 'Sedang Mengirim Data...' : 'Ya, Kirim & Perbarui Google Sheets'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

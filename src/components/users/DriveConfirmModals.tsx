import React from 'react';
import { useApp } from '../../context/AppContext';
import { FolderOpen, Trash2, UploadCloud, X, AlertTriangle, FileImage, Archive } from 'lucide-react';

export const DriveSyncConfirmModal: React.FC = () => {
  const {
    driveSyncConfirmOpen,
    setDriveSyncConfirmOpen,
    executeBatchSyncToDrive,
    driveFolders,
    jemaat,
    inventaris,
    isDriveLoading,
  } = useApp();

  if (!driveSyncConfirmOpen) return null;

  const jemaatPhotosCount = jemaat.filter((j) => Boolean(j.fotoUrl && j.fotoUrl.startsWith('data:'))).length;
  const inventarisPhotosCount = inventaris.filter((i) => Boolean(i.fotoBase64 && i.fotoBase64.startsWith('data:'))).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 bg-[#0a0a0d] border-b border-amber-500/30 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-400">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400 block">
                Konfirmasi Unggah ke Google Drive
              </span>
              <h3 className="text-sm font-bold text-white">
                Unggah Foto &amp; Arsip ke Folder Google Drive?
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDriveSyncConfirmOpen(false)}
            disabled={isDriveLoading}
            className="p-1 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-700">
          <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex items-start gap-2.5">
            <FolderOpen className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-sky-950">Folder Tujuan Google Drive:</div>
              <p className="text-[11px] text-sky-900 mt-0.5">
                <strong>{driveFolders?.rootFolderName || 'Database Jemaat GPI Getsemani Sorong'}</strong>
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
              Berkas yang Akan Diunggah / Diperbarui:
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2.5 flex items-center justify-between bg-white">
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <FileImage className="w-4 h-4 text-amber-600" />
                  <span>Folder <strong>Foto Anggota Jemaat</strong></span>
                </span>
                <span className="font-mono font-bold text-slate-900">{jemaatPhotosCount} pas foto</span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between bg-white">
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <FileImage className="w-4 h-4 text-emerald-600" />
                  <span>Folder <strong>Foto Inventaris Gereja</strong></span>
                </span>
                <span className="font-mono font-bold text-slate-900">{inventarisPhotosCount} foto barang</span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between bg-white">
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <Archive className="w-4 h-4 text-sky-600" />
                  <span>Folder <strong>Berkas &amp; Arsip Gereja</strong></span>
                </span>
                <span className="font-mono font-bold text-slate-900">1 file backup JSON</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Foto dengan nama file yang sudah ada di folder Drive tidak akan digandakan.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setDriveSyncConfirmOpen(false)}
              disabled={isDriveLoading}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={executeBatchSyncToDrive}
              disabled={isDriveLoading}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-1.5 shadow-xs disabled:opacity-60"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{isDriveLoading ? 'Mengunggah ke Drive...' : 'Ya, Unggah ke Google Drive'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const DriveDeleteConfirmModal: React.FC = () => {
  const {
    driveDeleteTarget,
    setDriveDeleteTarget,
    executeDeleteDriveFile,
    isDriveLoading,
  } = useApp();

  if (!driveDeleteTarget) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
    >
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-rose-200 overflow-hidden">
        <div className="px-5 py-4 bg-[#0a0a0d] border-b border-rose-500/30 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-rose-400 block">
                Konfirmasi Hapus Google Drive
              </span>
              <h3 className="text-sm font-bold text-white">Hapus Berkas dari Google Drive?</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDriveDeleteTarget(null)}
            disabled={isDriveLoading}
            className="p-1 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-700">
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-950">
            <p className="leading-relaxed">
              Anda yakin ingin menghapus file <strong className="break-all">{driveDeleteTarget.name}</strong> dari Google Drive Anda? Tindakan ini tidak dapat dibatalkan.
            </p>
            <p className="text-[10px] font-mono text-rose-700 mt-1">ID Drive: {driveDeleteTarget.id}</p>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setDriveDeleteTarget(null)}
              disabled={isDriveLoading}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={executeDeleteDriveFile}
              disabled={isDriveLoading}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center gap-1.5 shadow-xs disabled:opacity-60"
            >
              <Trash2 className="w-4 h-4" />
              <span>{isDriveLoading ? 'Menghapus...' : 'Ya, Hapus Permanen'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { GoogleSignInButton } from './GoogleSignInButton';
import { DriveCandidateItem, DriveFolderStructure } from '../../services/googleDriveService';
import {
  Wand2,
  X,
  RefreshCw,
  CheckCircle2,
  FileSpreadsheet,
  FolderOpen,
  FileImage,
  Archive,
  ExternalLink,
  AlertTriangle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

export const AutoRepairMigrateModal: React.FC = () => {
  const {
    autoRepairModalOpen,
    setAutoRepairModalOpen,
    googleUser,
    googleNeedsAuth,
    signInGoogleSheets,
    scanLegacyGoogleDriveItems,
    executeAutoRepairAndMigration,
    connectedSpreadsheetId,
    jemaat,
    inventaris,
    isLoading,
    isDriveLoading,
  } = useApp();

  const [isScanning, setIsScanning] = useState(false);
  const [folders, setFolders] = useState<DriveFolderStructure | null>(null);
  const [spreadsheets, setSpreadsheets] = useState<DriveCandidateItem[]>([]);
  const [files, setFiles] = useState<DriveCandidateItem[]>([]);
  const [showOtherDriveFiles, setShowOtherDriveFiles] = useState(false);
  const [primarySheetChoice, setPrimarySheetChoice] = useState<string>('CREATE_NEW');
  const [uploadLocalPhotos, setUploadLocalPhotos] = useState<boolean>(true);
  const [migrationResult, setMigrationResult] = useState<{
    primarySpreadsheetId: string;
    primarySpreadsheetTitle: string;
    primarySpreadsheetUrl: string;
    rootFolderUrl: string;
    movedSheetsCount: number;
    movedFilesCount: number;
    uploadedPhotosCount: number;
    createdTabsCount: number;
    rescuedRowsCount: number;
  } | null>(null);

  const localJemaatPhotos = jemaat.filter((j) => Boolean(j.fotoUrl && j.fotoUrl.startsWith('data:'))).length;
  const localInvPhotos = inventaris.filter((i) => Boolean(i.fotoBase64 && i.fotoBase64.startsWith('data:'))).length;

  const runScan = async () => {
    setIsScanning(true);
    setMigrationResult(null);
    const res = await scanLegacyGoogleDriveItems();
    if (res) {
      setFolders(res.folders);
      setSpreadsheets(res.spreadsheets);
      setFiles(res.files);
      const bestPrimary =
        res.spreadsheets.find((s) => s.suggestedTarget === 'root_sheet') ||
        res.spreadsheets.find((s) => s.selected);
      setPrimarySheetChoice(bestPrimary ? bestPrimary.id : connectedSpreadsheetId || 'CREATE_NEW');
    }
    setIsScanning(false);
  };

  useEffect(() => {
    if (autoRepairModalOpen && !googleNeedsAuth && googleUser) {
      runScan();
    }
  }, [autoRepairModalOpen, googleNeedsAuth, googleUser]);

  if (!autoRepairModalOpen) return null;

  const toggleSpreadsheetSelection = (id: string) => {
    setSpreadsheets((prev) =>
      prev.map((s) => (s.id === id ? { ...s, selected: !s.selected } : s))
    );
  };

  const toggleFileSelection = (id: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, selected: !f.selected } : f))
    );
  };

  const changeFileTarget = (id: string, target: 'jemaat' | 'inventaris' | 'berkas') => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, suggestedTarget: target, selected: true } : f))
    );
  };

  const selectedSpreadsheets = spreadsheets.filter((s) => s.selected);
  const selectedFiles = files.filter((f) => f.selected);
  const visibleFiles = showOtherDriveFiles
    ? files
    : files.filter((f) => f.isChurchMatch || f.selected);

  const handleConfirmExecute = async () => {
    const archiveIds = selectedSpreadsheets
      .map((s) => s.id)
      .filter((id) => id !== primarySheetChoice);

    const res = await executeAutoRepairAndMigration({
      primarySpreadsheetId: primarySheetChoice,
      archiveSpreadsheetIds: archiveIds,
      selectedFiles,
      uploadLocalPhotos,
    });

    if (res) {
      setMigrationResult(res);
    }
  };

  const busy = isScanning || isLoading || isDriveLoading;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-amber-400/50 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0a0a0d] border-b border-amber-500/30 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
              <Wand2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400 block">
                Asisten Otomatis Google Drive &amp; Sheets
              </span>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Perbaiki Struktur &amp; Pindahkan Berkas/Sheet Lama Otomatis
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAutoRepairModalOpen(false)}
            disabled={busy}
            className="p-1 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-700 flex-1">
          {googleNeedsAuth || !googleUser ? (
            <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-3">
              <div className="font-bold text-sm text-amber-950">
                Masuk dengan Akun Google Anda Terlebih Dahulu
              </div>
              <p className="text-xs text-amber-900 max-w-md mx-auto leading-relaxed">
                Agar aplikasi dapat memindai Google Sheet lama, memperbaiki 7 tab, membuat folder khusus, serta memindahkan berkas lama Anda secara otomatis, silakan klik tombol di bawah dan setujui akses Google Drive &amp; Sheets.
              </p>
              <div className="flex justify-center pt-1">
                <GoogleSignInButton
                  onClick={signInGoogleSheets}
                  disabled={busy}
                  label="Sign in with Google"
                />
              </div>
            </div>
          ) : migrationResult ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-emerald-950">
                    Perbaikan &amp; Pemindahan Otomatis Berhasil!
                  </h4>
                  <p className="text-xs text-emerald-900 mt-1 leading-relaxed">
                    Struktur Folder Google Drive dan Google Spreadsheet 7 Tab (v2.0) telah diperbaiki, data lama digabung aman, dan seluruh berkas/sheet lama telah ditata ke folder yang tepat.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                  <div className="text-lg font-black text-slate-900 font-mono">
                    {migrationResult.movedSheetsCount}
                  </div>
                  <div className="text-[11px] text-slate-500">Sheet Ditata</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                  <div className="text-lg font-black text-slate-900 font-mono">
                    {migrationResult.movedFilesCount}
                  </div>
                  <div className="text-[11px] text-slate-500">Berkas Lama Dipindah</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                  <div className="text-lg font-black text-slate-900 font-mono">
                    {migrationResult.uploadedPhotosCount}
                  </div>
                  <div className="text-[11px] text-slate-500">Foto Lokal Diarsipkan</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                  <div className="text-lg font-black text-emerald-700 font-mono">7 / 7</div>
                  <div className="text-[11px] text-slate-500">Tab Sheet Valid</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <a
                  href={migrationResult.rootFolderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white inline-flex items-center gap-1.5"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>Buka Folder Utama Google Drive</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href={migrationResult.primarySpreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Buka Google Sheet Utama ({migrationResult.primarySpreadsheetTitle})</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : isScanning ? (
            <div className="py-12 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
              <div className="text-sm font-bold text-slate-900">
                Memindai Google Drive &amp; Google Sheets Anda...
              </div>
              <p className="text-xs text-slate-500">
                Mencari Spreadsheet lama, folder lama, foto jemaat, foto inventaris, dan menyiapkan struktur folder resmi.
              </p>
            </div>
          ) : (
            <>
              {/* Step 1 Summary: Folder Destination */}
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                    <FolderOpen className="w-4 h-4 text-emerald-700" />
                    <span>1. Folder Utama Google Drive Siap</span>
                  </span>
                  <button
                    type="button"
                    onClick={runScan}
                    disabled={busy}
                    className="text-[11px] font-semibold text-emerald-800 hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Pindai Ulang</span>
                  </button>
                </div>
                <div className="text-[11px] text-emerald-900 font-mono">
                  📁 {folders?.rootFolderName || 'Database Jemaat GPI Getsemani Sorong'} → 📁 Foto Anggota Jemaat, 📁 Foto Inventaris Gereja, 📁 Berkas &amp; Arsip Gereja
                </div>
              </div>

              {/* Step 2: Google Spreadsheets found */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    <span>2. Google Sheet Lama yang Ditemukan ({spreadsheets.length})</span>
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Pilih Sheet Utama (otomatis diperbaiki 7 tab &amp; dipindah ke Folder Utama)
                  </span>
                </div>

                <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
                  {spreadsheets.map((s) => {
                    const isPrimary = primarySheetChoice === s.id;
                    return (
                      <div
                        key={s.id}
                        className={`p-3 flex items-start justify-between gap-3 ${
                          isPrimary ? 'bg-amber-50/60' : 'bg-white'
                        }`}
                      >
                        <label className="flex items-start gap-2.5 cursor-pointer min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={s.selected || isPrimary}
                            onChange={() => toggleSpreadsheetSelection(s.id)}
                            className="mt-1 rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 truncate flex items-center gap-1.5">
                              <span>{s.name}</span>
                              {s.isChurchMatch && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                                  Cocok Gereja
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">{s.reason}</div>
                          </div>
                        </label>

                        <button
                          type="button"
                          onClick={() => {
                            setPrimarySheetChoice(s.id);
                            setSpreadsheets((prev) =>
                              prev.map((it) => (it.id === s.id ? { ...it, selected: true } : it))
                            );
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
                            isPrimary
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isPrimary ? '✓ Sheet Utama' : 'Jadikan Utama'}
                        </button>
                      </div>
                    );
                  })}

                  <div
                    className={`p-3 flex items-center justify-between gap-3 ${
                      primarySheetChoice === 'CREATE_NEW' ? 'bg-amber-50/60' : 'bg-slate-50/50'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                        <span>Atau Buat Google Sheet Utama Baru yang Bersih (7 Tab v2.0)</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Data dari Sheet lama yang dicentang akan tetap digabung masuk ke Sheet baru ini, lalu Sheet lama dipindahkan ke Berkas &amp; Arsip.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPrimarySheetChoice('CREATE_NEW')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                        primarySheetChoice === 'CREATE_NEW'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white border border-slate-200 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      {primarySheetChoice === 'CREATE_NEW' ? '✓ Buat Baru' : 'Pilih Buat Baru'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Step 3: Legacy Files & Photos found in Drive */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <FileImage className="w-4 h-4 text-sky-600" />
                    <span>
                      3. File &amp; Foto Lama di Drive ({selectedFiles.length} dipilih untuk dipindahkan)
                    </span>
                  </span>
                  {files.length > visibleFiles.length || showOtherDriveFiles ? (
                    <button
                      type="button"
                      onClick={() => setShowOtherDriveFiles((p) => !p)}
                      className="text-[11px] font-semibold text-sky-700 hover:underline"
                    >
                      {showOtherDriveFiles
                        ? 'Sembunyikan file non-gereja'
                        : `Tampilkan semua file Drive (${files.length})`}
                    </button>
                  ) : null}
                </div>

                {visibleFiles.length === 0 ? (
                  <div className="p-4 text-center text-[11px] text-slate-500">
                    Tidak ada file gereja lama di luar folder terstruktur (semua yang ada sudah rapi atau siap diisi dari foto lokal).
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
                    {visibleFiles.map((f) => (
                      <div key={f.id} className="p-2.5 flex items-center justify-between gap-2 bg-white">
                        <label className="flex items-start gap-2 cursor-pointer min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={f.selected}
                            onChange={() => toggleFileSelection(f.id)}
                            className="mt-0.5 rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{f.name}</div>
                            <div className="text-[10px] text-slate-500 truncate">{f.reason}</div>
                          </div>
                        </label>

                        <div className="flex items-center gap-1 shrink-0">
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                          <select
                            value={f.suggestedTarget}
                            onChange={(e) =>
                              changeFileTarget(
                                f.id,
                                e.target.value as 'jemaat' | 'inventaris' | 'berkas'
                              )
                            }
                            className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold bg-slate-50"
                          >
                            <option value="jemaat">Foto Anggota Jemaat</option>
                            <option value="inventaris">Foto Inventaris Gereja</option>
                            <option value="berkas">Berkas &amp; Arsip</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Step 4: Archive local photos & backup */}
              <label className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={uploadLocalPhotos}
                  onChange={(e) => setUploadLocalPhotos(e.target.checked)}
                  className="mt-0.5 rounded border-amber-400 text-amber-500 focus:ring-amber-500"
                />
                <div>
                  <div className="font-bold text-amber-950 flex items-center gap-1.5">
                    <Archive className="w-4 h-4 text-amber-700" />
                    <span>
                      Sekaligus Arsipkan Foto Lokal ({localJemaatPhotos} Pas Foto Jemaat + {localInvPhotos} Foto Inventaris) &amp; Backup JSON ke Drive
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-900 mt-0.5">
                    Memastikan seluruh foto yang sudah ada di aplikasi ini ikut tersimpan rapi di subfolder Drive yang sesuai tanpa duplikat.
                  </p>
                </div>
              </label>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2 text-[11px] text-slate-600">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Data lama di Google Sheet Anda tidak akan dihapus: baris valid dari Sheet lama akan digabung (merge) dengan data lokal, header Baris 1 &amp; ke-7 tab diperbaiki otomatis, dan Sheet lama yang tidak menjadi Sheet utama dipindahkan aman ke subfolder <strong>Berkas &amp; Arsip Gereja</strong>.
                </span>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoRepairModalOpen(false)}
            disabled={busy}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-100 text-slate-700"
          >
            {migrationResult ? 'Tutup' : 'Batal'}
          </button>

          {!googleNeedsAuth && googleUser && !migrationResult && !isScanning && (
            <button
              type="button"
              onClick={handleConfirmExecute}
              disabled={busy}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 shadow-xs disabled:opacity-60"
            >
              <Wand2 className="w-4 h-4" />
              <span>
                {busy
                  ? 'Memperbaiki & Memindahkan...'
                  : 'Jalankan Perbaikan & Pemindahan Otomatis'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

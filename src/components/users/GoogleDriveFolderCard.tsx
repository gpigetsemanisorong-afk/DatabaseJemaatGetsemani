import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  FolderOpen,
  FolderPlus,
  ExternalLink,
  UploadCloud,
  RefreshCw,
  Trash2,
  FileImage,
  Archive,
  Users,
  Package,
  Upload,
  Unlink,
  CheckCircle2,
  HardDrive,
  Wand2,
} from 'lucide-react';
import { compressPassportPhoto } from '../../utils/imageUtils';

export const GoogleDriveFolderCard: React.FC = () => {
  const {
    googleUser,
    googleNeedsAuth,
    signInGoogleSheets,
    driveFolders,
    driveFiles,
    isDriveLoading,
    initializeChurchDriveFolders,
    refreshDriveFiles,
    uploadSingleFileToDrive,
    setDriveSyncConfirmOpen,
    setDriveDeleteTarget,
    backupJsonArchiveToDrive,
    clearDriveFoldersConfig,
    setAutoRepairModalOpen,
    jemaat,
    inventaris,
    addToast,
  } = useApp();

  const [activeDriveTab, setActiveDriveTab] = useState<'jemaat' | 'inventaris' | 'berkas'>('jemaat');

  const localJemaatPhotos = jemaat.filter((j) => Boolean(j.fotoUrl && j.fotoUrl.startsWith('data:'))).length;
  const localInvPhotos = inventaris.filter((i) => Boolean(i.fotoBase64 && i.fotoBase64.startsWith('data:'))).length;

  const currentList =
    activeDriveTab === 'jemaat'
      ? driveFiles.jemaat
      : activeDriveTab === 'inventaris'
      ? driveFiles.inventaris
      : driveFiles.berkas;

  const handleManualFileUpload = async (
    category: 'jemaat' | 'inventaris' | 'berkas',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      if (category === 'jemaat' && file.type.startsWith('image/')) {
        const compressed = await compressPassportPhoto(file, 480, 640);
        await uploadSingleFileToDrive(
          'jemaat',
          file.name.replace(/\.[^.]+$/, '.jpg'),
          compressed,
          'Pas Foto Anggota Jemaat GPI Getsemani Sorong'
        );
      } else {
        await uploadSingleFileToDrive(
          category,
          file.name,
          file,
          category === 'inventaris'
            ? 'Foto Inventaris Gereja GPI Getsemani Sorong'
            : 'Berkas & Arsip Pelayanan GPI Getsemani Sorong'
        );
      }
    } catch {
      addToast('error', 'Gagal Membaca File', 'File tidak dapat diproses untuk diunggah.');
    } finally {
      e.target.value = '';
    }
  };

  const formatBytes = (sizeStr?: string) => {
    const n = sizeStr ? parseInt(sizeStr, 10) : 0;
    if (!n || isNaN(n)) return '-';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#09090b] via-[#131922] to-[#0b0b0e] text-white p-5 border-b border-sky-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-400 mb-1">
            <HardDrive className="w-3.5 h-3.5" />
            <span>Penyimpanan Resmi Google Drive</span>
          </div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-amber-400" />
            <span>Folder Khusus Google Drive (Foto Jemaat, Foto Inventaris &amp; Berkas)</span>
          </h3>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
            Membuat folder terstruktur <strong>Database Jemaat GPI Getsemani Sorong</strong> di Google Drive Anda beserta 3 subfolder otomatis: <strong>Foto Anggota Jemaat</strong>, <strong>Foto Inventaris Gereja</strong>, dan <strong>Berkas &amp; Arsip Gereja</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {googleNeedsAuth || !googleUser ? (
            <GoogleSignInButton
              onClick={signInGoogleSheets}
              disabled={isDriveLoading}
              label="Sign in with Google"
            />
          ) : !driveFolders ? (
            <button
              type="button"
              onClick={initializeChurchDriveFolders}
              disabled={isDriveLoading}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 shadow-xs disabled:opacity-60"
            >
              <FolderPlus className="w-4 h-4" />
              <span>{isDriveLoading ? 'Membuat Folder...' : 'Buat Folder Google Drive Sekarang'}</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={driveFolders.rootFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-500 hover:bg-sky-400 text-slate-950 flex items-center gap-1.5"
              >
                <FolderOpen className="w-4 h-4" />
                <span>Buka Folder Utama Drive</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => refreshDriveFiles()}
                disabled={isDriveLoading}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isDriveLoading ? 'animate-spin' : ''}`} />
                <span>Segarkan</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-5 space-y-4">
        {!driveFolders ? (
          <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-sky-950 space-y-1">
              <div className="font-bold">Struktur Folder yang Akan Dibuat di Google Drive Anda:</div>
              <div className="text-[11px] text-sky-900 font-mono">
                📁 Database Jemaat GPI Getsemani Sorong/
                <span className="block pl-4">├── 📁 Foto Anggota Jemaat ({localJemaatPhotos} pas foto lokal siap diarsipkan)</span>
                <span className="block pl-4">├── 📁 Foto Inventaris Gereja ({localInvPhotos} foto barang lokal siap diarsipkan)</span>
                <span className="block pl-4">└── 📁 Berkas &amp; Arsip Gereja (cadangan JSON &amp; dokumen gereja)</span>
              </div>
            </div>
            {!googleNeedsAuth && googleUser && (
              <button
                type="button"
                onClick={initializeChurchDriveFolders}
                disabled={isDriveLoading}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 shrink-0 shadow-xs"
              >
                <FolderPlus className="w-4 h-4" />
                <span>Buat 3 Folder Otomatis</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Root folder banner + Batch Upload Action */}
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-300 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">
                    Folder Aktif: {driveFolders.rootFolderName}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">
                    ID Folder Utama: {driveFolders.rootFolderId}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAutoRepairModalOpen(true)}
                  disabled={isDriveLoading || googleNeedsAuth}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                >
                  <Wand2 className="w-4 h-4" />
                  <span>Pindahkan Berkas &amp; Sheet Lama</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDriveSyncConfirmOpen(true)}
                  disabled={isDriveLoading || googleNeedsAuth}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>
                    Unggah Semua Foto ({localJemaatPhotos + localInvPhotos}) &amp; Backup ke Drive
                  </span>
                </button>
                <button
                  type="button"
                  onClick={initializeChurchDriveFolders}
                  disabled={isDriveLoading || googleNeedsAuth}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 flex items-center gap-1.5 disabled:opacity-50"
                  title="Verifikasi ulang folder utama dan 3 subfolder di Drive"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Cek Struktur</span>
                </button>
                <button
                  type="button"
                  onClick={clearDriveFoldersConfig}
                  disabled={isDriveLoading}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 flex items-center gap-1.5"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  <span>Lepas</span>
                </button>
              </div>
            </div>

            {/* 3 Subfolder Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Subfolder 1: Foto Anggota Jemaat */}
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">Foto Anggota Jemaat</div>
                      <div className="text-[11px] text-slate-500">
                        {driveFiles.jemaat.length} file di Drive · {localJemaatPhotos} lokal
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={driveFolders.fotoJemaatFolderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 hover:border-amber-400 text-slate-700 inline-flex items-center gap-1"
                  >
                    <span>Buka</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <label className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 inline-flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>Unggah Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleManualFileUpload('jemaat', e)}
                      disabled={isDriveLoading || googleNeedsAuth}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Subfolder 2: Foto Inventaris Gereja */}
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <Package className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">Foto Inventaris Gereja</div>
                      <div className="text-[11px] text-slate-500">
                        {driveFiles.inventaris.length} file di Drive · {localInvPhotos} lokal
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={driveFolders.fotoInventarisFolderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 hover:border-emerald-400 text-slate-700 inline-flex items-center gap-1"
                  >
                    <span>Buka</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <label className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>Unggah Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleManualFileUpload('inventaris', e)}
                      disabled={isDriveLoading || googleNeedsAuth}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Subfolder 3: Berkas & Arsip Gereja */}
              <div className="p-4 rounded-xl border border-sky-200 bg-sky-50/40 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                      <Archive className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">Berkas &amp; Arsip Gereja</div>
                      <div className="text-[11px] text-slate-500">
                        {driveFiles.berkas.length} file di Drive
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={driveFolders.berkasFolderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 hover:border-sky-400 text-slate-700 inline-flex items-center gap-1"
                  >
                    <span>Buka</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={backupJsonArchiveToDrive}
                    disabled={isDriveLoading || googleNeedsAuth}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-sky-600 hover:bg-sky-500 text-white inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <Archive className="w-3 h-3" />
                    <span>Backup JSON</span>
                  </button>
                  <label className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>Berkas</span>
                    <input
                      type="file"
                      onChange={(e) => handleManualFileUpload('berkas', e)}
                      disabled={isDriveLoading || googleNeedsAuth}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* File Browser Tabs */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'jemaat', label: `Foto Anggota Jemaat (${driveFiles.jemaat.length})` },
                      { id: 'inventaris', label: `Foto Inventaris (${driveFiles.inventaris.length})` },
                      { id: 'berkas', label: `Berkas & Arsip (${driveFiles.berkas.length})` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveDriveTab(t.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        activeDriveTab === t.id
                          ? 'bg-slate-900 text-amber-300'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-slate-500">
                  Klik nama/ikon untuk membuka pratinjau langsung di Google Drive
                </span>
              </div>

              {googleNeedsAuth ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Klik <strong>Sign in with Google</strong> terlebih dahulu untuk melihat daftar file di Google Drive.
                </div>
              ) : currentList.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Folder ini masih kosong. Unggah foto baru atau klik <strong>Unggah Semua Foto &amp; Backup ke Drive</strong> di atas.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {currentList.map((file) => (
                    <div
                      key={file.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {file.thumbnailLink ? (
                          <img
                            src={file.thumbnailLink}
                            alt={file.name}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                            {file.mimeType.startsWith('image/') ? (
                              <FileImage className="w-4 h-4 text-amber-600" />
                            ) : (
                              <Archive className="w-4 h-4 text-sky-600" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0">
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-slate-900 hover:text-sky-700 hover:underline block truncate"
                          >
                            {file.name}
                          </a>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {formatBytes(file.size)}
                            {file.modifiedTime
                              ? ` · ${new Date(file.modifiedTime).toLocaleString('id-ID')}`
                              : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50"
                          title="Buka di Google Drive"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setDriveDeleteTarget(file)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Hapus file dari Google Drive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { User, UserRole } from '../../types';
import {
  SHEET_HEADERS,
  GOOGLE_APPS_SCRIPT_CODE,
} from '../../services/appsScriptTemplate';
import { getApiUrl, setApiUrl, DEFAULT_API_URL } from '../../services/api';
import {
  Users,
  Database,
  RefreshCw,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  ShieldCheck,
  UserCheck,
  BookOpen,
  Edit,
  Plus,
  Trash2,
  X,
  Code,
  Eye,
  EyeOff,
  Link2,
  Download,
  Upload,
  Clock,
  KeyRound,
  ShieldAlert,
  ExternalLink,
  FileSpreadsheet,
  LogOut,
  Sparkles,
  Unlink,
  ChevronDown,
  ChevronUp,
  Wand2,
} from 'lucide-react';
import { exportDatabaseToJSON, parseDatabaseJSON } from '../../services/exportService';
import { GoogleSignInButton } from './GoogleSignInButton';
import { GoogleDriveFolderCard } from './GoogleDriveFolderCard';
import { getSpreadsheetUrl, extractSpreadsheetId } from '../../services/googleSheetsDirect';

export const UsersAndSyncView: React.FC = () => {
  const {
    users,
    jemaat,
    kunjungan,
    inventaris,
    mutasi,
    diakonia,
    currentUser,
    canManageUsers,
    addUser,
    updateUser,
    deleteUser,
    switchUserAccount,
    syncData,
    pushToGoogleSheets,
    sheetHealth,
    refreshSheetHealth,
    restoreDatabase,
    isLoading,
    pendingSyncCount,
    autoSyncEnabled,
    setAutoSyncEnabled,
    addToast,
    idleTimeoutMinutes,
    setIdleTimeoutMinutes,
    usersWithDefaultPasswords,
    googleUser,
    googleNeedsAuth,
    connectedSpreadsheetId,
    connectedSpreadsheetTitle,
    setConnectedSpreadsheet,
    clearConnectedSpreadsheet,
    signInGoogleSheets,
    signOutGoogleAccount,
    createNewChurchSpreadsheet,
    usersSyncTab,
    setUsersSyncTab,
    driveFolders,
    refreshDriveFiles,
    setAutoRepairModalOpen,
  } = useApp();

  const activeTab = usersSyncTab;
  const setActiveTab = setUsersSyncTab;
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [customApiUrl, setCustomApiUrl] = useState<string>(getApiUrl());
  const [sheetLinkInput, setSheetLinkInput] = useState<string>(connectedSpreadsheetId || '');
  const [showLegacyAppsScript, setShowLegacyAppsScript] = useState<boolean>(false);

  // User modal state
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formUsername, setFormUsername] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('Admin / Sekretariat');
  const [formJabatan, setFormJabatan] = useState('');

  useEffect(() => {
    setSheetLinkInput(connectedSpreadsheetId || '');
  }, [connectedSpreadsheetId]);

  useEffect(() => {
    if (activeTab === 'sync' && (!connectedSpreadsheetId || !googleNeedsAuth)) {
      refreshSheetHealth();
    }
    if (activeTab === 'sync' && driveFolders && !googleNeedsAuth) {
      refreshDriveFiles();
    }
  }, [activeTab, connectedSpreadsheetId, googleNeedsAuth]);

  const handleConnectSheetInput = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = extractSpreadsheetId(sheetLinkInput);
    if (!cleaned || cleaned.length < 15) {
      addToast(
        'warning',
        'ID / Link Sheet Tidak Valid',
        'Tempelkan URL lengkap Google Spreadsheet atau Spreadsheet ID yang valid.'
      );
      return;
    }
    setConnectedSpreadsheet(cleaned, '');
    addToast(
      'success',
      'Spreadsheet Dihubungkan',
      `Menguji koneksi ke Spreadsheet ID: ${cleaned.slice(0, 12)}...`
    );
  };

  const handleCopy = (id: string, text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    addToast('success', 'Disalin ke Clipboard', `${label} berhasil disalin.`);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const openAddUser = () => {
    setEditingUser(null);
    setFormUsername('');
    setFormPassword('');
    setFormNama('');
    setFormRole('Admin / Sekretariat');
    setFormJabatan('');
    setIsUserModalOpen(true);
  };

  const openEditUser = (u: User) => {
    setEditingUser(u);
    setFormUsername(u.username);
    setFormPassword(u.password || '');
    setFormNama(u.nama);
    setFormRole(u.role);
    setFormJabatan(u.jabatan || '');
    setIsUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formUsername.trim() || !formNama.trim()) return;
    if (editingUser) {
      await updateUser(editingUser.id, {
        username: formUsername.trim(),
        password: formPassword.trim() || editingUser.password,
        nama: formNama.trim(),
        role: formRole,
        jabatan: formJabatan.trim(),
      });
    } else {
      await addUser({
        username: formUsername.trim(),
        password: formPassword.trim() || '123456',
        nama: formNama.trim(),
        role: formRole,
        jabatan: formJabatan.trim(),
      });
    }
    setIsUserModalOpen(false);
  };

  const handleSaveApiUrl = () => {
    setApiUrl(customApiUrl);
    addToast('success', 'URL Endpoint Disimpan', 'URL Google Apps Script diperbarui. Menguji koneksi...');
    refreshSheetHealth();
  };

  const handleBackupJSON = () => {
    exportDatabaseToJSON({ users, jemaat, kunjungan, inventaris, mutasi, diakonia });
    addToast('success', 'Cadangan JSON Diunduh', 'File backup database berhasil diunduh ke perangkat Anda.');
  };

  const handleRestoreJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const parsed = parseDatabaseJSON(content);
      if (parsed && (parsed.jemaat || parsed.users || parsed.inventaris)) {
        restoreDatabase(parsed);
      } else {
        addToast('error', 'Format File Tidak Valid', 'File JSON yang diunggah bukan format backup database Getsemani yang valid.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const getRoleIcon = (role: UserRole) => {
    if (role === 'Super Admin') return <ShieldCheck className="w-4 h-4 text-amber-600" />;
    if (role === 'Admin / Sekretariat') return <UserCheck className="w-4 h-4 text-sky-600" />;
    return <BookOpen className="w-4 h-4 text-emerald-600" />;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Otorisasi & Integrasi Database
          </span>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Manajemen 4 User (RBAC) & Sinkronisasi Google Sheets
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola akun Super Admin, Admin 1, Admin 2, dan PHMJ serta perbaiki sinkronisasi Google Sheets.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('users')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'users'
                ? 'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-zinc-950 font-bold shadow-sm'
                : 'bg-white dark:bg-[#121216] text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-amber-500/25 hover:bg-slate-50 dark:hover:bg-zinc-900'
            }`}
          >
            <Users className={`w-4 h-4 ${activeTab === 'users' ? 'text-zinc-950' : 'text-amber-500'}`} />
            <span>Akun User ({users.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('sync')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'sync'
                ? 'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-zinc-950 font-bold shadow-sm'
                : 'bg-white dark:bg-[#121216] text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-amber-500/25 hover:bg-slate-50 dark:hover:bg-zinc-900'
            }`}
          >
            <Database className={`w-4 h-4 ${activeTab === 'sync' ? 'text-zinc-950' : 'text-emerald-500'}`} />
            <span>Diagnostik & Perbaikan Sheets</span>
          </button>
        </div>
      </div>

      {/* TAB 1: USERS (RBAC) */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          {/* Quick Google Sheets Sign-In Strip */}
          {(googleNeedsAuth || !connectedSpreadsheetId) && (
            <div className="bg-white rounded-2xl border border-emerald-500/40 shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div className="text-xs">
                  <div className="font-bold text-slate-900">
                    {googleNeedsAuth
                      ? 'Sinkronisasi Google Sheets Membutuhkan Login Akun Google'
                      : `Akun Google Terhubung (${googleUser?.email || 'Aktif'})`}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Klik <strong>Sign in with Google</strong> atau buka tab <strong>Diagnostik &amp; Perbaikan Sheets</strong> untuk menghubungkan Spreadsheet.
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {googleNeedsAuth && (
                  <GoogleSignInButton
                    onClick={signInGoogleSheets}
                    disabled={isLoading}
                    label="Sign in with Google"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('sync')}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
                >
                  Buka Pengaturan Sheets
                </button>
              </div>
            </div>
          )}

          {/* Keamanan Produksi: Pengaturan Auto-Logout & Peringatan Password Bawaan */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Auto-Logout Idle Timeout Config */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Auto-Logout Sesi Tidak Aktif (Idle Timeout)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                    Mengeluarkan pengguna secara otomatis jika tidak ada aktivitas di komputer sekretariat agar database jemaat tetap aman.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[5, 15, 30, 60, 0].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    disabled={!canManageUsers}
                    onClick={() => {
                      setIdleTimeoutMinutes(mins);
                      addToast(
                        'success',
                        'Pengaturan Auto-Logout Diperbarui',
                        mins === 0
                          ? 'Auto-logout otomatis dinonaktifkan.'
                          : `Sesi akan terkunci otomatis setelah ${mins} menit tidak aktif.`
                      );
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      idleTimeoutMinutes === mins
                        ? 'bg-amber-500 text-slate-950 font-bold shadow-2xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-60'
                    }`}
                  >
                    {mins === 0 ? 'Nonaktif' : `${mins} Menit`}
                  </button>
                ))}
              </div>
            </div>

            {/* Default Password Security Detector */}
            <div
              className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-xs ${
                usersWithDefaultPasswords.length > 0
                  ? 'bg-rose-50/70 border-rose-200'
                  : 'bg-emerald-50/70 border-emerald-200'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                    usersWithDefaultPasswords.length > 0
                      ? 'bg-rose-100 text-rose-700 border-rose-300'
                      : 'bg-emerald-100 text-emerald-700 border-emerald-300'
                  }`}
                >
                  {usersWithDefaultPasswords.length > 0 ? (
                    <ShieldAlert className="w-4 h-4" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h3
                    className={`text-xs font-bold uppercase tracking-wider ${
                      usersWithDefaultPasswords.length > 0 ? 'text-rose-900' : 'text-emerald-900'
                    }`}
                  >
                    {usersWithDefaultPasswords.length > 0
                      ? `Peringatan Keamanan: ${usersWithDefaultPasswords.length} Akun Masih Memakai Password Bawaan`
                      : 'Keamanan Password Akun Terverifikasi'}
                  </h3>
                  <p
                    className={`text-[11px] mt-0.5 leading-relaxed ${
                      usersWithDefaultPasswords.length > 0 ? 'text-rose-800' : 'text-emerald-800'
                    }`}
                  >
                    {usersWithDefaultPasswords.length > 0
                      ? 'Segera ubah password bawaan (admin123 / phmj123 / 123456) sebelum digunakan di lingkungan produksi.'
                      : 'Seluruh akun pengguna telah mengganti password bawaan sistem.'}
                  </p>
                </div>
              </div>

              {usersWithDefaultPasswords.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {usersWithDefaultPasswords.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      disabled={!canManageUsers}
                      onClick={() => openEditUser(u)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-rose-100 text-rose-800 border border-rose-300 transition-colors disabled:opacity-60"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Ganti: {u.username}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Daftar Akun Pengguna Resmi (Sheet "Users")
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Terdiri dari 1 Super Admin, 2 Admin berbeda (Admin 1 & Admin 2), dan 1 akun PHMJ (Ketua PHMJ / Pendeta & Majelis Jemaat).
                </p>
              </div>
              {canManageUsers && (
                <button
                  onClick={openAddUser}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah User Baru</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px] border-b border-slate-200">
                    <th className="py-3 px-4 font-semibold">ID</th>
                    <th className="py-3 px-4 font-semibold">Username</th>
                    <th className="py-3 px-4 font-semibold">Password</th>
                    <th className="py-3 px-4 font-semibold">Nama Lengkap</th>
                    <th className="py-3 px-4 font-semibold">Role / Hak Akses</th>
                    <th className="py-3 px-4 font-semibold">Keterangan Jabatan</th>
                    <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const isCurrent = currentUser?.id === u.id || currentUser?.username === u.username;
                    const visiblePw = showPasswords[u.id];
                    return (
                      <tr key={u.id} className={`hover:bg-slate-50/80 ${isCurrent ? 'bg-amber-50/40' : ''}`}>
                        <td className="py-3 px-4 font-mono font-bold text-slate-700">{u.id}</td>
                        <td className="py-3 px-4">
                          <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                            {u.username}
                          </span>
                          {isCurrent && (
                            <span className="ml-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                              Aktif
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700">
                          <div className="flex items-center gap-1.5">
                            <span>
                              {u.password
                                ? visiblePw
                                  ? u.password
                                  : '••••••••'
                                : '•••••••• (Terenkripsi)'}
                            </span>
                            {u.password && (
                              <button
                                type="button"
                                onClick={() =>
                                  setShowPasswords((prev) => ({ ...prev, [u.id]: !prev[u.id] }))
                                }
                                className="p-1 text-slate-400 hover:text-slate-700"
                                title="Tampilkan/Sembunyikan Password"
                              >
                                {visiblePw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{u.nama}</td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold text-[11px]">
                            {getRoleIcon(u.role)}
                            <span>{u.role}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs">{u.jabatan}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            {!isCurrent && canManageUsers && (
                              <button
                                onClick={() => switchUserAccount(u.id)}
                                className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
                                title="Masuk sebagai akun ini"
                              >
                                Pakai
                              </button>
                            )}
                            {canManageUsers && (
                              <>
                                <button
                                  onClick={() => openEditUser(u)}
                                  className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50"
                                  title="Edit User"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                {!isCurrent && (
                                  <button
                                    onClick={() => deleteUser(u.id)}
                                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                    title="Hapus User"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Role Permission Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs">
              <div className="flex items-center gap-2 font-bold text-xs text-amber-900">
                <ShieldCheck className="w-4 h-4 text-amber-600" />
                <span>1. Super Admin (superadmin)</span>
              </div>
              <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                Akses penuh: Lihat, Tambah, Edit, Hapus semua data, Kelola 4 User, Export PDF/Excel, serta Reset Semua Data.
              </p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-sky-200 shadow-xs">
              <div className="flex items-center gap-2 font-bold text-xs text-sky-900">
                <UserCheck className="w-4 h-4 text-sky-600" />
                <span>2. Admin 1 & Admin 2 (admin1, admin2)</span>
              </div>
              <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                Dua akun admin terpisah untuk tim Sekretariat: Lihat, Tambah, Edit Jemaat, KK, KTP, Mutasi, Inventaris, Kunjungan & Export. Tidak bisa Hapus atau Reset Data.
              </p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs">
              <div className="flex items-center gap-2 font-bold text-xs text-emerald-900">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                <span>3. PHMJ & Majelis (phmj)</span>
              </div>
              <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                Untuk Pendeta selaku Ketua PHMJ dan seluruh Anggota Majelis Jemaat: Lihat semua data & export laporan, serta tambah/edit Jurnal Kunjungan Pastoral.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DIAGNOSTIK & PERBAIKAN GOOGLE SHEETS */}
      {activeTab === 'sync' && (
        <div className="space-y-5">
          {/* 1-Click Automatic Repair & Old Files/Sheets Migration Banner */}
          <div className="bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-emerald-500/15 border-2 border-amber-500/50 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-xs">
                <Wand2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider bg-amber-500 text-slate-950 px-2 py-0.5 rounded">
                    Otomatis &amp; Anti Salah
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    Perbaiki Folder, Google Sheet (7 Tab), &amp; Pindahkan Berkas/Sheet Lama Otomatis
                  </h3>
                </div>
                <p className="text-xs text-slate-700 mt-1 max-w-2xl leading-relaxed">
                  Memindai Google Drive Anda untuk mencari semua Google Sheet lama, foto, dan berkas lama yang pernah dibuat, menggabungkan datanya tanpa kehilangan baris lama, memperbaiki ke-7 tab/header secara otomatis, lalu memindahkannya ke folder aplikasi yang rapi.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAutoRepairModalOpen(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#0a0a0d] hover:bg-zinc-900 text-amber-300 border border-amber-500/40 flex items-center gap-2 shrink-0 shadow-sm transition-colors"
            >
              <Wand2 className="w-4 h-4 text-amber-400" />
              <span>Jalankan Perbaikan &amp; Migrasi Otomatis</span>
            </button>
          </div>

          {/* Direct 1P Google Workspace OAuth & Sheets Connection Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="bg-gradient-to-r from-[#09090b] via-[#18140c] to-[#0b0b0e] text-white p-5 border-b border-amber-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Sinkronisasi Resmi Google Sheets API</span>
                </div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                  <span>Koneksi Langsung Google Sheets (Akun Google / Resmi)</span>
                </h3>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                  Hubungkan aplikasi langsung ke Google Spreadsheet menggunakan akun Google Anda tanpa perlu menyunting Google Apps Script secara manual.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {googleNeedsAuth || !googleUser ? (
                  <GoogleSignInButton
                    onClick={signInGoogleSheets}
                    disabled={isLoading}
                    label="Sign in with Google"
                  />
                ) : (
                  <div className="flex flex-wrap items-center gap-2 bg-white/10 border border-white/15 rounded-xl px-3 py-2">
                    <div className="text-left">
                      <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Akun Google Terhubung</span>
                      </div>
                      <div className="text-xs font-medium text-white">
                        {googleUser.email || googleUser.displayName || 'Google Account'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={signOutGoogleAccount}
                      disabled={isLoading}
                      className="ml-1 px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/30 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      title="Putuskan Akun Google"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Putuskan Akun</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Spreadsheet Status or Setup Options */}
              {connectedSpreadsheetId ? (
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                        <CheckCircle2 className="w-3 h-3" />
                        Spreadsheet Terhubung
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 truncate">
                        ID: {connectedSpreadsheetId}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 truncate">
                      {connectedSpreadsheetTitle || 'Database Jemaat GPI Getsemani Sorong'}
                    </h4>
                    <a
                      href={getSpreadsheetUrl(connectedSpreadsheetId)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-800 hover:underline"
                    >
                      <span>Buka di Google Sheets</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={refreshSheetHealth}
                      disabled={isLoading || googleNeedsAuth}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                      <span>Periksa Status</span>
                    </button>
                    <button
                      type="button"
                      onClick={syncData}
                      disabled={isLoading || googleNeedsAuth}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Tarik dari Google Sheet</span>
                    </button>
                    <button
                      type="button"
                      onClick={pushToGoogleSheets}
                      disabled={isLoading || googleNeedsAuth}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                    >
                      <UploadCloud className="w-4 h-4" />
                      <span>Kirim Data ke Google Sheet</span>
                    </button>
                    <button
                      type="button"
                      onClick={clearConnectedSpreadsheet}
                      disabled={isLoading}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 flex items-center gap-1.5"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      <span>Ganti / Putuskan Sheet</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-amber-950">
                    <div className="font-bold">Belum Ada Google Spreadsheet Terhubung Langsung</div>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      {googleNeedsAuth || !googleUser
                        ? 'Klik tombol "Sign in with Google" di atas (mis. akun gpigetsemanisorong@gmail.com), lalu buat Spreadsheet baru otomatis atau tempel Link/ID Spreadsheet yang sudah ada.'
                        : 'Akun Google Anda sudah aktif! Buat Spreadsheet baru 7 tab otomatis dalam 1 klik atau tempel link Google Spreadsheet Anda di bawah.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={createNewChurchSpreadsheet}
                    disabled={isLoading || googleNeedsAuth || !googleUser}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 shadow-xs shrink-0 disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Buat Google Spreadsheet Baru Otomatis</span>
                  </button>
                </div>
              )}

              {/* Link / ID Form + Quick Create Button */}
              <form onSubmit={handleConnectSheetInput} className="space-y-2 pt-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Atau Tempel Link / ID Google Sheet yang Sudah Ada:</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={sheetLinkInput}
                    onChange={(e) => setSheetLinkInput(e.target.value)}
                    placeholder="Contoh: https://docs.google.com/spreadsheets/d/1AbC.../edit atau ID Sheet"
                    className="flex-1 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                  />
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="px-4 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-xl shrink-0"
                  >
                    Hubungkan &amp; Cek
                  </button>
                  {connectedSpreadsheetId && (
                    <button
                      type="button"
                      onClick={createNewChurchSpreadsheet}
                      disabled={isLoading || googleNeedsAuth || !googleUser}
                      className="px-3.5 py-2 text-xs font-semibold bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded-xl shrink-0 disabled:opacity-50"
                    >
                      Buat Spreadsheet Baru
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>

          {/* Dedicated Google Drive Folder Card (Foto Jemaat, Foto Inventaris, Berkas) */}
          <GoogleDriveFolderCard />

          {/* Pending Sync Alert & Auto-Sync Control */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                pendingSyncCount > 0 ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-emerald-50 text-emerald-600 border-emerald-200'
              }`}>
                <RefreshCw className="w-4 h-4" />
              </div>
              <div className="text-xs">
                <div className="font-bold text-slate-900">
                  {pendingSyncCount > 0
                    ? `Ada ${pendingSyncCount} Perubahan Lokal Belum Disinkronkan ke Google Sheets`
                    : 'Status Sinkronisasi: Seluruh Data Lokal Terkini'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {connectedSpreadsheetId
                    ? `Mode Auto-Sync (tarik pembaruan baca-saja setiap 5 menit) saat ini ${autoSyncEnabled ? 'Aktif' : 'Nonaktif'}. Pengiriman data keluar selalu meminta konfirmasi.`
                    : `Mode Auto-Sync latar belakang setiap 5 menit saat ini ${autoSyncEnabled ? 'Aktif' : 'Nonaktif'}.`}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAutoSyncEnabled(!autoSyncEnabled);
                  addToast(
                    'info',
                    'Auto-Sync Diperbarui',
                    !autoSyncEnabled
                      ? 'Auto-Sync berkala tiap 5 menit diaktifkan.'
                      : 'Auto-Sync berkala dinonaktifkan.'
                  );
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  autoSyncEnabled
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                }`}
              >
                Auto-Sync: {autoSyncEnabled ? 'ON' : 'OFF'}
              </button>
              {pendingSyncCount > 0 && (
                <button
                  type="button"
                  onClick={pushToGoogleSheets}
                  disabled={isLoading}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950"
                >
                  Kirim Sekarang ({pendingSyncCount})
                </button>
              )}
            </div>
          </div>

          {/* Diagnostic Cards per Sheet */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Hasil Diagnostik 7 Tab Google Sheets (v2.0)
                </h4>
                <span className="text-[11px] text-slate-500">
                  Sumber pemeriksaan saat ini: {connectedSpreadsheetId ? `Google Sheets API (${connectedSpreadsheetTitle || connectedSpreadsheetId})` : 'Endpoint Apps Script (/exec)'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={refreshSheetHealth}
                  disabled={isLoading}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>Periksa Status Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={pushToGoogleSheets}
                  disabled={isLoading}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Kirim {users.length} User &amp; {jemaat.length} Jemaat</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {sheetHealth.length === 0 ? (
                <div className="col-span-full py-6 text-center text-xs text-slate-500">
                  {connectedSpreadsheetId && googleNeedsAuth
                    ? 'Silakan klik "Sign in with Google" terlebih dahulu untuk memeriksa 7 tab pada Spreadsheet Anda.'
                    : 'Klik "Periksa Status Sheet" untuk mengecek kondisi Google Sheets secara langsung.'}
                </div>
              ) : (
                sheetHealth.map((s) => (
                  <div
                    key={s.sheet}
                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                      s.status === 'ok'
                        ? 'bg-emerald-50/60 border-emerald-200'
                        : 'bg-rose-50/70 border-rose-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{s.sheet}</span>
                      {s.status === 'ok' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Siap
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Perlu Perbaikan
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-700 leading-relaxed">{s.message}</p>
                    {SHEET_HEADERS[s.sheet] && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            `hdr-${s.sheet}`,
                            SHEET_HEADERS[s.sheet].join('\t'),
                            `Header Baris 1 Sheet "${s.sheet}"`
                          )
                        }
                        className="w-full py-1.5 px-2.5 rounded-lg bg-white border border-slate-200 hover:border-amber-400 text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1.5 transition-colors"
                      >
                        {copiedId === `hdr-${s.sheet}` ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700">Header Tersalin! Tempel di Sel A1</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-slate-500" />
                            <span>Salin Header Baris 1 ({SHEET_HEADERS[s.sheet].length} kolom)</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Collapsible Legacy Apps Script Fix Guide */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setShowLegacyAppsScript((prev) => !prev)}
              className="w-full p-4 sm:p-5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
            >
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Code className="w-4 h-4 text-amber-600" />
                  <span>Alternatif Tambahan: Integrasi Google Apps Script (/exec) Tanpa Login Google</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Opsional jika ingin memakai URL Web App Apps Script (<code>Code.gs</code> v2.0) sebagai jalur cadangan.
                </p>
              </div>
              <div className="p-1.5 rounded-lg bg-slate-100 text-slate-600 shrink-0">
                {showLegacyAppsScript ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            {showLegacyAppsScript && (
              <div className="p-5 pt-0 border-t border-slate-100 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4">
                  <p className="text-xs text-slate-600">
                    Salin kode <code>Code.gs</code> ini ke editor Apps Script Google Spreadsheet Anda lalu jalankan fungsi <code>setupSemuaSheetDanUser</code> satu kali.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('apps-script', GOOGLE_APPS_SCRIPT_CODE, 'Kode Google Apps Script (Code.gs)')
                    }
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0a0a0d] hover:bg-zinc-900 border border-amber-500/35 text-amber-300 flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    {copiedId === 'apps-script' ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span>Code.gs Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-amber-400" />
                        <span>Salin Code.gs Lengkap</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div>
                    <span className="font-bold text-slate-800 block">Langkah 1</span>
                    <span className="text-slate-600">Buka Google Spreadsheet → Ekstensi → Apps Script → Ganti kode dengan script di atas.</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-800 block">Langkah 2</span>
                    <span className="text-slate-600">Pilih fungsi <code>setupSemuaSheetDanUser</code> lalu klik <strong>Run</strong> (otomatis upgrade 7 sheet termasuk kolom baru &amp; 4 User resmi tanpa menghapus data).</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-800 block">Langkah 3</span>
                    <span className="text-slate-600">Deploy Web App (Who has access: Anyone), lalu tempel URL <code>/exec</code> di bawah ini.</span>
                  </div>
                </div>

                {/* Endpoint URL Config */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-slate-500" />
                    <span>URL Endpoint Google Apps Script (/exec):</span>
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={customApiUrl}
                      onChange={(e) => setCustomApiUrl(e.target.value)}
                      className="flex-1 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                    />
                    <button
                      type="button"
                      onClick={handleSaveApiUrl}
                      className="px-4 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-900 text-white rounded-xl shrink-0"
                    >
                      Simpan URL
                    </button>
                    {customApiUrl !== DEFAULT_API_URL && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomApiUrl(DEFAULT_API_URL);
                          setApiUrl(DEFAULT_API_URL);
                          addToast('info', 'URL Direset', 'Kembali menggunakan URL Apps Script default.');
                        }}
                        className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl shrink-0"
                      >
                        Default
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* JSON Database Backup & Restore Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Download className="w-4 h-4 text-emerald-600" />
                  <span>Cadangan & Pemulihan Arsip Database (Format JSON)</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Unduh seluruh data jemaat, kartu keluarga (NKK), kunjungan pastoral, inventaris, dan mutasi ke perangkat Anda sebagai file arsip lokal berformat JSON, atau pulihkan data dari file cadangan sebelumnya.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleBackupJSON}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Cadangan JSON</span>
                </button>

                <label className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors">
                  <Upload className="w-4 h-4" />
                  <span>Pulihkan Arsip JSON</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleRestoreJSON}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit User Modal */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-[#0a0a0d] border-b border-amber-500/30 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold text-amber-300">
                {editingUser ? `Edit Akun: ${editingUser.username}` : 'Tambah Akun User Baru'}
              </h3>
              <button
                onClick={() => setIsUserModalOpen(false)}
                className="p-1 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Username</label>
                <input
                  type="text"
                  value={formUsername}
                  onChange={(e) => setFormUsername(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-hidden font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Password</label>
                <input
                  type="text"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  required={!editingUser}
                  placeholder={editingUser ? 'Isi password baru atau biarkan sama' : 'Masukkan password'}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-hidden font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Role / Hak Akses</label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                >
                  <option value="Super Admin">Super Admin</option>
                  <option value="Admin / Sekretariat">Admin / Sekretariat</option>
                  <option value="Pendeta / Majelis Jemaat">Pendeta / Majelis Jemaat (PHMJ)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jabatan / Keterangan</label>
                <input
                  type="text"
                  value={formJabatan}
                  onChange={(e) => setFormJabatan(e.target.value)}
                  placeholder="Contoh: Admin Pengelola Data Jemaat"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-medium hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
                >
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

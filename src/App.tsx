/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/Toast';
import { LoginModal } from './components/auth/LoginModal';
import { DualConfirmModal } from './components/DualConfirmModal';
import { DashboardView } from './components/dashboard/DashboardView';
import { DataJemaatView } from './components/jemaat/DataJemaatView';
import { DataKKView } from './components/kk/DataKKView';
import { KartuAnggotaView } from './components/ktp/KartuAnggotaView';
import { StrukturSektorView } from './components/struktur/StrukturSektorView';
import { UnsurKategorialView } from './components/struktur/UnsurKategorialView';
import { KunjunganView } from './components/kunjungan/KunjunganView';
import { InventarisView } from './components/inventaris/InventarisView';
import { MutasiView } from './components/mutasi/MutasiView';
import { RekapitulasiView } from './components/rekap/RekapitulasiView';
import { UsersAndSyncView } from './components/users/UsersAndSyncView';
import { AuditLogView } from './components/audit/AuditLogView';
import { DiakoniaView } from './components/diakonia/DiakoniaView';
import { SheetsPushConfirmModal } from './components/users/SheetsPushConfirmModal';
import { DriveSyncConfirmModal, DriveDeleteConfirmModal } from './components/users/DriveConfirmModals';
import { AutoRepairMigrateModal } from './components/users/AutoRepairMigrateModal';
import { Menu, X, ShieldAlert, Clock, LogOut } from 'lucide-react';

const MainLayout: React.FC = () => {
  const {
    currentUser,
    activeMenu,
    resetAllData,
    idleWarningSeconds,
    resetIdleTimer,
    logout,
  } = useApp();
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleConfirmReset = async () => {
    await resetAllData();
    setIsResetModalOpen(false);
  };

  // When not logged in, display the Login screen exclusively
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#08080a] text-zinc-100 flex flex-col font-sans">
        <LoginModal />
        <ToastContainer />
      </div>
    );
  }

  const renderActiveView = () => {
    switch (activeMenu) {
      case 'dashboard':
        return <DashboardView />;
      case 'kelola-data-jemaat':
        return <DataJemaatView />;
      case 'kelola-data-kk':
        return <DataKKView />;
      case 'kelola-kartu-anggota':
        return <KartuAnggotaView />;
      case 'struktur-sektor':
        return <StrukturSektorView />;
      case 'struktur-kategorial':
        return <UnsurKategorialView />;
      case 'kunjungan':
        return <KunjunganView />;
      case 'inventaris':
        return <InventarisView />;
      case 'mutasi':
        return <MutasiView />;
      case 'rekap-sektor':
        return <RekapitulasiView initialTab="sektor" />;
      case 'rekap-kategorial':
        return <RekapitulasiView initialTab="kategorial" />;
      case 'kelola-users':
        return <UsersAndSyncView />;
      case 'audit-aktivitas':
        return <AuditLogView />;
      case 'diakonia':
        return <DiakoniaView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f4ed] dark:bg-[#08080a] text-zinc-900 dark:text-zinc-100 flex flex-col font-sans transition-colors duration-200">
      <Header />

      <div className="flex-1 flex relative">
        {/* Mobile menu overlay */}
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}

        {/* Sidebar Desktop & Mobile drawer */}
        <div
          className={`fixed inset-y-0 left-0 z-50 transform ${
            mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:relative lg:translate-x-0 transition-transform duration-200 ease-in-out shrink-0`}
        >
          <div className="lg:hidden flex items-center justify-between p-3 bg-[#0a0a0d] border-b border-amber-500/20 text-white">
            <span className="text-xs font-bold text-amber-400">Navigasi Menu Gereja</span>
            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="p-1 rounded text-zinc-400 hover:text-amber-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <Sidebar onOpenResetModal={() => setIsResetModalOpen(true)} />
        </div>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {/* Mobile hamburger toggle button */}
          <div className="lg:hidden mb-4 flex items-center justify-between bg-white dark:bg-[#121216] p-3 rounded-xl border border-amber-900/15 dark:border-amber-500/20 shadow-2xs">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-amber-300"
            >
              <Menu className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <span>Buka Menu Navigasi</span>
            </button>
            <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono capitalize">
              {activeMenu.replace(/-/g, ' ')}
            </span>
          </div>

          {renderActiveView()}
        </main>
      </div>

      {/* Global Toast Container */}
      <ToastContainer />

      {/* Google Sheets Write Confirmation Modal */}
      <SheetsPushConfirmModal />

      {/* Google Drive Batch Upload & Delete Confirmation Modals */}
      <DriveSyncConfirmModal />
      <DriveDeleteConfirmModal />
      <AutoRepairMigrateModal />

      {/* Login Modal (if logged out) */}
      <LoginModal />

      {/* Super Admin Dual Confirmation Reset Modal */}
      <DualConfirmModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        onConfirm={handleConfirmReset}
        title="Kosongkan Seluruh Database Jemaat"
        description="Peringatan Super Admin: Tindakan ini akan menghapus dan mengosongkan seluruh data jemaat, kartu keluarga, kunjungan pastoral, inventaris, mutasi, diakonia, dan log aktivitas di aplikasi (4 akun login default tetap dipertahankan)."
        confirmKeyword="RESET GETSEMANI"
        confirmButtonText="Ya, Kosongkan Semua Data"
        isDestructive={true}
      />

      {/* Auto-Logout Idle Session Countdown Warning Modal */}
      {idleWarningSeconds !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#121216] rounded-2xl max-w-md w-full shadow-2xl border-2 border-amber-500/70 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 bg-[#0a0a0d] border-b border-amber-500/30 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                  Keamanan Sesi Otomatis
                </span>
                <h3 className="text-sm font-bold text-white">
                  Sesi Anda Akan Segera Berakhir
                </h3>
              </div>
            </div>

            <div className="p-6 space-y-4 text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-amber-50 dark:bg-amber-950/40 border-4 border-amber-400 text-amber-700 dark:text-amber-300 font-mono text-2xl font-black">
                {idleWarningSeconds}s
              </div>

              <p className="text-xs sm:text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
                Tidak ada aktivitas terdeteksi pada sistem. Demi keamanan database jemaat, Anda akan otomatis dikeluarkan dalam{' '}
                <strong className="text-amber-600 dark:text-amber-400 font-mono">
                  {idleWarningSeconds} detik
                </strong>.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={resetIdleTimer}
                  className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm transition-colors"
                >
                  <Clock className="w-4 h-4" />
                  <span>Tetap Masuk (Lanjutkan Sesi)</span>
                </button>
                <button
                  type="button"
                  onClick={() => logout(false)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}

import React, { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from 'react';
import {
  User,
  Jemaat,
  KunjunganPastoral,
  Inventaris,
  Mutasi,
  DiakoniaPenyaluran,
  ToastMessage,
  UserRole,
} from '../types';
import {
  loadDatabase,
  saveLocalDatabase,
  syncWithGoogleSheets,
  resetAllDataToSeed,
  postActionToAppsScript,
  checkAllSheetsHealth,
  pushLocalDataToGoogleSheets,
  SheetHealthStatus,
  AppDatabase,
} from '../services/api';
import {
  checkServerAvailable,
  serverLogin,
  serverSwitchUser,
  fetchServerDb,
  saveServerDbSlices,
  serverCreateUser,
  serverUpdateUser,
  serverDeleteUser,
  getServerToken,
  setServerToken,
} from '../services/serverApi';
import { INITIAL_USERS } from '../services/seedData';
import {
  initGoogleSheetsAuth,
  signInWithGoogleSheets,
  signOutGoogleSheets,
  getGoogleAccessToken,
  clearGoogleAccessToken,
} from '../services/googleAuth';
import {
  extractSpreadsheetId,
  getSpreadsheetUrl,
  createChurchSpreadsheet,
  checkSpreadsheetHealthDirect,
  pullFromGoogleSheetsDirect,
  pushToGoogleSheetsDirect,
  repairAndMergeSpreadsheetDirect,
} from '../services/googleSheetsDirect';
import {
  DriveFolderStructure,
  DriveFileEntry,
  DriveCandidateItem,
  ensureChurchDriveFolders,
  listDriveFolderFiles,
  uploadFileToDriveFolder,
  deleteDriveFileById,
  discoverLegacyDriveItems,
  moveDriveFileToFolder,
} from '../services/googleDriveService';
import type { User as FirebaseUser } from 'firebase/auth';
import { AuditLog } from '../components/audit/AuditLogView';

export type ActiveMenu =
  | 'dashboard'
  | 'kelola-data-jemaat'
  | 'kelola-data-kk'
  | 'kelola-kartu-anggota'
  | 'struktur-sektor'
  | 'struktur-kategorial'
  | 'kunjungan'
  | 'inventaris'
  | 'mutasi'
  | 'rekap-sektor'
  | 'rekap-kategorial'
  | 'kelola-users'
  | 'audit-aktivitas'
  | 'diakonia';

export type ThemeMode = 'dark' | 'light';

interface AppContextType {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  currentUser: User | null;
  activeMenu: ActiveMenu;
  setActiveMenu: (menu: ActiveMenu) => void;
  users: User[];
  jemaat: Jemaat[];
  kunjungan: KunjunganPastoral[];
  inventaris: Inventaris[];
  mutasi: Mutasi[];
  diakonia: DiakoniaPenyaluran[];
  auditLogs: AuditLog[];
  addAuditLog: (actionType: AuditLog['actionType'], description: string, overrideUser?: User) => void;
  lastSync: string | null;
  isOnline: boolean;
  isLoading: boolean;
  pendingSyncCount: number;
  autoSyncEnabled: boolean;
  setAutoSyncEnabled: (v: boolean) => void;
  toasts: ToastMessage[];
  addToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message: string) => void;
  removeToast: (id: string) => void;
  login: (username: string, password?: string) => Promise<boolean>;
  switchUserAccount: (targetUserId: string) => Promise<boolean>;
  logout: (isAuto?: boolean) => void;
  idleTimeoutMinutes: number;
  setIdleTimeoutMinutes: (mins: number) => void;
  idleWarningSeconds: number | null;
  resetIdleTimer: () => void;
  isUsingDefaultPassword: boolean;
  usersWithDefaultPasswords: User[];
  syncData: () => Promise<void>;
  resetAllData: () => Promise<boolean>;
  sheetHealth: SheetHealthStatus[];
  refreshSheetHealth: () => Promise<SheetHealthStatus[]>;
  pushToGoogleSheets: () => Promise<boolean>;
  confirmPushModalOpen: boolean;
  setConfirmPushModalOpen: (open: boolean) => void;
  executeDirectPushToGoogleSheets: () => Promise<boolean>;
  restoreDatabase: (imported: Partial<AppDatabase>) => void;

  // 1P Google Workspace OAuth & Direct Google Sheets API
  googleUser: FirebaseUser | null;
  googleNeedsAuth: boolean;
  connectedSpreadsheetId: string;
  connectedSpreadsheetTitle: string;
  setConnectedSpreadsheet: (idOrUrl: string, customTitle?: string) => void;
  clearConnectedSpreadsheet: () => void;
  signInGoogleSheets: () => Promise<boolean>;
  signOutGoogleAccount: () => Promise<void>;
  createNewChurchSpreadsheet: () => Promise<{ spreadsheetId: string; url: string } | null>;
  usersSyncTab: 'users' | 'sync';
  setUsersSyncTab: (tab: 'users' | 'sync') => void;
  openGoogleSheetsSettings: () => void;

  // 1P Google Drive App Folder Integration
  driveFolders: DriveFolderStructure | null;
  driveFiles: {
    jemaat: DriveFileEntry[];
    inventaris: DriveFileEntry[];
    berkas: DriveFileEntry[];
  };
  isDriveLoading: boolean;
  driveSyncConfirmOpen: boolean;
  setDriveSyncConfirmOpen: (open: boolean) => void;
  driveDeleteTarget: DriveFileEntry | null;
  setDriveDeleteTarget: (file: DriveFileEntry | null) => void;
  initializeChurchDriveFolders: () => Promise<DriveFolderStructure | null>;
  refreshDriveFiles: (foldersOverride?: DriveFolderStructure | null) => Promise<void>;
  uploadSingleFileToDrive: (
    category: 'jemaat' | 'inventaris' | 'berkas',
    fileName: string,
    content: Blob | File | string,
    description?: string
  ) => Promise<DriveFileEntry | null>;
  executeBatchSyncToDrive: () => Promise<boolean>;
  executeDeleteDriveFile: () => Promise<boolean>;
  backupJsonArchiveToDrive: () => Promise<DriveFileEntry | null>;
  clearDriveFoldersConfig: () => void;
  autoRepairModalOpen: boolean;
  setAutoRepairModalOpen: (open: boolean) => void;
  scanLegacyGoogleDriveItems: () => Promise<{
    folders: DriveFolderStructure;
    spreadsheets: DriveCandidateItem[];
    files: DriveCandidateItem[];
    legacyFoldersCount: number;
  } | null>;
  executeAutoRepairAndMigration: (params: {
    primarySpreadsheetId: string | 'CREATE_NEW';
    archiveSpreadsheetIds: string[];
    selectedFiles: DriveCandidateItem[];
    uploadLocalPhotos: boolean;
  }) => Promise<{
    primarySpreadsheetId: string;
    primarySpreadsheetTitle: string;
    primarySpreadsheetUrl: string;
    rootFolderUrl: string;
    movedSheetsCount: number;
    movedFilesCount: number;
    uploadedPhotosCount: number;
    createdTabsCount: number;
    rescuedRowsCount: number;
  } | null>;

  // Users actions
  addUser: (data: Omit<User, 'id'>) => Promise<boolean>;
  updateUser: (id: string, data: Partial<User>) => Promise<boolean>;
  deleteUser: (id: string) => Promise<boolean>;

  // Jemaat actions
  addJemaat: (data: Omit<Jemaat, 'id'>) => Promise<boolean>;
  updateJemaat: (id: string, data: Partial<Jemaat>) => Promise<boolean>;
  deleteJemaat: (id: string) => Promise<boolean>;
  importJemaatBulk: (
    records: (Omit<Jemaat, 'id'> & { targetId?: string })[],
    options?: { mode?: 'skip_existing' | 'upsert' }
  ) => Promise<{ added: number; updated: number; skipped: number }>;

  // Kunjungan actions
  addKunjungan: (data: Omit<KunjunganPastoral, 'id'>) => Promise<boolean>;
  updateKunjungan: (id: string, data: Partial<KunjunganPastoral>) => Promise<boolean>;
  deleteKunjungan: (id: string) => Promise<boolean>;

  // Inventaris actions
  addInventaris: (data: Omit<Inventaris, 'id'>) => Promise<boolean>;
  updateInventaris: (id: string, data: Partial<Inventaris>) => Promise<boolean>;
  deleteInventaris: (id: string) => Promise<boolean>;

  // Mutasi actions
  addMutasi: (data: Omit<Mutasi, 'id'>, newNkkForMarriage?: string) => Promise<boolean>;
  deleteMutasi: (id: string) => Promise<boolean>;

  // Diakonia Penyaluran actions
  addDiakoniaPenyaluran: (data: Omit<DiakoniaPenyaluran, 'id'>) => Promise<boolean>;
  deleteDiakoniaPenyaluran: (id: string) => Promise<boolean>;

  // Permissions helpers
  canDelete: boolean;
  canReset: boolean;
  canManageUsers: boolean;
  canEditJemaat: boolean;
  canEditKunjungan: boolean;
  canEditInventaris: boolean;
  canEditMutasi: boolean;

  // Selected entities for quick modal inspection
  selectedNkkForKK: string | null;
  setSelectedNkkForKK: (nkk: string | null) => void;
  selectedJemaatForKtp: Jemaat | null;
  setSelectedJemaatForKtp: (jemaat: Jemaat | null) => void;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const AUTH_USER_KEY = 'gpi_getsemani_auth_user_v1';
const THEME_STORAGE_KEY = 'gpi_getsemani_theme_v1';
const IDLE_TIMEOUT_KEY = 'gpi_getsemani_idle_timeout_min_v1';
const PENDING_SYNC_KEY = 'gpi_getsemani_pending_sync_v1';
const AUTO_SYNC_KEY = 'gpi_getsemani_auto_sync_v1';
const GSHEET_ID_KEY = 'gpi_getsemani_gsheet_id_v1';
const GSHEET_TITLE_KEY = 'gpi_getsemani_gsheet_title_v1';
const GDRIVE_FOLDERS_KEY = 'gpi_getsemani_gdrive_folders_v1';
const DEFAULT_PASSWORDS = ['admin123', 'phmj123', '123456'];

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>('dashboard');

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const setTheme = (t: ThemeMode) => setThemeState(t);
  const toggleTheme = () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [jemaat, setJemaat] = useState<Jemaat[]>([]);
  const [kunjungan, setKunjungan] = useState<KunjunganPastoral[]>([]);
  const [inventaris, setInventaris] = useState<Inventaris[]>([]);
  const [mutasi, setMutasi] = useState<Mutasi[]>([]);
  const [diakonia, setDiakonia] = useState<DiakoniaPenyaluran[]>([]);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [sheetHealth, setSheetHealth] = useState<SheetHealthStatus[]>([]);
  const [confirmPushModalOpen, setConfirmPushModalOpen] = useState<boolean>(false);
  const [usersSyncTab, setUsersSyncTab] = useState<'users' | 'sync'>('users');
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [googleNeedsAuth, setGoogleNeedsAuth] = useState<boolean>(true);
  const [connectedSpreadsheetId, setConnectedSpreadsheetId] = useState<string>(() => {
    try {
      return localStorage.getItem(GSHEET_ID_KEY) || '';
    } catch {
      return '';
    }
  });
  const [connectedSpreadsheetTitle, setConnectedSpreadsheetTitle] = useState<string>(() => {
    try {
      return localStorage.getItem(GSHEET_TITLE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [driveFolders, setDriveFolders] = useState<DriveFolderStructure | null>(() => {
    try {
      const saved = localStorage.getItem(GDRIVE_FOLDERS_KEY);
      return saved ? (JSON.parse(saved) as DriveFolderStructure) : null;
    } catch {
      return null;
    }
  });
  const [driveFiles, setDriveFiles] = useState<{
    jemaat: DriveFileEntry[];
    inventaris: DriveFileEntry[];
    berkas: DriveFileEntry[];
  }>({ jemaat: [], inventaris: [], berkas: [] });
  const [isDriveLoading, setIsDriveLoading] = useState<boolean>(false);
  const [driveSyncConfirmOpen, setDriveSyncConfirmOpen] = useState<boolean>(false);
  const [driveDeleteTarget, setDriveDeleteTarget] = useState<DriveFileEntry | null>(null);
  const [autoRepairModalOpen, setAutoRepairModalOpen] = useState<boolean>(false);
  const [pendingSyncCount, setPendingSyncCountState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(PENDING_SYNC_KEY);
      const num = saved ? parseInt(saved, 10) : 0;
      return isNaN(num) ? 0 : Math.max(0, num);
    } catch {
      return 0;
    }
  });
  const [autoSyncEnabled, setAutoSyncEnabledState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(AUTO_SYNC_KEY);
      return saved === 'false' ? false : true;
    } catch {
      return true;
    }
  });

  const updatePendingSyncCount = useCallback((deltaOrZero: number | 'reset') => {
    setPendingSyncCountState((prev) => {
      const next = deltaOrZero === 'reset' ? 0 : Math.max(0, prev + deltaOrZero);
      try {
        localStorage.setItem(PENDING_SYNC_KEY, String(next));
      } catch {}
      return next;
    });
  }, []);

  const setAutoSyncEnabled = (val: boolean) => {
    setAutoSyncEnabledState(val);
    try {
      localStorage.setItem(AUTO_SYNC_KEY, String(val));
    } catch {}
  };

  const AUDIT_STORAGE_KEY = 'gpi_getsemani_audit_logs_v1';

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    try {
      const saved = localStorage.getItem(AUDIT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((l: AuditLog) => !['log-1', 'log-2', 'log-3'].includes(l.id));
        }
      }
    } catch {}
    return [];
  });

  const addAuditLog = (actionType: AuditLog['actionType'], description: string, overrideUser?: User) => {
    const actor = overrideUser || currentUser;
    const newLog: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      username: actor?.username || 'system',
      nama: actor?.nama || 'Sistem Gereja',
      role: actor?.role || 'System',
      actionType,
      description,
    };
    setAuditLogs((prev) => {
      const updated = [newLog, ...prev];
      try {
        localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // Quietly push Audit Log to shared server & Google Sheets (non-blocking)
    if (getServerToken()) {
      setAuditLogs((latest) => {
        saveServerDbSlices({ auditLogs: latest }).catch(() => {});
        return latest;
      });
    }
    postActionToAppsScript('ADD', 'Audit_Logs', newLog as unknown as Record<string, unknown>).catch(() => {});
  };

  const [selectedNkkForKK, setSelectedNkkForKK] = useState<string | null>(null);
  const [selectedJemaatForKtp, setSelectedJemaatForKtp] = useState<Jemaat | null>(null);
  const [globalSearchQuery, setGlobalSearchQuery] = useState<string>('');

  // Load database on mount & check if shared server API is active
  useEffect(() => {
    const db = loadDatabase();
    setUsers(db.users);
    setJemaat(db.jemaat);
    setKunjungan(db.kunjungan);
    setInventaris(db.inventaris);
    setMutasi(db.mutasi);
    setDiakonia(db.diakonia || []);
    setLastSync(db.lastSync);
    setIsOnline(db.isOnline);

    // Listen to Firebase Auth state for Google Sheets in-memory OAuth token
    const unsubscribeGoogleAuth = initGoogleSheetsAuth(
      (user) => {
        setGoogleUser(user);
        setGoogleNeedsAuth(false);
      },
      (user) => {
        setGoogleUser(user);
        setGoogleNeedsAuth(true);
      }
    );

    let cancelled = false;
    checkServerAvailable().then((serverStatus) => {
      if (cancelled) return;
      if (serverStatus.available) {
        // Shared server active: require fresh token sign-in on reload for security & multi-device consistency
        setCurrentUser(null);
        return;
      }

      // Static/local fallback mode: restore user session if exists
      const savedUser = localStorage.getItem(AUTH_USER_KEY);
      if (savedUser) {
        try {
          const parsed = JSON.parse(savedUser);
          const matched = db.users.find((u) => u.username === parsed.username);
          setCurrentUser(matched || null);
        } catch {
          setCurrentUser(null);
        }
      } else {
        setCurrentUser(null);
      }

      const savedSheetId = localStorage.getItem(GSHEET_ID_KEY);
      if (!savedSheetId) {
        syncWithGoogleSheets({ ...db, auditLogs }).then((res) => {
          if (res.updatedDb) {
            setUsers(res.updatedDb.users);
            setJemaat(res.updatedDb.jemaat);
            setKunjungan(res.updatedDb.kunjungan);
            setInventaris(res.updatedDb.inventaris);
            setMutasi(res.updatedDb.mutasi);
            setDiakonia(res.updatedDb.diakonia || []);
            if (res.updatedDb.auditLogs) {
              setAuditLogs(res.updatedDb.auditLogs);
              try {
                localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(res.updatedDb.auditLogs));
              } catch {}
            }
            setLastSync(res.updatedDb.lastSync);
            setIsOnline(res.updatedDb.isOnline);
          }
        });
      }
    });

    return () => {
      cancelled = true;
      unsubscribeGoogleAuth();
    };
  }, []);

  const addToast = (type: 'success' | 'error' | 'info' | 'warning', title: string, message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const applyServerDbToState = (serverDb: {
    lastSync: string | null;
    users: User[];
    jemaat: Jemaat[];
    kunjungan: KunjunganPastoral[];
    inventaris: Inventaris[];
    mutasi: Mutasi[];
    diakonia: DiakoniaPenyaluran[];
    auditLogs: AuditLog[];
  }) => {
    setUsers(serverDb.users);
    setJemaat(serverDb.jemaat);
    setKunjungan(serverDb.kunjungan);
    setInventaris(serverDb.inventaris);
    setMutasi(serverDb.mutasi);
    setDiakonia(serverDb.diakonia || []);
    setAuditLogs(serverDb.auditLogs || []);
    setLastSync(serverDb.lastSync);
    setIsOnline(true);
    saveLocalDatabase({
      users: serverDb.users,
      jemaat: serverDb.jemaat,
      kunjungan: serverDb.kunjungan,
      inventaris: serverDb.inventaris,
      mutasi: serverDb.mutasi,
      diakonia: serverDb.diakonia || [],
      lastSync: serverDb.lastSync,
    });
    try {
      localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(serverDb.auditLogs || []));
    } catch {}
  };

  const login = async (username: string, password?: string): Promise<boolean> => {
    const cleanUsername = username.trim();
    if (!cleanUsername) {
      addToast('error', 'Login Gagal', 'Username wajib diisi');
      return false;
    }

    if (password !== undefined) {
      const serverRes = await serverLogin(cleanUsername, password);
      if (serverRes.ok) {
        setCurrentUser(serverRes.user);
        const serverDb = await fetchServerDb();
        if (serverDb) {
          const localDb = loadDatabase();
          const hasLocalUsersChanges = localDb.users.some((lu) => {
            const def = INITIAL_USERS.find((iu) => iu.id === lu.id);
            return !def || def.username !== lu.username || def.password !== lu.password || def.nama !== lu.nama;
          });
          const hasLocalRecords =
            localDb.jemaat.length > 0 ||
            localDb.kunjungan.length > 0 ||
            localDb.inventaris.length > 0 ||
            localDb.mutasi.length > 0 ||
            (localDb.diakonia || []).length > 0;

          if (!serverDb.exists && serverRes.user.role === 'Super Admin' && (hasLocalUsersChanges || hasLocalRecords)) {
            const pushed = await saveServerDbSlices({
              users: localDb.users,
              jemaat: localDb.jemaat,
              kunjungan: localDb.kunjungan,
              inventaris: localDb.inventaris,
              mutasi: localDb.mutasi,
              diakonia: localDb.diakonia || [],
              auditLogs,
            });
            const refreshed = await fetchServerDb();
            if (refreshed) {
              applyServerDbToState(refreshed);
            } else if (pushed.users) {
              setUsers(pushed.users);
            }
          } else {
            applyServerDbToState(serverDb);
          }
        }
        addToast('success', 'Login Berhasil', `Selamat datang, ${serverRes.user.nama} (${serverRes.user.role})`);
        addAuditLog('LOGIN', `Berhasil masuk ke sistem sebagai ${serverRes.user.role}`, serverRes.user);
        return true;
      }

      if (!serverRes.unavailable) {
        addToast('error', 'Login Gagal', serverRes.message);
        return false;
      }
    }

    // Static fallback mode (when backend /api is unavailable)
    const lowerUsername = cleanUsername.toLowerCase();
    const found = users.find((u) => {
      if (u.username.trim().toLowerCase() !== lowerUsername) return false;
      if (password === undefined) return true;
      const storedPassword = u.password ?? '';
      return storedPassword === password || storedPassword.trim() === password.trim();
    });
    if (found) {
      setCurrentUser(found);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(found));
      addToast('success', 'Login Berhasil', `Selamat datang, ${found.nama} (${found.role})`);
      addAuditLog('LOGIN', `Berhasil masuk ke sistem sebagai ${found.role}`, found);
      return true;
    }
    addToast('error', 'Login Gagal', 'Username atau password tidak cocok');
    return false;
  };

  const switchUserAccount = async (targetUserId: string): Promise<boolean> => {
    if (getServerToken()) {
      const res = await serverSwitchUser(targetUserId);
      if (res.ok) {
        setCurrentUser(res.user);
        addToast('success', 'Berhasil Beralih Akun', `Sekarang aktif sebagai ${res.user.nama} (${res.user.role})`);
        addAuditLog('LOGIN', `Beralih sesi ke akun ${res.user.username} (${res.user.role})`, res.user);
        return true;
      }
      addToast('error', 'Gagal Beralih Akun', res.message);
      return false;
    }
    const target = users.find((u) => u.id === targetUserId);
    if (!target) return false;
    return login(target.username, target.password);
  };

  const logout = useCallback((isAuto = false) => {
    if (currentUser) {
      addAuditLog(
        'LOGOUT',
        isAuto
          ? `Sesi berakhir otomatis karena tidak ada aktivitas (Auto-Logout)`
          : `Keluar dari sistem secara manual`,
        currentUser
      );
    }
    setServerToken(null);
    setCurrentUser(null);
    setIdleWarningSeconds(null);
    localStorage.removeItem(AUTH_USER_KEY);
    addToast(
      isAuto ? 'warning' : 'info',
      isAuto ? 'Sesi Berakhir Otomatis' : 'Logout',
      isAuto
        ? 'Anda dikeluarkan otomatis demi keamanan karena tidak ada aktivitas.'
        : 'Anda telah keluar dari sistem.'
    );
  }, [currentUser]);

  // Idle session timeout management
  const [idleTimeoutMinutes, setIdleTimeoutMinutesState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(IDLE_TIMEOUT_KEY);
      if (saved !== null) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= 0) return parsed;
      }
    } catch {}
    return 15; // Default 15 minutes for production safety
  });

  const setIdleTimeoutMinutes = (mins: number) => {
    setIdleTimeoutMinutesState(mins);
    try {
      localStorage.setItem(IDLE_TIMEOUT_KEY, String(mins));
    } catch {}
    setIdleWarningSeconds(null);
  };

  const [idleWarningSeconds, setIdleWarningSeconds] = useState<number | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const resetIdleTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    setIdleWarningSeconds(null);
  }, []);

  useEffect(() => {
    if (!currentUser || idleTimeoutMinutes <= 0) {
      setIdleWarningSeconds(null);
      return;
    }

    lastActivityRef.current = Date.now();

    const handleActivity = () => {
      // Only silently reset if not currently showing the 60s countdown modal
      if (Date.now() - lastActivityRef.current < (idleTimeoutMinutes * 60 - 60) * 1000) {
        lastActivityRef.current = Date.now();
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }));

    const interval = setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const limitSec = idleTimeoutMinutes * 60;
      const remainingSec = limitSec - elapsedSec;

      if (remainingSec <= 0) {
        clearInterval(interval);
        logout(true);
      } else if (remainingSec <= 60) {
        setIdleWarningSeconds(remainingSec);
      } else {
        setIdleWarningSeconds(null);
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
      clearInterval(interval);
    };
  }, [currentUser, idleTimeoutMinutes, logout]);

  // Default password detector
  const usersWithDefaultPasswords = users.filter((u) =>
    typeof u.isDefaultPassword === 'boolean'
      ? u.isDefaultPassword
      : DEFAULT_PASSWORDS.includes((u.password || '').trim())
  );
  const isUsingDefaultPassword = currentUser
    ? typeof currentUser.isDefaultPassword === 'boolean'
      ? currentUser.isDefaultPassword
      : DEFAULT_PASSWORDS.includes((currentUser.password || '').trim())
    : false;

  const setConnectedSpreadsheet = (idOrUrl: string, customTitle?: string) => {
    const cleanId = extractSpreadsheetId(idOrUrl);
    setConnectedSpreadsheetId(cleanId);
    try {
      if (cleanId) localStorage.setItem(GSHEET_ID_KEY, cleanId);
      else localStorage.removeItem(GSHEET_ID_KEY);
      if (customTitle !== undefined) {
        setConnectedSpreadsheetTitle(customTitle);
        if (customTitle) localStorage.setItem(GSHEET_TITLE_KEY, customTitle);
        else localStorage.removeItem(GSHEET_TITLE_KEY);
      }
    } catch {}
  };

  const clearConnectedSpreadsheet = () => {
    setConnectedSpreadsheetId('');
    setConnectedSpreadsheetTitle('');
    setSheetHealth([]);
    try {
      localStorage.removeItem(GSHEET_ID_KEY);
      localStorage.removeItem(GSHEET_TITLE_KEY);
    } catch {}
  };

  const openGoogleSheetsSettings = () => {
    setUsersSyncTab('sync');
    setActiveMenu('kelola-users');
  };

  const signInGoogleSheetsHandler = async (): Promise<boolean> => {
    setIsLoading(true);
    try {
      const res = await signInWithGoogleSheets();
      if (res) {
        setGoogleUser(res.user);
        setGoogleNeedsAuth(false);
        addToast(
          'success',
          'Akun Google Terhubung',
          `Terautentikasi sebagai ${res.user.email || res.user.displayName || 'Pengguna Google'}.`
        );
        if (connectedSpreadsheetId) {
          try {
            const check = await checkSpreadsheetHealthDirect(res.accessToken, connectedSpreadsheetId);
            setConnectedSpreadsheetTitle(check.title);
            localStorage.setItem(GSHEET_TITLE_KEY, check.title);
            setSheetHealth(check.health);
          } catch {
            // Keep signed in; user can inspect or pick another spreadsheet
          }
        }
        if (driveFolders) {
          try {
            const [jFiles, iFiles, bFiles] = await Promise.all([
              listDriveFolderFiles(res.accessToken, driveFolders.fotoJemaatFolderId, 'jemaat'),
              listDriveFolderFiles(res.accessToken, driveFolders.fotoInventarisFolderId, 'inventaris'),
              listDriveFolderFiles(res.accessToken, driveFolders.berkasFolderId, 'berkas'),
            ]);
            setDriveFiles({ jemaat: jFiles, inventaris: iFiles, berkas: bFiles });
          } catch {
            // User can refresh manually once Drive scope is consented
          }
        }
        return true;
      }
      return false;
    } catch (err) {
      addToast(
        'error',
        'Gagal Masuk dengan Google',
        err instanceof Error ? err.message : 'Autentikasi Google dibatalkan atau gagal.'
      );
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const signOutGoogleAccount = async () => {
    await signOutGoogleSheets();
    clearGoogleAccessToken();
    setGoogleUser(null);
    setGoogleNeedsAuth(true);
    addToast('info', 'Koneksi Google Diputus', 'Sesi akun Google Sheets telah keluar.');
  };

  const createNewChurchSpreadsheet = async (): Promise<{ spreadsheetId: string; url: string } | null> => {
    const token = getGoogleAccessToken();
    if (!token) {
      setGoogleNeedsAuth(true);
      addToast('warning', 'Perlu Masuk dengan Google', 'Silakan klik "Sign in with Google" terlebih dahulu.');
      return null;
    }
    setIsLoading(true);
    try {
      const created = await createChurchSpreadsheet(token, 'Database Jemaat GPI Getsemani Sorong');
      setConnectedSpreadsheet(created.spreadsheetId, created.title);
      const healthRes = await checkSpreadsheetHealthDirect(token, created.spreadsheetId);
      setSheetHealth(healthRes.health);
      addToast(
        'success',
        'Spreadsheet Baru Dibuat',
        `Spreadsheet "${created.title}" dengan 7 tab siap digunakan! Klik "Kirim Data ke Google Sheets" untuk mengisi data awal.`
      );
      addAuditLog('SINKRON_SHEETS', `Membuat Google Spreadsheet baru: ${created.title} (${created.spreadsheetId})`);
      return { spreadsheetId: created.spreadsheetId, url: created.url };
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        clearGoogleAccessToken();
        setGoogleNeedsAuth(true);
      }
      addToast(
        'error',
        'Gagal Membuat Spreadsheet',
        err instanceof Error ? err.message : 'Pastikan akses Google Sheets telah disetujui.'
      );
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const refreshDriveFiles = async (foldersOverride?: DriveFolderStructure | null) => {
    const token = getGoogleAccessToken();
    const targetFolders = foldersOverride !== undefined ? foldersOverride : driveFolders;
    if (!token || !targetFolders) return;

    setIsDriveLoading(true);
    try {
      const [jemaatFiles, inventarisFiles, berkasFiles] = await Promise.all([
        listDriveFolderFiles(token, targetFolders.fotoJemaatFolderId, 'jemaat'),
        listDriveFolderFiles(token, targetFolders.fotoInventarisFolderId, 'inventaris'),
        listDriveFolderFiles(token, targetFolders.berkasFolderId, 'berkas'),
      ]);
      setDriveFiles({
        jemaat: jemaatFiles,
        inventaris: inventarisFiles,
        berkas: berkasFiles,
      });
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        clearGoogleAccessToken();
        setGoogleNeedsAuth(true);
      } else if (status === 403) {
        addToast(
          'warning',
          'Izin Google Drive Diperlukan',
          'Klik "Sign in with Google" kembali dan pastikan kotak izin Google Drive dicentang.'
        );
      }
    } finally {
      setIsDriveLoading(false);
    }
  };

  const initializeChurchDriveFolders = async (): Promise<DriveFolderStructure | null> => {
    const token = getGoogleAccessToken();
    if (!token) {
      setGoogleNeedsAuth(true);
      addToast('warning', 'Perlu Masuk dengan Google', 'Klik "Sign in with Google" terlebih dahulu untuk membuat folder di Google Drive.');
      return null;
    }
    setIsDriveLoading(true);
    try {
      const structure = await ensureChurchDriveFolders(token, driveFolders);
      setDriveFolders(structure);
      try {
        localStorage.setItem(GDRIVE_FOLDERS_KEY, JSON.stringify(structure));
      } catch {}
      await refreshDriveFiles(structure);
      addToast(
        'success',
        'Folder Google Drive Siap!',
        `Folder "${structure.rootFolderName}" beserta 3 subfolder (Foto Anggota Jemaat, Foto Inventaris Gereja, Berkas & Arsip Gereja) aktif di Google Drive.`
      );
      addAuditLog('SINKRON_SHEETS', `Menyiapkan struktur folder Google Drive: ${structure.rootFolderName}`);
      return structure;
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        clearGoogleAccessToken();
        setGoogleNeedsAuth(true);
      }
      addToast(
        'error',
        'Gagal Menyiapkan Folder Drive',
        err instanceof Error
          ? err.message
          : 'Pastikan Anda telah menyetujui akses Google Drive saat Sign in with Google.'
      );
      return null;
    } finally {
      setIsDriveLoading(false);
    }
  };

  const uploadSingleFileToDrive = async (
    category: 'jemaat' | 'inventaris' | 'berkas',
    fileName: string,
    content: Blob | File | string,
    description?: string
  ): Promise<DriveFileEntry | null> => {
    const token = getGoogleAccessToken();
    if (!token) {
      setGoogleNeedsAuth(true);
      addToast('warning', 'Sesi Google Diperlukan', 'Silakan klik "Sign in with Google" untuk mengunggah ke Google Drive.');
      return null;
    }
    setIsDriveLoading(true);
    try {
      const folders = driveFolders || (await ensureChurchDriveFolders(token, null));
      if (!driveFolders) {
        setDriveFolders(folders);
        try {
          localStorage.setItem(GDRIVE_FOLDERS_KEY, JSON.stringify(folders));
        } catch {}
      }

      const folderId =
        category === 'jemaat'
          ? folders.fotoJemaatFolderId
          : category === 'inventaris'
          ? folders.fotoInventarisFolderId
          : folders.berkasFolderId;

      const uploaded = await uploadFileToDriveFolder(token, {
        folderId,
        fileName,
        content,
        description,
        category,
      });

      await refreshDriveFiles(folders);
      addToast('success', 'Tersimpan di Google Drive', `File "${uploaded.name}" berhasil disimpan di Google Drive.`);
      return uploaded;
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        clearGoogleAccessToken();
        setGoogleNeedsAuth(true);
      }
      addToast(
        'error',
        'Gagal Unggah ke Google Drive',
        err instanceof Error ? err.message : 'Pastikan akses Google Drive telah disetujui.'
      );
      return null;
    } finally {
      setIsDriveLoading(false);
    }
  };

  const backupJsonArchiveToDrive = async (): Promise<DriveFileEntry | null> => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        church: 'GPI Papua Jemaat Getsemani Klasis Sorong',
        users,
        jemaat,
        kunjungan,
        inventaris,
        mutasi,
        diakonia,
      },
      null,
      2
    );
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const fileName = `Backup_Database_Getsemani_${stamp}.json`;
    const uploaded = await uploadSingleFileToDrive(
      'berkas',
      fileName,
      payload,
      'Arsip cadangan database lengkap GPI Getsemani Sorong'
    );
    if (uploaded) {
      addAuditLog('BACKUP_DB', `Mengunggah arsip cadangan JSON ke Google Drive: ${uploaded.name}`);
    }
    return uploaded;
  };

  const executeBatchSyncToDrive = async (): Promise<boolean> => {
    const token = getGoogleAccessToken();
    if (!token) {
      setDriveSyncConfirmOpen(false);
      setGoogleNeedsAuth(true);
      addToast('warning', 'Sesi Google Diperlukan', 'Silakan Sign in with Google terlebih dahulu.');
      return false;
    }
    setIsDriveLoading(true);
    try {
      const folders = await ensureChurchDriveFolders(token, driveFolders);
      setDriveFolders(folders);
      try {
        localStorage.setItem(GDRIVE_FOLDERS_KEY, JSON.stringify(folders));
      } catch {}

      const [existingJemaatFiles, existingInvFiles] = await Promise.all([
        listDriveFolderFiles(token, folders.fotoJemaatFolderId, 'jemaat'),
        listDriveFolderFiles(token, folders.fotoInventarisFolderId, 'inventaris'),
      ]);
      const existingJemaatNames = new Set(existingJemaatFiles.map((f) => f.name));
      const existingInvNames = new Set(existingInvFiles.map((f) => f.name));

      let uploadedCount = 0;

      // Upload Jemaat Pas Foto
      for (const j of jemaat) {
        if (!j.fotoUrl || !j.fotoUrl.startsWith('data:')) continue;
        const safeName = `${j.nama.replace(/[^a-zA-Z0-9 _-]/g, '')}_${j.nik || j.id}.jpg`.trim();
        if (existingJemaatNames.has(safeName)) continue;
        await uploadFileToDriveFolder(token, {
          folderId: folders.fotoJemaatFolderId,
          fileName: safeName,
          content: j.fotoUrl,
          description: `Pas Foto Jemaat: ${j.nama} (NIK: ${j.nik || '-'}, Sektor ${j.sektor})`,
          category: 'jemaat',
        });
        uploadedCount++;
      }

      // Upload Inventaris Photos
      for (const inv of inventaris) {
        if (!inv.fotoBase64 || !inv.fotoBase64.startsWith('data:')) continue;
        const safeName = `${inv.kodeBarang || inv.id}_${inv.namaBarang.replace(/[^a-zA-Z0-9 _-]/g, '')}.jpg`.trim();
        if (existingInvNames.has(safeName)) continue;
        await uploadFileToDriveFolder(token, {
          folderId: folders.fotoInventarisFolderId,
          fileName: safeName,
          content: inv.fotoBase64,
          description: `Foto Inventaris: ${inv.namaBarang} (${inv.kodeBarang}, Lokasi: ${inv.lokasi})`,
          category: 'inventaris',
        });
        uploadedCount++;
      }

      // Also save fresh JSON archive
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      await uploadFileToDriveFolder(token, {
        folderId: folders.berkasFolderId,
        fileName: `Backup_Database_Getsemani_${stamp}.json`,
        content: JSON.stringify({ exportedAt: new Date().toISOString(), users, jemaat, kunjungan, inventaris, mutasi, diakonia }, null, 2),
        description: 'Snapshot cadangan database GPI Getsemani Sorong',
        category: 'berkas',
      });
      uploadedCount++;

      await refreshDriveFiles(folders);
      setDriveSyncConfirmOpen(false);
      addToast(
        'success',
        'Google Drive Tersinkron!',
        `Berhasil mengunggah ${uploadedCount} berkas baru (foto & cadangan database JSON) ke folder Google Drive.`
      );
      addAuditLog('BACKUP_DB', `Menyinkronkan ${uploadedCount} foto & arsip ke folder Google Drive`);
      return true;
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        clearGoogleAccessToken();
        setGoogleNeedsAuth(true);
      }
      addToast(
        'error',
        'Gagal Menyinkronkan ke Google Drive',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah ke Google Drive.'
      );
      return false;
    } finally {
      setIsDriveLoading(false);
    }
  };

  const executeDeleteDriveFile = async (): Promise<boolean> => {
    if (!driveDeleteTarget) return false;
    const token = getGoogleAccessToken();
    if (!token) {
      setDriveDeleteTarget(null);
      setGoogleNeedsAuth(true);
      addToast('warning', 'Sesi Google Diperlukan', 'Silakan Sign in with Google terlebih dahulu.');
      return false;
    }
    setIsDriveLoading(true);
    try {
      await deleteDriveFileById(token, driveDeleteTarget.id);
      const deletedName = driveDeleteTarget.name;
      setDriveDeleteTarget(null);
      await refreshDriveFiles();
      addToast('info', 'File Dihapus dari Drive', `File "${deletedName}" telah dihapus dari Google Drive.`);
      addAuditLog('BACKUP_DB', `Menghapus file "${deletedName}" dari folder Google Drive`);
      return true;
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        clearGoogleAccessToken();
        setGoogleNeedsAuth(true);
      }
      addToast(
        'error',
        'Gagal Menghapus File',
        err instanceof Error ? err.message : 'Gagal menghapus file di Google Drive.'
      );
      return false;
    } finally {
      setIsDriveLoading(false);
    }
  };

  const clearDriveFoldersConfig = () => {
    setDriveFolders(null);
    setDriveFiles({ jemaat: [], inventaris: [], berkas: [] });
    try {
      localStorage.removeItem(GDRIVE_FOLDERS_KEY);
    } catch {}
    addToast('info', 'Koneksi Folder Direset', 'Referensi folder lokal dilepas (folder di Google Drive tetap aman).');
  };

  const scanLegacyGoogleDriveItems = async () => {
    const token = getGoogleAccessToken();
    if (!token) {
      setGoogleNeedsAuth(true);
      addToast('warning', 'Perlu Masuk dengan Google', 'Klik "Sign in with Google" terlebih dahulu.');
      return null;
    }
    setIsDriveLoading(true);
    try {
      const folders = await ensureChurchDriveFolders(token, driveFolders);
      setDriveFolders(folders);
      try {
        localStorage.setItem(GDRIVE_FOLDERS_KEY, JSON.stringify(folders));
      } catch {}

      const discovered = await discoverLegacyDriveItems(token, folders, connectedSpreadsheetId);
      return {
        folders,
        spreadsheets: discovered.spreadsheets,
        files: discovered.files,
        legacyFoldersCount: discovered.legacyFoldersCount,
      };
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401 || status === 403) {
        if (status === 401) clearGoogleAccessToken();
        setGoogleNeedsAuth(true);
      }
      addToast(
        'error',
        'Gagal Memindai Google Drive',
        err instanceof Error
          ? err.message
          : 'Pastikan Anda telah memberikan izin penuh Google Drive dengan klik Sign in with Google.'
      );
      return null;
    } finally {
      setIsDriveLoading(false);
    }
  };

  const executeAutoRepairAndMigration = async (params: {
    primarySpreadsheetId: string | 'CREATE_NEW';
    archiveSpreadsheetIds: string[];
    selectedFiles: DriveCandidateItem[];
    uploadLocalPhotos: boolean;
  }) => {
    const token = getGoogleAccessToken();
    if (!token) {
      setGoogleNeedsAuth(true);
      addToast('warning', 'Sesi Google Diperlukan', 'Silakan Sign in with Google terlebih dahulu.');
      return null;
    }

    setIsLoading(true);
    setIsDriveLoading(true);
    try {
      const folders = await ensureChurchDriveFolders(token, driveFolders);
      setDriveFolders(folders);
      try {
        localStorage.setItem(GDRIVE_FOLDERS_KEY, JSON.stringify(folders));
      } catch {}

      let targetPrimaryId = params.primarySpreadsheetId;
      let movedSheetsCount = 0;

      if (!targetPrimaryId || targetPrimaryId === 'CREATE_NEW') {
        const created = await createChurchSpreadsheet(token, 'Database Jemaat GPI Getsemani Sorong');
        targetPrimaryId = created.spreadsheetId;
      }

      // Move primary spreadsheet into Root Church Folder
      try {
        await moveDriveFileToFolder(token, targetPrimaryId, folders.rootFolderId);
        movedSheetsCount++;
      } catch {
        // Ignore if user does not own parent move rights on shared spreadsheet
      }

      // Merge any old spreadsheet data + repair all 7 tabs + format headers
      const currentDb = { users, jemaat, kunjungan, inventaris, mutasi, diakonia, auditLogs, lastSync, isOnline };
      const repairRes = await repairAndMergeSpreadsheetDirect(
        token,
        targetPrimaryId,
        currentDb,
        params.archiveSpreadsheetIds
      );

      // Update React database state cleanly from merged/repaired result
      setUsers(repairRes.mergedDb.users);
      setJemaat(repairRes.mergedDb.jemaat);
      setKunjungan(repairRes.mergedDb.kunjungan);
      setInventaris(repairRes.mergedDb.inventaris);
      setMutasi(repairRes.mergedDb.mutasi);
      setDiakonia(repairRes.mergedDb.diakonia || []);
      if (repairRes.mergedDb.auditLogs) {
        setAuditLogs(repairRes.mergedDb.auditLogs);
        try {
          localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(repairRes.mergedDb.auditLogs));
        } catch {}
      }
      setLastSync(repairRes.mergedDb.lastSync);
      setIsOnline(true);
      updatePendingSyncCount('reset');
      setConnectedSpreadsheet(targetPrimaryId, repairRes.title);
      if (getServerToken()) {
        await saveServerDbSlices({
          users: repairRes.mergedDb.users,
          jemaat: repairRes.mergedDb.jemaat,
          kunjungan: repairRes.mergedDb.kunjungan,
          inventaris: repairRes.mergedDb.inventaris,
          mutasi: repairRes.mergedDb.mutasi,
          diakonia: repairRes.mergedDb.diakonia || [],
          auditLogs: repairRes.mergedDb.auditLogs || [],
        });
      }

      // Refresh sheet diagnostics immediately
      try {
        const healthCheck = await checkSpreadsheetHealthDirect(token, targetPrimaryId);
        setSheetHealth(healthCheck.health);
      } catch {}

      // Move older legacy Spreadsheets to "Berkas & Arsip Gereja"
      for (const oldSheetId of params.archiveSpreadsheetIds) {
        if (oldSheetId === targetPrimaryId) continue;
        try {
          await moveDriveFileToFolder(token, oldSheetId, folders.berkasFolderId);
          movedSheetsCount++;
        } catch {
          // Continue moving remaining files safely
        }
      }

      // Move selected old Drive files/photos into organized subfolders
      let movedFilesCount = 0;
      for (const item of params.selectedFiles) {
        const destFolderId =
          item.suggestedTarget === 'jemaat'
            ? folders.fotoJemaatFolderId
            : item.suggestedTarget === 'inventaris'
            ? folders.fotoInventarisFolderId
            : folders.berkasFolderId;
        try {
          await moveDriveFileToFolder(token, item.id, destFolderId, item.parents);
          movedFilesCount++;
        } catch {
          // Continue moving remaining items safely
        }
      }

      // Optionally archive local Pas Foto Jemaat, Foto Inventaris, & JSON snapshot
      let uploadedPhotosCount = 0;
      if (params.uploadLocalPhotos) {
        const [existingJemaatFiles, existingInvFiles] = await Promise.all([
          listDriveFolderFiles(token, folders.fotoJemaatFolderId, 'jemaat'),
          listDriveFolderFiles(token, folders.fotoInventarisFolderId, 'inventaris'),
        ]);
        const existingJemaatNames = new Set(existingJemaatFiles.map((f) => f.name));
        const existingInvNames = new Set(existingInvFiles.map((f) => f.name));

        for (const j of repairRes.mergedDb.jemaat) {
          if (!j.fotoUrl || !j.fotoUrl.startsWith('data:')) continue;
          const safeName = `${j.nama.replace(/[^a-zA-Z0-9 _-]/g, '')}_${j.nik || j.id}.jpg`.trim();
          if (existingJemaatNames.has(safeName)) continue;
          await uploadFileToDriveFolder(token, {
            folderId: folders.fotoJemaatFolderId,
            fileName: safeName,
            content: j.fotoUrl,
            description: `Pas Foto Jemaat: ${j.nama} (NIK: ${j.nik || '-'})`,
            category: 'jemaat',
          });
          uploadedPhotosCount++;
        }

        for (const inv of repairRes.mergedDb.inventaris) {
          if (!inv.fotoBase64 || !inv.fotoBase64.startsWith('data:')) continue;
          const safeName = `${inv.kodeBarang || inv.id}_${inv.namaBarang.replace(/[^a-zA-Z0-9 _-]/g, '')}.jpg`.trim();
          if (existingInvNames.has(safeName)) continue;
          await uploadFileToDriveFolder(token, {
            folderId: folders.fotoInventarisFolderId,
            fileName: safeName,
            content: inv.fotoBase64,
            description: `Foto Inventaris: ${inv.namaBarang} (${inv.kodeBarang})`,
            category: 'inventaris',
          });
          uploadedPhotosCount++;
        }

        const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
        await uploadFileToDriveFolder(token, {
          folderId: folders.berkasFolderId,
          fileName: `Backup_Database_Getsemani_${stamp}.json`,
          content: JSON.stringify(repairRes.mergedDb, null, 2),
          description: 'Backup otomatis pasca perbaikan & migrasi Drive + Sheets',
          category: 'berkas',
        });
      }

      await refreshDriveFiles(folders);

      addAuditLog(
        'SINKRON_SHEETS',
        `Perbaikan & migrasi otomatis Drive/Sheets: ${movedSheetsCount} sheet, ${movedFilesCount} file dipindah, ${uploadedPhotosCount} foto diarsipkan`
      );
      addToast(
        'success',
        'Perbaikan & Migrasi Selesai!',
        `Spreadsheet "${repairRes.title}" (7 tab) & Folder Google Drive telah ditata rapi otomatis.`
      );

      return {
        primarySpreadsheetId: targetPrimaryId,
        primarySpreadsheetTitle: repairRes.title,
        primarySpreadsheetUrl: getSpreadsheetUrl(targetPrimaryId),
        rootFolderUrl: folders.rootFolderUrl,
        movedSheetsCount,
        movedFilesCount,
        uploadedPhotosCount,
        createdTabsCount: repairRes.createdTabs.length,
        rescuedRowsCount: repairRes.rescuedRemoteRows,
      };
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401 || status === 403) {
        if (status === 401) clearGoogleAccessToken();
        setGoogleNeedsAuth(true);
      }
      addToast(
        'error',
        'Gagal Memperbaiki & Memindahkan',
        err instanceof Error ? err.message : 'Pastikan akses Google Drive & Sheets telah disetujui.'
      );
      return null;
    } finally {
      setIsLoading(false);
      setIsDriveLoading(false);
    }
  };

  const syncData = async () => {
    setIsLoading(true);
    try {
      const currentDb = { users, jemaat, kunjungan, inventaris, mutasi, diakonia, auditLogs, lastSync, isOnline };
      const token = getGoogleAccessToken();

      if (connectedSpreadsheetId && token) {
        try {
          const directRes = await pullFromGoogleSheetsDirect(token, connectedSpreadsheetId, currentDb);
          setConnectedSpreadsheetTitle(directRes.title);
          localStorage.setItem(GSHEET_TITLE_KEY, directRes.title);
          setUsers(directRes.updatedDb.users);
          setJemaat(directRes.updatedDb.jemaat);
          setKunjungan(directRes.updatedDb.kunjungan);
          setInventaris(directRes.updatedDb.inventaris);
          setMutasi(directRes.updatedDb.mutasi);
          setDiakonia(directRes.updatedDb.diakonia || []);
          if (directRes.updatedDb.auditLogs) {
            setAuditLogs(directRes.updatedDb.auditLogs);
            try {
              localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(directRes.updatedDb.auditLogs));
            } catch {}
          }
          setLastSync(directRes.updatedDb.lastSync);
          setIsOnline(true);
          if (getServerToken()) {
            await saveServerDbSlices({
              users: directRes.updatedDb.users,
              jemaat: directRes.updatedDb.jemaat,
              kunjungan: directRes.updatedDb.kunjungan,
              inventaris: directRes.updatedDb.inventaris,
              mutasi: directRes.updatedDb.mutasi,
              diakonia: directRes.updatedDb.diakonia || [],
              auditLogs: directRes.updatedDb.auditLogs || [],
            });
          }
          addToast(directRes.success ? 'success' : 'warning', 'Sinkronisasi Google Sheets', directRes.message);
          return;
        } catch (err: unknown) {
          const status = (err as { status?: number })?.status;
          if (status === 401) {
            clearGoogleAccessToken();
            setGoogleNeedsAuth(true);
            addToast('warning', 'Sesi Google Berakhir', 'Silakan klik "Sign in with Google" kembali untuk membaca Google Sheets.');
            return;
          }
          addToast(
            'error',
            'Gagal Membaca Google Sheets',
            err instanceof Error ? err.message : 'Periksa ID/Link Spreadsheet dan hak akses.'
          );
          return;
        }
      } else if (connectedSpreadsheetId && !token) {
        setGoogleNeedsAuth(true);
        addToast('info', 'Login Google Diperlukan', 'Buka menu User & Google Sheets dan klik "Sign in with Google" untuk menyinkronkan Spreadsheet Anda.');
        openGoogleSheetsSettings();
        return;
      }

      // Fallback: Legacy Apps Script URL sync
      const res = await syncWithGoogleSheets(currentDb);
      if (res.updatedDb) {
        setUsers(res.updatedDb.users);
        setJemaat(res.updatedDb.jemaat);
        setKunjungan(res.updatedDb.kunjungan);
        setInventaris(res.updatedDb.inventaris);
        setMutasi(res.updatedDb.mutasi);
        setDiakonia(res.updatedDb.diakonia || []);
        if (res.updatedDb.auditLogs) {
          setAuditLogs(res.updatedDb.auditLogs);
          try {
            localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(res.updatedDb.auditLogs));
          } catch {}
        }
        setLastSync(res.updatedDb.lastSync);
        setIsOnline(res.updatedDb.isOnline);
      }
      addToast(res.success ? 'success' : 'warning', 'Sinkronisasi Sheets', res.message);
    } catch {
      addToast('error', 'Gagal Sinkron', 'Terjadi kesalahan saat sinkronisasi Google Sheets');
    } finally {
      setIsLoading(false);
    }
  };

  // Quiet background auto-sync every 5 minutes (read-only refresh; never silently mutates Workspace Sheets without confirmation)
  useEffect(() => {
    if (!currentUser || !autoSyncEnabled) return;
    const timer = setInterval(async () => {
      const currentDb = { users, jemaat, kunjungan, inventaris, mutasi, diakonia, auditLogs, lastSync, isOnline };
      const token = getGoogleAccessToken();
      if (connectedSpreadsheetId && token) {
        // Quietly pull read-only updates if no pending local edits
        if (pendingSyncCount === 0) {
          const directRes = await pullFromGoogleSheetsDirect(token, connectedSpreadsheetId, currentDb).catch(() => null);
          if (directRes?.updatedDb) {
            setLastSync(directRes.updatedDb.lastSync);
            setIsOnline(true);
          }
        }
        return;
      }
      if (!connectedSpreadsheetId) {
        if (pendingSyncCount > 0) {
          const pushRes = await pushLocalDataToGoogleSheets(currentDb);
          if (pushRes.errors.length === 0) {
            updatePendingSyncCount('reset');
          }
        }
        const res = await syncWithGoogleSheets(currentDb);
        if (res.updatedDb && res.success) {
          setLastSync(res.updatedDb.lastSync);
          setIsOnline(res.updatedDb.isOnline);
        }
      }
    }, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [currentUser, autoSyncEnabled, pendingSyncCount, connectedSpreadsheetId, users, jemaat, kunjungan, inventaris, mutasi, diakonia]);

  const refreshSheetHealth = async (): Promise<SheetHealthStatus[]> => {
    setIsLoading(true);
    try {
      const token = getGoogleAccessToken();
      if (connectedSpreadsheetId && token) {
        try {
          const directHealth = await checkSpreadsheetHealthDirect(token, connectedSpreadsheetId);
          setConnectedSpreadsheetTitle(directHealth.title);
          localStorage.setItem(GSHEET_TITLE_KEY, directHealth.title);
          setSheetHealth(directHealth.health);
          return directHealth.health;
        } catch (err: unknown) {
          const status = (err as { status?: number })?.status;
          if (status === 401) {
            clearGoogleAccessToken();
            setGoogleNeedsAuth(true);
          }
          addToast(
            'error',
            'Gagal Memeriksa Google Sheet',
            err instanceof Error ? err.message : 'Pastikan Spreadsheet ID valid dan Anda telah masuk dengan akun Google.'
          );
          return [];
        }
      }
      const health = await checkAllSheetsHealth();
      setSheetHealth(health);
      return health;
    } finally {
      setIsLoading(false);
    }
  };

  // Opens mandatory confirmation dialog when using Direct Google Sheets API before mutating user's spreadsheet
  const pushToGoogleSheets = async (): Promise<boolean> => {
    const token = getGoogleAccessToken();
    if (connectedSpreadsheetId) {
      if (!token) {
        setGoogleNeedsAuth(true);
        addToast('info', 'Login Google Diperlukan', 'Silakan klik "Sign in with Google" terlebih dahulu.');
        openGoogleSheetsSettings();
        return false;
      }
      setConfirmPushModalOpen(true);
      return false;
    }

    // Fallback: Apps Script push
    setIsLoading(true);
    try {
      const currentDb = { users, jemaat, kunjungan, inventaris, mutasi, diakonia, auditLogs, lastSync, isOnline };
      const res = await pushLocalDataToGoogleSheets(currentDb);
      const totalPushed = Object.values(res.pushedCounts).reduce((a, b) => a + b, 0);
      await refreshSheetHealth();

      if (res.errors.length === 0) {
        updatePendingSyncCount('reset');
        const now = new Date().toISOString();
        setLastSync(now);
        saveLocalDatabase({ lastSync: now });
        addToast(
          'success',
          'Kirim Data Berhasil',
          totalPushed > 0
            ? `Berhasil mengunggah ${totalPushed} data baru (Jemaat: ${res.pushedCounts.Jemaat}, Diakonia: ${res.pushedCounts.Diakonia_Penyaluran}, Log: ${res.pushedCounts.Audit_Logs}) ke Google Sheets.`
            : 'Semua data lokal sudah sinkron dengan Google Sheets.'
        );
        addAuditLog('SINKRON_SHEETS', `Menyinkronkan & mengunggah ${totalPushed} data ke Google Sheets`);
        return true;
      } else {
        addToast(
          'warning',
          'Sebagian Sheet Perlu Perbaikan Header',
          res.errors[0]
        );
        return false;
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Executes Direct Google Sheets API batch update ONLY after explicit confirmation modal approval
  const executeDirectPushToGoogleSheets = async (): Promise<boolean> => {
    const token = getGoogleAccessToken();
    if (!token || !connectedSpreadsheetId) {
      setConfirmPushModalOpen(false);
      setGoogleNeedsAuth(true);
      addToast('warning', 'Sesi Google Diperlukan', 'Silakan Sign in with Google terlebih dahulu.');
      return false;
    }

    setIsLoading(true);
    try {
      const currentDb = { users, jemaat, kunjungan, inventaris, mutasi, diakonia, auditLogs, lastSync, isOnline };
      const res = await pushToGoogleSheetsDirect(token, connectedSpreadsheetId, currentDb);
      setConfirmPushModalOpen(false);
      updatePendingSyncCount('reset');
      const now = new Date().toISOString();
      setLastSync(now);
      setConnectedSpreadsheetTitle(res.title);
      localStorage.setItem(GSHEET_TITLE_KEY, res.title);
      saveLocalDatabase({ lastSync: now });
      await refreshSheetHealth();

      const totalRows = Object.values(res.pushedCounts).reduce((a, b) => a + b, 0);
      addToast(
        'success',
        'Google Sheets Tersinkron!',
        `Berhasil memperbarui 7 tab di "${res.title}" (${totalRows} total baris data).`
      );
      addAuditLog(
        'SINKRON_SHEETS',
        `Mengirim & menyinkronkan ${totalRows} data ke Google Spreadsheet "${res.title}"`
      );
      return true;
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        clearGoogleAccessToken();
        setGoogleNeedsAuth(true);
      }
      addToast(
        'error',
        'Gagal Memperbarui Google Sheets',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menulis ke Google Sheets.'
      );
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const resetAllData = async (): Promise<boolean> => {
    if (currentUser?.role !== 'Super Admin') {
      addToast('error', 'Akses Ditolak', 'Hanya Super Admin yang berhak mereset database.');
      return false;
    }
    setIsLoading(true);
    const res = await resetAllDataToSeed();
    if (res.success) {
      const db = loadDatabase();
      setUsers(db.users);
      setJemaat(db.jemaat);
      setKunjungan(db.kunjungan);
      setInventaris(db.inventaris);
      setMutasi(db.mutasi);
      setDiakonia(db.diakonia || []);
      setAuditLogs([]);
      setLastSync(db.lastSync);
      updatePendingSyncCount('reset');
      if (getServerToken()) {
        await saveServerDbSlices({ reset: true });
      }
      addToast('success', 'Reset Berhasil', res.message);
      setIsLoading(false);
      return true;
    } else {
      addToast('error', 'Reset Gagal', res.message);
      setIsLoading(false);
      return false;
    }
  };

  const restoreDatabase = (imported: Partial<AppDatabase>) => {
    if (currentUser?.role !== 'Super Admin') {
      addToast('error', 'Akses Ditolak', 'Hanya Super Admin yang berhak memulihkan arsip database.');
      return;
    }
    const db = loadDatabase();
    const newUsers = imported.users || db.users;
    const newJemaat = imported.jemaat || db.jemaat;
    const newKunjungan = imported.kunjungan || db.kunjungan;
    const newInventaris = imported.inventaris || db.inventaris;
    const newMutasi = imported.mutasi || db.mutasi;
    const newDiakonia = imported.diakonia || db.diakonia || [];

    setUsers(newUsers);
    setJemaat(newJemaat);
    setKunjungan(newKunjungan);
    setInventaris(newInventaris);
    setMutasi(newMutasi);
    setDiakonia(newDiakonia);

    saveLocalDatabase({
      users: newUsers,
      jemaat: newJemaat,
      kunjungan: newKunjungan,
      inventaris: newInventaris,
      mutasi: newMutasi,
      diakonia: newDiakonia,
      lastSync: new Date().toISOString(),
    });
    if (getServerToken()) {
      saveServerDbSlices({
        users: newUsers,
        jemaat: newJemaat,
        kunjungan: newKunjungan,
        inventaris: newInventaris,
        mutasi: newMutasi,
        diakonia: newDiakonia,
      }).catch(() => {});
    }
    updatePendingSyncCount(1);

    addToast(
      'success',
      'Pemulihan Arsip Berhasil',
      `Berhasil memulihkan ${newJemaat.length} data jemaat, ${newKunjungan.length} kunjungan, dan ${newInventaris.length} inventaris dari arsip JSON.`
    );
    addAuditLog('RESTORE_DB', `Memulihkan arsip database JSON (${newJemaat.length} jemaat, ${newKunjungan.length} kunjungan)`);
  };

  // RBAC Permission gates
  const userRole: UserRole = currentUser?.role || 'Pendeta / Majelis Jemaat';
  const canDelete = userRole === 'Super Admin';
  const canReset = userRole === 'Super Admin';
  const canManageUsers = userRole === 'Super Admin';
  const canEditJemaat = userRole === 'Super Admin' || userRole === 'Admin / Sekretariat';
  const canEditKunjungan = true; // All roles (Pendeta/Majelis, Admin, Super Admin) can manage pastoral visits
  const canEditInventaris = userRole === 'Super Admin' || userRole === 'Admin / Sekretariat';
  const canEditMutasi = userRole === 'Super Admin' || userRole === 'Admin / Sekretariat';

  // USERS CRUD
  const addUser = async (data: Omit<User, 'id'>): Promise<boolean> => {
    if (!canManageUsers) {
      addToast('error', 'Akses Ditolak', 'Hanya Super Admin yang dapat mengelola akun user.');
      return false;
    }
    if (users.some((u) => u.username.trim().toLowerCase() === data.username.toLowerCase().trim())) {
      addToast('error', 'Username Sudah Ada', `Username "${data.username}" sudah digunakan.`);
      return false;
    }

    if (getServerToken()) {
      const sRes = await serverCreateUser(data);
      if (!sRes.ok || !sRes.users || !sRes.user) {
        addToast('error', 'Gagal Menambah User', sRes.error || 'Terjadi kesalahan di server.');
        return false;
      }
      setUsers(sRes.users);
      saveLocalDatabase({ users: sRes.users });
      if (connectedSpreadsheetId) updatePendingSyncCount(1);
      addToast(
        'success',
        'Akun User Disimpan ke Server',
        `Akun "${sRes.user.username}" sudah aktif dan dapat langsung dipakai login dari perangkat lain.`
      );
      return true;
    }

    const newId = `USR-0${users.length + 1}`;
    const newRecord: User = { ...data, id: newId };
    const updated = [...users, newRecord];
    setUsers(updated);
    saveLocalDatabase({ users: updated });
    if (connectedSpreadsheetId) {
      updatePendingSyncCount(1);
      addToast(
        'info',
        'User Disimpan Lokal',
        `Akun "${newRecord.username}" disimpan di browser ini. Klik "Kirim" ke Google Sheets agar berlaku di perangkat lain.`
      );
      return true;
    }
    const remoteRes = await postActionToAppsScript('ADD', 'Users', newRecord);
    if (remoteRes.success) {
      addToast('success', 'User Tersimpan', `Akun "${newRecord.username}" tersinkron ke sheet Users.`);
    } else {
      updatePendingSyncCount(1);
      addToast('warning', 'Disimpan Lokal (Perlu Sinkron Sheets)', `Akun "${newRecord.username}" baru tersimpan di browser ini.`);
    }
    return true;
  };

  const updateUser = async (id: string, data: Partial<User>): Promise<boolean> => {
    if (!canManageUsers) {
      addToast('error', 'Akses Ditolak', 'Hanya Super Admin yang dapat mengubah akun user.');
      return false;
    }

    if (getServerToken()) {
      const sRes = await serverUpdateUser(id, data);
      if (!sRes.ok || !sRes.users) {
        addToast('error', 'Gagal Memperbarui User', sRes.error || 'Terjadi kesalahan di server.');
        return false;
      }
      setUsers(sRes.users);
      saveLocalDatabase({ users: sRes.users });
      const updatedCurrent = sRes.users.find((u) => u.id === id);
      if (currentUser?.id === id && updatedCurrent) {
        setCurrentUser(updatedCurrent);
      }
      if (connectedSpreadsheetId) updatePendingSyncCount(1);
      addToast(
        'success',
        'Akun User Diperbarui di Server',
        `Akun "${updatedCurrent?.username || ''}" diperbarui dan langsung berlaku di semua perangkat (PC, Tablet, HP).`
      );
      return true;
    }

    const updated = users.map((u) => (u.id === id ? { ...u, ...data } : u));
    setUsers(updated);
    saveLocalDatabase({ users: updated });
    const target = updated.find((u) => u.id === id);
    if (currentUser?.id === id && target) {
      setCurrentUser(target);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(target));
    }
    if (connectedSpreadsheetId) {
      updatePendingSyncCount(1);
      addToast(
        'info',
        'User Diperbarui Lokal',
        `Akun "${target?.username}" diperbarui di browser ini. Klik "Kirim" ke Google Sheets agar berlaku di perangkat/domain lain.`
      );
      return true;
    }
    const remoteRes = await postActionToAppsScript('UPDATE', 'Users', target);
    if (remoteRes.success) {
      addToast('success', 'User Diperbarui', `Akun "${target?.username}" diperbarui di Google Sheets.`);
    } else {
      updatePendingSyncCount(1);
      addToast(
        'warning',
        'User Diperbarui Lokal',
        `Akun "${target?.username}" diperbarui di browser ini (belum tersinkron ke Google Sheets).`
      );
    }
    return true;
  };

  const deleteUser = async (id: string): Promise<boolean> => {
    if (!canManageUsers) {
      addToast('error', 'Akses Ditolak', 'Hanya Super Admin yang dapat menghapus akun user.');
      return false;
    }
    const target = users.find((u) => u.id === id);
    if (target?.id === currentUser?.id) {
      addToast('error', 'Tidak Diizinkan', 'Tidak dapat menghapus akun yang sedang aktif login.');
      return false;
    }

    if (getServerToken()) {
      const sRes = await serverDeleteUser(id);
      if (!sRes.ok || !sRes.users) {
        addToast('error', 'Gagal Menghapus User', sRes.error || 'Terjadi kesalahan di server.');
        return false;
      }
      setUsers(sRes.users);
      saveLocalDatabase({ users: sRes.users });
      if (connectedSpreadsheetId) updatePendingSyncCount(1);
      addToast('info', 'User Dihapus', `Akun "${target?.username}" telah dihapus dari server.`);
      return true;
    }

    const updated = users.filter((u) => u.id !== id);
    setUsers(updated);
    saveLocalDatabase({ users: updated });
    if (connectedSpreadsheetId) {
      updatePendingSyncCount(1);
    } else {
      const remoteRes = await postActionToAppsScript('DELETE', 'Users', { id, ID_User: id, Username: target?.username });
      if (!remoteRes.success) updatePendingSyncCount(1);
    }
    addToast('info', 'User Dihapus', `Akun "${target?.username}" telah dihapus.`);
    return true;
  };

  // JEMAAT CRUD
  const addJemaat = async (data: Omit<Jemaat, 'id'>): Promise<boolean> => {
    if (!canEditJemaat) {
      addToast('error', 'Akses Terbatas', 'Role Anda tidak memiliki izin menambah data jemaat.');
      return false;
    }
    const newId = `jem-${Date.now()}`;
    const newRecord: Jemaat = {
      ...data,
      id: newId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const updated = [newRecord, ...jemaat];
    setJemaat(updated);
    saveLocalDatabase({ jemaat: updated });
    if (getServerToken()) {
      await saveServerDbSlices({ jemaat: updated });
    }
    const remoteRes = await postActionToAppsScript('ADD', 'Jemaat', newRecord);
    if (remoteRes.success) {
      addToast('success', 'Data Disimpan & Tersinkron', `Anggota ${newRecord.nama} berhasil disimpan.`);
    } else if (getServerToken()) {
      updatePendingSyncCount(1);
      addToast('success', 'Data Disimpan di Server', `Anggota ${newRecord.nama} tersimpan di server gereja.`);
    } else {
      updatePendingSyncCount(1);
      addToast('warning', 'Disimpan Lokal (Periksa Sheet Jemaat)', `${newRecord.nama} tersimpan di aplikasi, namun Google Sheet merespon: ${remoteRes.message}`);
    }
    addAuditLog('TAMBAH_JEMAAT', `Menambahkan data jemaat baru: ${newRecord.nama} (Sektor ${newRecord.sektor}, NIK: ${newRecord.nik || '-'})`);
    return true;
  };

  const updateJemaat = async (id: string, data: Partial<Jemaat>): Promise<boolean> => {
    if (!canEditJemaat) {
      addToast('error', 'Akses Terbatas', 'Role Anda tidak memiliki izin mengubah data jemaat.');
      return false;
    }
    const updated = jemaat.map((j) =>
      j.id === id ? { ...j, ...data, updatedAt: new Date().toISOString() } : j
    );
    setJemaat(updated);
    saveLocalDatabase({ jemaat: updated });
    if (getServerToken()) {
      await saveServerDbSlices({ jemaat: updated });
    }
    const updatedTarget = updated.find((j) => j.id === id);
    const remoteRes = await postActionToAppsScript('UPDATE', 'Jemaat', updatedTarget);
    if (remoteRes.success) {
      addToast('success', 'Data Diperbarui', 'Perubahan biodata jemaat berhasil disimpan.');
    } else if (getServerToken()) {
      updatePendingSyncCount(1);
      addToast('success', 'Data Diperbarui di Server', 'Perubahan biodata tersimpan di server gereja.');
    } else {
      updatePendingSyncCount(1);
      addToast('success', 'Data Diperbarui Lokal', 'Perubahan biodata disimpan di aplikasi.');
    }
    addAuditLog('EDIT_JEMAAT', `Memperbarui data jemaat: ${updatedTarget?.nama || id} (NIK: ${updatedTarget?.nik || '-'})`);
    return true;
  };

  const deleteJemaat = async (id: string): Promise<boolean> => {
    if (!canDelete) {
      addToast('error', 'Akses Ditolak', 'Hanya Super Admin yang diizinkan menghapus data jemaat.');
      return false;
    }
    const target = jemaat.find((j) => j.id === id);
    const updated = jemaat.filter((j) => j.id !== id);
    setJemaat(updated);
    saveLocalDatabase({ jemaat: updated });
    if (getServerToken()) {
      await saveServerDbSlices({ jemaat: updated });
    }
    await postActionToAppsScript('DELETE', 'Jemaat', { id, ID: id, nik: target?.nik, NIK: target?.nik });
    addToast('info', 'Data Dihapus', `Data jemaat ${target?.nama || ''} telah dihapus.`);
    addAuditLog('HAPUS_JEMAAT', `Menghapus data jemaat: ${target?.nama || id} (NIK: ${target?.nik || '-'})`);
    return true;
  };

  const importJemaatBulk = async (
    records: (Omit<Jemaat, 'id'> & { targetId?: string })[],
    options?: { mode?: 'skip_existing' | 'upsert' }
  ): Promise<{ added: number; updated: number; skipped: number }> => {
    const mode = options?.mode || 'skip_existing';
    if (!canEditJemaat) {
      addToast('error', 'Akses Terbatas', 'Role Anda tidak memiliki izin mengimpor data jemaat.');
      return { added: 0, updated: 0, skipped: records.length };
    }

    const existingById = new Map(jemaat.map((j) => [j.id.trim(), j]));
    const existingByNik = new Map(
      jemaat.filter((j) => j.nik.trim() !== '').map((j) => [j.nik.trim(), j])
    );
    const seenIdsInBatch = new Set<string>();
    const seenNiksInBatch = new Set<string>();
    const nowIso = new Date().toISOString();
    const baseTime = Date.now();
    const toAdd: Jemaat[] = [];
    const toUpdateMap = new Map<string, Jemaat>();
    let skipped = 0;

    records.forEach((rawRec, idx) => {
      const { targetId, ...rec } = rawRec;
      const cleanNik = (rec.nik || '').trim();
      if (!rec.nama || !rec.nama.trim()) {
        skipped++;
        return;
      }

      const matchedById = targetId ? existingById.get(targetId.trim()) : undefined;
      const matchedByNik = cleanNik ? existingByNik.get(cleanNik) : undefined;
      const matched = matchedById || matchedByNik;

      if (matched) {
        if (
          mode === 'skip_existing' ||
          seenIdsInBatch.has(matched.id) ||
          (cleanNik && seenNiksInBatch.has(cleanNik))
        ) {
          skipped++;
          return;
        }
        seenIdsInBatch.add(matched.id);
        if (cleanNik) seenNiksInBatch.add(cleanNik);
        toUpdateMap.set(matched.id, {
          ...matched,
          ...rec,
          nik: cleanNik,
          id: matched.id,
          fotoUrl: rec.fotoUrl || matched.fotoUrl,
          createdAt: matched.createdAt || rec.createdAt || nowIso,
          updatedAt: nowIso,
        });
        return;
      }

      if (cleanNik && seenNiksInBatch.has(cleanNik)) {
        skipped++;
        return;
      }

      if (cleanNik) seenNiksInBatch.add(cleanNik);
      toAdd.push({
        ...rec,
        nik: cleanNik,
        id: `jem-imp-${baseTime}-${idx}`,
        createdAt: rec.createdAt || nowIso,
        updatedAt: nowIso,
      });
    });

    const toUpdate = Array.from(toUpdateMap.values());

    if (toAdd.length === 0 && toUpdate.length === 0) {
      addToast(
        'warning',
        'Tidak Ada Perubahan Data',
        `Semua ${skipped} baris dilewati karena duplikat atau sudah terdaftar.`
      );
      return { added: 0, updated: 0, skipped };
    }

    const updatedExistingList = jemaat.map((item) => toUpdateMap.get(item.id) || item);
    const nextJemaat = [...toAdd, ...updatedExistingList];
    setJemaat(nextJemaat);
    saveLocalDatabase({ jemaat: nextJemaat });
    if (getServerToken()) {
      await saveServerDbSlices({ jemaat: nextJemaat });
    }

    const summaryParts: string[] = [];
    if (toAdd.length > 0) summaryParts.push(`${toAdd.length} baru ditambahkan`);
    if (toUpdate.length > 0) summaryParts.push(`${toUpdate.length} data diperbarui`);
    if (skipped > 0) summaryParts.push(`${skipped} dilewati`);

    addToast(
      'success',
      toUpdate.length > 0 ? 'Impor & Update Massal Berhasil' : 'Impor Massal Berhasil',
      `${summaryParts.join(', ')}.`
    );
    addAuditLog(
      'IMPOR_JEMAAT',
      `Proses massal Excel/CSV: ${summaryParts.join(', ')}`
    );

    // Sync imported/updated rows quietly in background
    const combinedSync = [
      ...toAdd.map((row) => ({ action: 'ADD' as const, row })),
      ...toUpdate.map((row) => ({ action: 'UPDATE' as const, row })),
    ];
    let failedPush = 0;
    for (const item of combinedSync.slice(0, 50)) {
      const res = await postActionToAppsScript(item.action, 'Jemaat', item.row).catch(() => ({
        success: false,
      }));
      if (!res.success) failedPush++;
    }
    if (failedPush > 0 || combinedSync.length > 50) {
      updatePendingSyncCount(
        Math.max(failedPush, combinedSync.length > 50 ? combinedSync.length - 50 : 0)
      );
    }

    return { added: toAdd.length, updated: toUpdate.length, skipped };
  };

  // KUNJUNGAN CRUD
  const addKunjungan = async (data: Omit<KunjunganPastoral, 'id'>): Promise<boolean> => {
    const newId = `kunj-${Date.now()}`;
    const newRecord: KunjunganPastoral = {
      ...data,
      id: newId,
      createdAt: new Date().toISOString(),
    };
    const updated = [newRecord, ...kunjungan];
    setKunjungan(updated);
    saveLocalDatabase({ kunjungan: updated });
    if (getServerToken()) await saveServerDbSlices({ kunjungan: updated });
    postActionToAppsScript('ADD', 'Kunjungan_Pastoral', newRecord);
    addToast('success', 'Kunjungan Dicatat', `Jurnal kunjungan ke ${newRecord.keluargaTujuan} berhasil dicatat.`);
    addAuditLog('TAMBAH_KUNJUNGAN', `Mencatat jurnal kunjungan pastoral ke keluarga ${newRecord.keluargaTujuan} (Sektor ${newRecord.sektor})`);
    return true;
  };

  const updateKunjungan = async (id: string, data: Partial<KunjunganPastoral>): Promise<boolean> => {
    const updated = kunjungan.map((k) => (k.id === id ? { ...k, ...data } : k));
    setKunjungan(updated);
    saveLocalDatabase({ kunjungan: updated });
    if (getServerToken()) await saveServerDbSlices({ kunjungan: updated });
    const target = updated.find((k) => k.id === id);
    postActionToAppsScript('UPDATE', 'Kunjungan_Pastoral', target);
    addToast('success', 'Kunjungan Diperbarui', 'Jurnal kunjungan pastoral berhasil diperbarui.');
    return true;
  };

  const deleteKunjungan = async (id: string): Promise<boolean> => {
    if (!canDelete) {
      addToast('error', 'Akses Ditolak', 'Hanya Super Admin yang dapat menghapus jurnal kunjungan.');
      return false;
    }
    const updated = kunjungan.filter((k) => k.id !== id);
    setKunjungan(updated);
    saveLocalDatabase({ kunjungan: updated });
    if (getServerToken()) await saveServerDbSlices({ kunjungan: updated });
    postActionToAppsScript('DELETE', 'Kunjungan_Pastoral', { id });
    addToast('info', 'Jurnal Dihapus', 'Catatan kunjungan pastoral telah dihapus.');
    return true;
  };

  // INVENTARIS CRUD
  const addInventaris = async (data: Omit<Inventaris, 'id'>): Promise<boolean> => {
    if (!canEditInventaris) {
      addToast('error', 'Akses Terbatas', 'Role Anda tidak memiliki izin menambah data inventaris.');
      return false;
    }
    const newId = `inv-${Date.now()}`;
    const newRecord: Inventaris = {
      ...data,
      id: newId,
      createdAt: new Date().toISOString(),
    };
    const updated = [newRecord, ...inventaris];
    setInventaris(updated);
    saveLocalDatabase({ inventaris: updated });
    if (getServerToken()) await saveServerDbSlices({ inventaris: updated });
    postActionToAppsScript('ADD', 'Inventaris', newRecord);
    addToast('success', 'Inventaris Disimpan', `Barang ${newRecord.namaBarang} berhasil dicatat.`);
    return true;
  };

  const updateInventaris = async (id: string, data: Partial<Inventaris>): Promise<boolean> => {
    if (!canEditInventaris) {
      addToast('error', 'Akses Terbatas', 'Role Anda tidak memiliki izin mengubah inventaris.');
      return false;
    }
    const updated = inventaris.map((item) => (item.id === id ? { ...item, ...data } : item));
    setInventaris(updated);
    saveLocalDatabase({ inventaris: updated });
    if (getServerToken()) await saveServerDbSlices({ inventaris: updated });
    const target = updated.find((item) => item.id === id);
    postActionToAppsScript('UPDATE', 'Inventaris', target);
    addToast('success', 'Inventaris Diperbarui', 'Data barang inventaris berhasil diupdate.');
    return true;
  };

  const deleteInventaris = async (id: string): Promise<boolean> => {
    if (!canDelete) {
      addToast('error', 'Akses Ditolak', 'Hanya Super Admin yang diizinkan menghapus data inventaris.');
      return false;
    }
    const target = inventaris.find((item) => item.id === id);
    const updated = inventaris.filter((item) => item.id !== id);
    setInventaris(updated);
    saveLocalDatabase({ inventaris: updated });
    if (getServerToken()) await saveServerDbSlices({ inventaris: updated });
    postActionToAppsScript('DELETE', 'Inventaris', { id, kodeBarang: target?.kodeBarang });
    addToast('info', 'Inventaris Dihapus', `Barang ${target?.namaBarang || ''} telah dihapus.`);
    return true;
  };

  // MUTASI CRUD + Auto-Update Jemaat
  const addMutasi = async (data: Omit<Mutasi, 'id'>, newNkkForMarriage?: string): Promise<boolean> => {
    if (!canEditMutasi) {
      addToast('error', 'Akses Terbatas', 'Role Anda tidak memiliki izin mencatat mutasi.');
      return false;
    }
    const newId = `mut-${Date.now()}`;
    const newRecord: Mutasi = {
      ...data,
      id: newId,
      nkkBaru: newNkkForMarriage || data.nkkBaru,
      createdAt: new Date().toISOString(),
    };

    // Update status jemaat terkait
    let updatedJemaatList = [...jemaat];
    const targetJemaatIndex = updatedJemaatList.findIndex((j) => {
      if (data.jemaatId) return j.id === data.jemaatId;
      if (data.nik && j.nik === data.nik) return true;
      return !data.nik && j.nama === data.nama && j.nkk === data.nkkLama;
    });

    if (targetJemaatIndex !== -1) {
      const existing = updatedJemaatList[targetJemaatIndex];
      let newStatusKeanggotaan = existing.statusKeanggotaan;
      let newNkk = existing.nkk;
      let newHubungan = existing.hubunganKeluarga;

      if (data.jenisMutasi === 'Meninggal Dunia') {
        newStatusKeanggotaan = 'Dinonaktifkan';
      } else if (data.jenisMutasi === 'Atestasi Keluar' || data.jenisMutasi === 'Pindah Agama' || data.jenisMutasi === 'Pindah Domisili') {
        newStatusKeanggotaan = 'Dinonaktifkan';
      } else if (data.jenisMutasi === 'Menikah (KK Baru)' && newNkkForMarriage) {
        newNkk = newNkkForMarriage;
        newHubungan = 'Kepala Keluarga';
      }

      updatedJemaatList[targetJemaatIndex] = {
        ...existing,
        statusKeanggotaan: newStatusKeanggotaan,
        nkk: newNkk,
        hubunganKeluarga: newHubungan,
        keterangan: `${existing.keterangan ? existing.keterangan + ' | ' : ''}Mutasi: ${data.jenisMutasi} (${data.tanggalMutasi})`,
        updatedAt: new Date().toISOString(),
      };

      setJemaat(updatedJemaatList);
      saveLocalDatabase({ jemaat: updatedJemaatList });
      postActionToAppsScript('UPDATE', 'Jemaat', updatedJemaatList[targetJemaatIndex]);
    }

    const updatedMutasi = [newRecord, ...mutasi];
    setMutasi(updatedMutasi);
    saveLocalDatabase({ mutasi: updatedMutasi });
    if (getServerToken()) {
      await saveServerDbSlices({
        ...(targetJemaatIndex !== -1 ? { jemaat: updatedJemaatList } : {}),
        mutasi: updatedMutasi,
      });
    }
    postActionToAppsScript('ADD', 'Mutasi', newRecord);

    addToast('success', 'Mutasi Tercatat', `Mutasi ${newRecord.nama} (${newRecord.jenisMutasi}) berhasil diproses dan status jemaat disesuaikan.`);
    addAuditLog('TAMBAH_MUTASI', `Memproses mutasi anggota ${newRecord.nama} (${newRecord.jenisMutasi})`);
    return true;
  };

  const deleteMutasi = async (id: string): Promise<boolean> => {
    if (!canDelete) {
      addToast('error', 'Akses Ditolak', 'Hanya Super Admin yang berhak menghapus riwayat mutasi.');
      return false;
    }
    const updated = mutasi.filter((m) => m.id !== id);
    setMutasi(updated);
    saveLocalDatabase({ mutasi: updated });
    if (getServerToken()) await saveServerDbSlices({ mutasi: updated });
    postActionToAppsScript('DELETE', 'Mutasi', { id });
    addToast('info', 'Mutasi Dihapus', 'Riwayat mutasi telah dihapus.');
    return true;
  };

  // DIAKONIA PENYALURAN CRUD
  const addDiakoniaPenyaluran = async (data: Omit<DiakoniaPenyaluran, 'id'>): Promise<boolean> => {
    const newId = `diak-${Date.now()}`;
    const newRecord: DiakoniaPenyaluran = {
      ...data,
      id: newId,
      createdAt: new Date().toISOString(),
    };
    const updated = [newRecord, ...diakonia];
    setDiakonia(updated);
    saveLocalDatabase({ diakonia: updated });
    if (getServerToken()) await saveServerDbSlices({ diakonia: updated });

    const remoteRes = await postActionToAppsScript('ADD', 'Diakonia_Penyaluran', newRecord);
    if (!remoteRes.success) {
      updatePendingSyncCount(1);
    }

    addToast(
      'success',
      'Santunan Diakonia Dicatat',
      `Penyaluran ${newRecord.kategoriBantuan} untuk ${newRecord.namaPenerima} berhasil dicatat.`
    );
    addAuditLog(
      'CATAT_DIAKONIA',
      `Mencatat penyaluran ${newRecord.kategoriBantuan} (${newRecord.nilaiAtauPaket}) kepada ${newRecord.namaPenerima} (Sektor ${newRecord.sektor} - ${newRecord.unit})`
    );
    return true;
  };

  const deleteDiakoniaPenyaluran = async (id: string): Promise<boolean> => {
    if (!canDelete) {
      addToast('error', 'Akses Ditolak', 'Hanya Super Admin yang berhak menghapus riwayat penyaluran diakonia.');
      return false;
    }
    const target = diakonia.find((d) => d.id === id);
    const updated = diakonia.filter((d) => d.id !== id);
    setDiakonia(updated);
    saveLocalDatabase({ diakonia: updated });
    if (getServerToken()) await saveServerDbSlices({ diakonia: updated });
    postActionToAppsScript('DELETE', 'Diakonia_Penyaluran', { id, ID_Penyaluran: id });
    addToast('info', 'Riwayat Diakonia Dihapus', `Catatan bantuan untuk ${target?.namaPenerima || ''} telah dihapus.`);
    return true;
  };

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        currentUser,
        activeMenu,
        setActiveMenu,
        users,
        jemaat,
        kunjungan,
        inventaris,
        mutasi,
        diakonia,
        auditLogs,
        addAuditLog,
        lastSync,
        isOnline,
        isLoading,
        pendingSyncCount,
        autoSyncEnabled,
        setAutoSyncEnabled,
        toasts,
        addToast,
        removeToast,
        login,
        switchUserAccount,
        logout,
        idleTimeoutMinutes,
        setIdleTimeoutMinutes,
        idleWarningSeconds,
        resetIdleTimer,
        isUsingDefaultPassword,
        usersWithDefaultPasswords,
        syncData,
        resetAllData,
        sheetHealth,
        refreshSheetHealth,
        pushToGoogleSheets,
        confirmPushModalOpen,
        setConfirmPushModalOpen,
        executeDirectPushToGoogleSheets,
        restoreDatabase,
        googleUser,
        googleNeedsAuth,
        connectedSpreadsheetId,
        connectedSpreadsheetTitle,
        setConnectedSpreadsheet,
        clearConnectedSpreadsheet,
        signInGoogleSheets: signInGoogleSheetsHandler,
        signOutGoogleAccount,
        createNewChurchSpreadsheet,
        usersSyncTab,
        setUsersSyncTab,
        openGoogleSheetsSettings,
        driveFolders,
        driveFiles,
        isDriveLoading,
        driveSyncConfirmOpen,
        setDriveSyncConfirmOpen,
        driveDeleteTarget,
        setDriveDeleteTarget,
        initializeChurchDriveFolders,
        refreshDriveFiles,
        uploadSingleFileToDrive,
        executeBatchSyncToDrive,
        executeDeleteDriveFile,
        backupJsonArchiveToDrive,
        clearDriveFoldersConfig,
        autoRepairModalOpen,
        setAutoRepairModalOpen,
        scanLegacyGoogleDriveItems,
        executeAutoRepairAndMigration,
        addUser,
        updateUser,
        deleteUser,
        addJemaat,
        updateJemaat,
        deleteJemaat,
        importJemaatBulk,
        addKunjungan,
        updateKunjungan,
        deleteKunjungan,
        addInventaris,
        updateInventaris,
        deleteInventaris,
        addMutasi,
        deleteMutasi,
        addDiakoniaPenyaluran,
        deleteDiakoniaPenyaluran,
        canDelete,
        canReset,
        canManageUsers,
        canEditJemaat,
        canEditKunjungan,
        canEditInventaris,
        canEditMutasi,
        selectedNkkForKK,
        setSelectedNkkForKK,
        selectedJemaatForKtp,
        setSelectedJemaatForKtp,
        globalSearchQuery,
        setGlobalSearchQuery,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

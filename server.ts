import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

type UserRole = 'Super Admin' | 'Admin / Sekretariat' | 'Pendeta / Majelis Jemaat';

interface StoredUser {
  id: string;
  username: string;
  passwordHash: string;
  nama: string;
  role: UserRole;
  jabatan?: string;
  isDefaultPassword?: boolean;
}

interface PublicUser {
  id: string;
  username: string;
  nama: string;
  role: UserRole;
  jabatan?: string;
  isDefaultPassword?: boolean;
}

interface ServerDb {
  hasCustomData: boolean;
  lastSync: string | null;
  users: StoredUser[];
  jemaat: Record<string, unknown>[];
  kunjungan: Record<string, unknown>[];
  inventaris: Record<string, unknown>[];
  mutasi: Record<string, unknown>[];
  diakonia: Record<string, unknown>[];
  auditLogs: Record<string, unknown>[];
}

interface AuthPayload {
  userId: string;
  username: string;
  role: UserRole;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  auth?: AuthPayload;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const DB_FILE = path.join(DATA_DIR, 'church-db.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_PASSWORDS = new Set(['admin123', 'phmj123', '123456']);

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(plain: string, storedHash: string): boolean {
  if (!plain || !storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const check = (candidate: string): boolean => {
    const derived = crypto.scryptSync(candidate, salt, 64);
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  };
  if (check(plain)) return true;
  const trimmed = plain.trim();
  if (trimmed !== plain && trimmed.length > 0 && check(trimmed)) return true;
  return false;
}

function sanitizeUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    username: u.username,
    nama: u.nama,
    role: u.role,
    jabatan: u.jabatan,
    isDefaultPassword: Boolean(u.isDefaultPassword),
  };
}

function createInitialUsers(): StoredUser[] {
  return [
    {
      id: 'USR-01',
      username: 'superadmin',
      passwordHash: hashPassword('admin123'),
      nama: 'Super Admin GPI Getsemani',
      role: 'Super Admin',
      jabatan: 'Administrator Utama (Akses Penuh & Reset)',
      isDefaultPassword: true,
    },
    {
      id: 'USR-02',
      username: 'admin1',
      passwordHash: hashPassword('admin123'),
      nama: 'Admin 1 (Sekretariat I)',
      role: 'Admin / Sekretariat',
      jabatan: 'Admin Pengelola Data Jemaat & Kartu Keluarga',
      isDefaultPassword: true,
    },
    {
      id: 'USR-03',
      username: 'admin2',
      passwordHash: hashPassword('admin123'),
      nama: 'Admin 2 (Sekretariat II)',
      role: 'Admin / Sekretariat',
      jabatan: 'Admin Pengelola Mutasi, Kunjungan & Inventaris',
      isDefaultPassword: true,
    },
    {
      id: 'USR-04',
      username: 'phmj',
      passwordHash: hashPassword('phmj123'),
      nama: 'PHMJ & Majelis Jemaat',
      role: 'Pendeta / Majelis Jemaat',
      jabatan: 'Pendeta (Ketua PHMJ) & Seluruh Anggota Majelis Jemaat',
      isDefaultPassword: true,
    },
  ];
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadServerDb(): ServerDb {
  ensureDataDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<ServerDb>;
      const users = Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : createInitialUsers();
      return {
        hasCustomData: Boolean(parsed.hasCustomData),
        lastSync: parsed.lastSync || null,
        users,
        jemaat: Array.isArray(parsed.jemaat) ? parsed.jemaat : [],
        kunjungan: Array.isArray(parsed.kunjungan) ? parsed.kunjungan : [],
        inventaris: Array.isArray(parsed.inventaris) ? parsed.inventaris : [],
        mutasi: Array.isArray(parsed.mutasi) ? parsed.mutasi : [],
        diakonia: Array.isArray(parsed.diakonia) ? parsed.diakonia : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      };
    } catch (err) {
      console.error('Failed reading server DB, using defaults:', err);
    }
  }
  const initial: ServerDb = {
    hasCustomData: false,
    lastSync: null,
    users: createInitialUsers(),
    jemaat: [],
    kunjungan: [],
    inventaris: [],
    mutasi: [],
    diakonia: [],
    auditLogs: [],
  };
  saveServerDb(initial);
  return initial;
}

function saveServerDb(db: ServerDb): void {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

function signToken(payload: AuthPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): AuthPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as AuthPayload;
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

let dbCache: ServerDb = loadServerDb();

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const verified = verifyToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir.' });
    return;
  }
  const activeUser = dbCache.users.find((u) => u.id === verified.userId);
  if (!activeUser) {
    res.status(401).json({ error: 'Akun tidak ditemukan di server.' });
    return;
  }
  req.auth = {
    userId: activeUser.id,
    username: activeUser.username,
    role: activeUser.role,
    exp: verified.exp,
  };
  next();
}

function requireRole(roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk tindakan ini.' });
      return;
    }
    next();
  };
}

function isValidRole(role: unknown): role is UserRole {
  return role === 'Super Admin' || role === 'Admin / Sekretariat' || role === 'Pendeta / Majelis Jemaat';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Public health check (no PII)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, hasCustomData: dbCache.hasCustomData });
  });

  // Authenticate user against server database
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { username, password } = (req.body || {}) as { username?: unknown; password?: unknown };
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      res.status(400).json({ error: 'Username dan kata sandi wajib diisi.' });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const user = dbCache.users.find((u) => u.username.trim().toLowerCase() === cleanUsername);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Username atau kata sandi tidak cocok.' });
      return;
    }

    const token = signToken({
      userId: user.id,
      username: user.username,
      role: user.role,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.json({
      token,
      user: sanitizeUser(user),
    });
  });

  // Super Admin quick-switch without exposing plaintext passwords
  app.post(
    '/api/auth/switch',
    requireAuth,
    requireRole(['Super Admin']),
    (req: AuthenticatedRequest, res: Response) => {
      const { targetUserId } = (req.body || {}) as { targetUserId?: unknown };
      if (typeof targetUserId !== 'string' || !targetUserId.trim()) {
        res.status(400).json({ error: 'ID user tujuan tidak valid.' });
        return;
      }
      const target = dbCache.users.find((u) => u.id === targetUserId.trim());
      if (!target) {
        res.status(404).json({ error: 'Akun user tidak ditemukan.' });
        return;
      }
      const token = signToken({
        userId: target.id,
        username: target.username,
        role: target.role,
        exp: Date.now() + TOKEN_TTL_MS,
      });
      res.json({ token, user: sanitizeUser(target) });
    }
  );

  // Fetch full shared church database (authenticated)
  app.get('/api/db', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json({
      exists: dbCache.hasCustomData,
      lastSync: dbCache.lastSync,
      users: dbCache.users.map(sanitizeUser),
      jemaat: dbCache.jemaat,
      kunjungan: dbCache.kunjungan,
      inventaris: dbCache.inventaris,
      mutasi: dbCache.mutasi,
      diakonia: dbCache.diakonia,
      auditLogs: dbCache.auditLogs,
    });
  });

  // Create user (Super Admin only)
  app.post(
    '/api/users',
    requireAuth,
    requireRole(['Super Admin']),
    (req: AuthenticatedRequest, res: Response) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password.trim() : '';
      const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
      const jabatan = typeof body.jabatan === 'string' ? body.jabatan.trim() : '';
      const role = isValidRole(body.role) ? body.role : 'Admin / Sekretariat';

      if (!username || !password || !nama) {
        res.status(400).json({ error: 'Username, password, dan nama lengkap wajib diisi.' });
        return;
      }
      if (dbCache.users.some((u) => u.username.trim().toLowerCase() === username.toLowerCase())) {
        res.status(409).json({ error: `Username "${username}" sudah digunakan.` });
        return;
      }

      const newUser: StoredUser = {
        id: `USR-${String(dbCache.users.length + 1).padStart(2, '0')}`,
        username,
        passwordHash: hashPassword(password),
        nama,
        role,
        jabatan,
        isDefaultPassword: DEFAULT_PASSWORDS.has(password),
      };

      dbCache = {
        ...dbCache,
        hasCustomData: true,
        lastSync: new Date().toISOString(),
        users: [...dbCache.users, newUser],
      };
      saveServerDb(dbCache);

      res.status(201).json({
        user: sanitizeUser(newUser),
        users: dbCache.users.map(sanitizeUser),
      });
    }
  );

  // Update user (Super Admin only)
  app.put(
    '/api/users/:id',
    requireAuth,
    requireRole(['Super Admin']),
    (req: AuthenticatedRequest, res: Response) => {
      const targetId = String(req.params.id || '').trim();
      const existing = dbCache.users.find((u) => u.id === targetId);
      if (!existing) {
        res.status(404).json({ error: 'Akun user tidak ditemukan.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const nextUsername = typeof body.username === 'string' && body.username.trim() ? body.username.trim() : existing.username;
      const duplicate = dbCache.users.some(
        (u) => u.id !== targetId && u.username.trim().toLowerCase() === nextUsername.toLowerCase()
      );
      if (duplicate) {
        res.status(409).json({ error: `Username "${nextUsername}" sudah digunakan akun lain.` });
        return;
      }

      const rawPassword = typeof body.password === 'string' ? body.password.trim() : '';
      const hasNewPassword =
        rawPassword.length > 0 &&
        rawPassword !== '(terenkripsi di server)' &&
        !rawPassword.startsWith('••••');

      const updatedUser: StoredUser = {
        ...existing,
        username: nextUsername,
        nama: typeof body.nama === 'string' && body.nama.trim() ? body.nama.trim() : existing.nama,
        role: isValidRole(body.role) ? body.role : existing.role,
        jabatan: typeof body.jabatan === 'string' ? body.jabatan.trim() : existing.jabatan,
        passwordHash: hasNewPassword ? hashPassword(rawPassword) : existing.passwordHash,
        isDefaultPassword: hasNewPassword ? DEFAULT_PASSWORDS.has(rawPassword) : existing.isDefaultPassword,
      };

      dbCache = {
        ...dbCache,
        hasCustomData: true,
        lastSync: new Date().toISOString(),
        users: dbCache.users.map((u) => (u.id === targetId ? updatedUser : u)),
      };
      saveServerDb(dbCache);

      res.json({
        user: sanitizeUser(updatedUser),
        users: dbCache.users.map(sanitizeUser),
      });
    }
  );

  // Delete user (Super Admin only)
  app.delete(
    '/api/users/:id',
    requireAuth,
    requireRole(['Super Admin']),
    (req: AuthenticatedRequest, res: Response) => {
      const targetId = String(req.params.id || '').trim();
      if (req.auth?.userId === targetId) {
        res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang aktif login.' });
        return;
      }
      if (!dbCache.users.some((u) => u.id === targetId)) {
        res.status(404).json({ error: 'Akun user tidak ditemukan.' });
        return;
      }
      dbCache = {
        ...dbCache,
        hasCustomData: true,
        lastSync: new Date().toISOString(),
        users: dbCache.users.filter((u) => u.id !== targetId),
      };
      saveServerDb(dbCache);
      res.json({ users: dbCache.users.map(sanitizeUser) });
    }
  );

  // Save/sync church data slices according to RBAC role
  app.put('/api/db', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const role = req.auth!.role;
    const isSuperAdmin = role === 'Super Admin';
    const canEditAdminTables = role === 'Super Admin' || role === 'Admin / Sekretariat';

    if (body.reset === true) {
      if (!isSuperAdmin) {
        res.status(403).json({ error: 'Hanya Super Admin yang berhak mereset database.' });
        return;
      }
      dbCache = {
        hasCustomData: true,
        lastSync: new Date().toISOString(),
        users: createInitialUsers(),
        jemaat: [],
        kunjungan: [],
        inventaris: [],
        mutasi: [],
        diakonia: [],
        auditLogs: [],
      };
      saveServerDb(dbCache);
      res.json({
        exists: true,
        lastSync: dbCache.lastSync,
        users: dbCache.users.map(sanitizeUser),
      });
      return;
    }

    const next: ServerDb = { ...dbCache, hasCustomData: true, lastSync: new Date().toISOString() };

    if (Array.isArray(body.users)) {
      if (!isSuperAdmin) {
        res.status(403).json({ error: 'Hanya Super Admin yang berhak mengubah daftar user.' });
        return;
      }
      const existingById = new Map(dbCache.users.map((u) => [u.id, u]));
      const incomingUsers: StoredUser[] = [];
      for (const raw of body.users) {
        if (!raw || typeof raw !== 'object') continue;
        const rec = raw as Record<string, unknown>;
        const id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : `USR-0${incomingUsers.length + 1}`;
        const username = typeof rec.username === 'string' ? rec.username.trim() : '';
        if (!username) continue;
        const prev = existingById.get(id);
        const plainPw = typeof rec.password === 'string' ? rec.password.trim() : '';
        const hasRealPassword =
          plainPw.length > 0 &&
          plainPw !== '(terenkripsi di server)' &&
          !plainPw.startsWith('••••');

        incomingUsers.push({
          id,
          username,
          nama: typeof rec.nama === 'string' && rec.nama.trim() ? rec.nama.trim() : username,
          role: isValidRole(rec.role) ? rec.role : prev?.role || 'Pendeta / Majelis Jemaat',
          jabatan: typeof rec.jabatan === 'string' ? rec.jabatan.trim() : prev?.jabatan || '',
          passwordHash: hasRealPassword
            ? hashPassword(plainPw)
            : prev?.passwordHash || hashPassword('admin123'),
          isDefaultPassword: hasRealPassword
            ? DEFAULT_PASSWORDS.has(plainPw)
            : prev?.isDefaultPassword ?? false,
        });
      }
      if (incomingUsers.length > 0) {
        next.users = incomingUsers;
      }
    }

    if (Array.isArray(body.jemaat)) {
      if (!canEditAdminTables) {
        res.status(403).json({ error: 'Role Anda tidak memiliki izin mengubah data jemaat.' });
        return;
      }
      next.jemaat = body.jemaat as Record<string, unknown>[];
    }
    if (Array.isArray(body.inventaris)) {
      if (!canEditAdminTables) {
        res.status(403).json({ error: 'Role Anda tidak memiliki izin mengubah data inventaris.' });
        return;
      }
      next.inventaris = body.inventaris as Record<string, unknown>[];
    }
    if (Array.isArray(body.mutasi)) {
      if (!canEditAdminTables) {
        res.status(403).json({ error: 'Role Anda tidak memiliki izin mengubah data mutasi.' });
        return;
      }
      next.mutasi = body.mutasi as Record<string, unknown>[];
    }
    if (Array.isArray(body.diakonia)) {
      if (!canEditAdminTables) {
        res.status(403).json({ error: 'Role Anda tidak memiliki izin mengubah data diakonia.' });
        return;
      }
      next.diakonia = body.diakonia as Record<string, unknown>[];
    }
    if (Array.isArray(body.kunjungan)) {
      next.kunjungan = body.kunjungan as Record<string, unknown>[];
    }
    if (Array.isArray(body.auditLogs)) {
      next.auditLogs = (body.auditLogs as Record<string, unknown>[]).slice(0, 300);
    }

    dbCache = next;
    saveServerDb(dbCache);
    res.json({
      exists: true,
      lastSync: dbCache.lastSync,
      users: dbCache.users.map(sanitizeUser),
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Database Jemaat Getsemani server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

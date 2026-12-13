import {
  User,
  Jemaat,
  KunjunganPastoral,
  Inventaris,
  Mutasi,
  DiakoniaPenyaluran,
} from '../types';
import type { AuditLog } from '../components/audit/AuditLogView';

// Session token held strictly in memory (never stored in localStorage/sessionStorage)
let inMemoryToken: string | null = null;

export function getServerToken(): string | null {
  return inMemoryToken;
}

export function setServerToken(token: string | null): void {
  inMemoryToken = token;
}

export interface ServerDbResponse {
  exists: boolean;
  lastSync: string | null;
  users: User[];
  jemaat: Jemaat[];
  kunjungan: KunjunganPastoral[];
  inventaris: Inventaris[];
  mutasi: Mutasi[];
  diakonia: DiakoniaPenyaluran[];
  auditLogs: AuditLog[];
}

export async function checkServerAvailable(): Promise<{ available: boolean; hasCustomData: boolean }> {
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    if (!res.ok) return { available: false, hasCustomData: false };
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return { available: false, hasCustomData: false };
    const json = (await res.json()) as { ok?: boolean; hasCustomData?: boolean };
    return { available: Boolean(json.ok), hasCustomData: Boolean(json.hasCustomData) };
  } catch {
    return { available: false, hasCustomData: false };
  }
}

export async function serverLogin(
  username: string,
  password: string
): Promise<{ ok: true; token: string; user: User } | { ok: false; unavailable?: boolean; message: string }> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { ok: false, unavailable: true, message: 'Server API tidak tersedia.' };
    }
    const json = (await res.json()) as { token?: string; user?: User; error?: string };
    if (!res.ok || !json.token || !json.user) {
      return { ok: false, message: json.error || 'Username atau kata sandi tidak cocok.' };
    }
    inMemoryToken = json.token;
    return { ok: true, token: json.token, user: json.user };
  } catch {
    return { ok: false, unavailable: true, message: 'Tidak dapat terhubung ke server.' };
  }
}

export async function serverSwitchUser(
  targetUserId: string
): Promise<{ ok: true; token: string; user: User } | { ok: false; message: string }> {
  if (!inMemoryToken) return { ok: false, message: 'Sesi belum terautentikasi.' };
  try {
    const res = await fetch('/api/auth/switch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${inMemoryToken}`,
      },
      body: JSON.stringify({ targetUserId }),
    });
    const json = (await res.json().catch(() => ({}))) as { token?: string; user?: User; error?: string };
    if (!res.ok || !json.token || !json.user) {
      return { ok: false, message: json.error || 'Gagal berpindah akun.' };
    }
    inMemoryToken = json.token;
    return { ok: true, token: json.token, user: json.user };
  } catch {
    return { ok: false, message: 'Tidak dapat terhubung ke server.' };
  }
}

export async function fetchServerDb(): Promise<ServerDbResponse | null> {
  if (!inMemoryToken) return null;
  try {
    const res = await fetch('/api/db', {
      method: 'GET',
      headers: { Authorization: `Bearer ${inMemoryToken}` },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as ServerDbResponse;
    return json;
  } catch {
    return null;
  }
}

export async function saveServerDbSlices(payload: {
  users?: User[];
  jemaat?: Jemaat[];
  kunjungan?: KunjunganPastoral[];
  inventaris?: Inventaris[];
  mutasi?: Mutasi[];
  diakonia?: DiakoniaPenyaluran[];
  auditLogs?: AuditLog[];
  reset?: boolean;
}): Promise<{ ok: boolean; users?: User[]; lastSync?: string; error?: string }> {
  if (!inMemoryToken) return { ok: false, error: 'Sesi server tidak aktif.' };
  try {
    const res = await fetch('/api/db', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${inMemoryToken}`,
      },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => ({}))) as {
      users?: User[];
      lastSync?: string;
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: json.error || 'Gagal menyimpan ke server.' };
    }
    return { ok: true, users: json.users, lastSync: json.lastSync };
  } catch {
    return { ok: false, error: 'Gagal menghubungi server.' };
  }
}

export async function serverCreateUser(
  data: Omit<User, 'id'>
): Promise<{ ok: boolean; user?: User; users?: User[]; error?: string }> {
  if (!inMemoryToken) return { ok: false, error: 'Sesi server tidak aktif.' };
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${inMemoryToken}`,
      },
      body: JSON.stringify(data),
    });
    const json = (await res.json().catch(() => ({}))) as {
      user?: User;
      users?: User[];
      error?: string;
    };
    if (!res.ok) return { ok: false, error: json.error || 'Gagal membuat user di server.' };
    return { ok: true, user: json.user, users: json.users };
  } catch {
    return { ok: false, error: 'Gagal menghubungi server.' };
  }
}

export async function serverUpdateUser(
  id: string,
  data: Partial<User>
): Promise<{ ok: boolean; user?: User; users?: User[]; error?: string }> {
  if (!inMemoryToken) return { ok: false, error: 'Sesi server tidak aktif.' };
  try {
    const res = await fetch(`/api/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${inMemoryToken}`,
      },
      body: JSON.stringify(data),
    });
    const json = (await res.json().catch(() => ({}))) as {
      user?: User;
      users?: User[];
      error?: string;
    };
    if (!res.ok) return { ok: false, error: json.error || 'Gagal memperbarui user di server.' };
    return { ok: true, user: json.user, users: json.users };
  } catch {
    return { ok: false, error: 'Gagal menghubungi server.' };
  }
}

export async function serverDeleteUser(
  id: string
): Promise<{ ok: boolean; users?: User[]; error?: string }> {
  if (!inMemoryToken) return { ok: false, error: 'Sesi server tidak aktif.' };
  try {
    const res = await fetch(`/api/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${inMemoryToken}` },
    });
    const json = (await res.json().catch(() => ({}))) as { users?: User[]; error?: string };
    if (!res.ok) return { ok: false, error: json.error || 'Gagal menghapus user di server.' };
    return { ok: true, users: json.users };
  } catch {
    return { ok: false, error: 'Gagal menghubungi server.' };
  }
}

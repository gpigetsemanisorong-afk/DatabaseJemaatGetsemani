import { Jemaat, User, KunjunganPastoral, Inventaris, Mutasi } from '../types';

export const INITIAL_USERS: User[] = [
  {
    id: 'USR-01',
    username: 'superadmin',
    password: 'admin123',
    nama: 'Super Admin GPI Getsemani',
    role: 'Super Admin',
    jabatan: 'Administrator Utama (Akses Penuh & Reset)',
  },
  {
    id: 'USR-02',
    username: 'admin1',
    password: 'admin123',
    nama: 'Admin 1 (Sekretariat I)',
    role: 'Admin / Sekretariat',
    jabatan: 'Admin Pengelola Data Jemaat & Kartu Keluarga',
  },
  {
    id: 'USR-03',
    username: 'admin2',
    password: 'admin123',
    nama: 'Admin 2 (Sekretariat II)',
    role: 'Admin / Sekretariat',
    jabatan: 'Admin Pengelola Mutasi, Kunjungan & Inventaris',
  },
  {
    id: 'USR-04',
    username: 'phmj',
    password: 'phmj123',
    nama: 'PHMJ & Majelis Jemaat',
    role: 'Pendeta / Majelis Jemaat',
    jabatan: 'Pendeta (Ketua PHMJ) & Seluruh Anggota Majelis Jemaat',
  },
];

export const INITIAL_JEMAAT: Jemaat[] = [];

export const INITIAL_KUNJUNGAN: KunjunganPastoral[] = [];

export const INITIAL_INVENTARIS: Inventaris[] = [];

export const INITIAL_MUTASI: Mutasi[] = [];

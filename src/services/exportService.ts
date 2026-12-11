import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import {
  Jemaat,
  KunjunganPastoral,
  Inventaris,
  Mutasi,
  DiakoniaPenyaluran,
  JenisKelamin,
  GolonganDarah,
  Pendidikan,
  PekerjaanUtama,
  StatusSosial,
  HubunganKeluarga,
  StatusKeanggotaan,
  SektorName,
  UnitName,
  WadahKategorial,
} from '../types';
import { calculateAge, determineWadahKategorial, generateNKK, UNIT_OPTIONS } from './nkkGenerator';

/**
 * Export table/array data to Excel (.xlsx)
 */
export function exportToExcel(data: Record<string, unknown>[], filename: string, sheetName: string = 'Data') {
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

/**
 * Export Jemaat List to Excel
 */
export function exportJemaatToExcel(jemaatList: Jemaat[], customFilename?: string) {
  const formatted = jemaatList.map((j, index) => ({
    No: index + 1,
    NIK: j.nik,
    NKK: j.nkk,
    Nama: j.nama,
    'Jenis Kelamin': j.jenisKelamin,
    'Tempat Lahir': j.tempatLahir,
    'Tanggal Lahir': j.tanggalLahir,
    Umur: j.umur,
    'Gol Darah': j.golonganDarah,
    Pendidikan: j.pendidikan,
    Pekerjaan: j.pekerjaan === 'Lain-lain' ? `Lain-lain (${j.pekerjaanLainnya || ''})` : j.pekerjaan,
    Disabilitas: j.disabilitas === 'Tidak' ? 'Tidak' : `Ya (${j.disabilitas} - ${j.disabilitasDetail || ''})`,
    'Status Sosial': j.statusSosial,
    'Hubungan Keluarga': j.hubunganKeluarga,
    'Status Keanggotaan': j.statusKeanggotaan,
    'Status Mutasi': j.statusMutasi || (j.statusKeanggotaan === 'Dinonaktifkan' ? 'Sudah Mutasi' : 'Normal'),
    'Rencana Mutasi': j.rencanaMutasiDetail || '-',
    Sektor: j.sektor,
    Unit: j.unit,
    'Wadah Kategorial': j.wadahKategorial,
    'Pengurus Wadah': j.pengurusIntiWadah,
    'Jabatan Struktural': j.jabatanStruktural,
    'Jabatan Pelayan': j.jabatanPelayan,
    'Tgl Baptis': j.tglBaptis || '-',
    'Tgl Sidi': j.tglSidi || '-',
    'Tgl Nikah': j.tglNikah || '-',
    'No HP': j.noHp || '-',
    Email: j.email || '-',
    Alamat: j.alamat,
    Keterangan: j.keterangan || '-',
  }));

  const fname = customFilename || `Data_Jemaat_GPI_Getsemani_${new Date().toISOString().slice(0, 10)}`;
  exportToExcel(formatted, fname, 'Jemaat');
}

/**
 * Export Jemaat List to CSV format (.csv) with UTF-8 BOM
 */
export function exportJemaatToCSV(jemaatList: Jemaat[], customFilename?: string) {
  const headers = [
    'No',
    'NIK',
    'NKK',
    'Nama Lengkap',
    'Jenis Kelamin',
    'Tempat Lahir',
    'Tanggal Lahir',
    'Umur',
    'Golongan Darah',
    'Pendidikan',
    'Pekerjaan',
    'Disabilitas',
    'Status Sosial',
    'Hubungan Keluarga',
    'Status Keanggotaan',
    'Status Mutasi',
    'Rencana Mutasi',
    'Sektor',
    'Unit',
    'Wadah Kategorial',
    'Pengurus Wadah',
    'Jabatan Struktural',
    'Jabatan Pelayan',
    'Tgl Baptis',
    'Tgl Sidi',
    'Tgl Nikah',
    'No HP',
    'Email',
    'Alamat',
    'Keterangan',
  ];

  const rows = jemaatList.map((j, index) => [
    index + 1,
    `"${j.nik}"`,
    `"${j.nkk}"`,
    `"${(j.nama || '').replace(/"/g, '""')}"`,
    `"${j.jenisKelamin}"`,
    `"${(j.tempatLahir || '').replace(/"/g, '""')}"`,
    `"${j.tanggalLahir}"`,
    j.umur,
    `"${j.golonganDarah}"`,
    `"${j.pendidikan}"`,
    `"${(j.pekerjaan === 'Lain-lain' ? `Lain-lain (${j.pekerjaanLainnya || ''})` : j.pekerjaan).replace(/"/g, '""')}"`,
    `"${j.disabilitas === 'Tidak' ? 'Tidak' : `${j.disabilitas} - ${j.disabilitasDetail || ''}`}"`,
    `"${j.statusSosial}"`,
    `"${j.hubunganKeluarga}"`,
    `"${j.statusKeanggotaan}"`,
    `"${j.statusMutasi || (j.statusKeanggotaan === 'Dinonaktifkan' ? 'Sudah Mutasi' : 'Normal')}"`,
    `"${(j.rencanaMutasiDetail || '-').replace(/"/g, '""')}"`,
    `"${j.sektor}"`,
    `"${j.unit}"`,
    `"${j.wadahKategorial}"`,
    `"${j.pengurusIntiWadah}"`,
    `"${j.jabatanStruktural}"`,
    `"${j.jabatanPelayan}"`,
    `"${j.tglBaptis || '-'}"`,
    `"${j.tglSidi || '-'}"`,
    `"${j.tglNikah || '-'}"`,
    `"${j.noHp || '-'}"`,
    `"${j.email || '-'}"`,
    `"${(j.alamat || '').replace(/"/g, '""')}"`,
    `"${(j.keterangan || '-').replace(/"/g, '""')}"`,
  ]);

  const csvContent =
    '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${customFilename || `Data_Jemaat_GPI_Getsemani_${new Date().toISOString().slice(0, 10)}`}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Export Kunjungan Pastoral to Excel
 */
export function exportKunjunganToExcel(kunjunganList: KunjunganPastoral[]) {
  const formatted = kunjunganList.map((k, index) => ({
    No: index + 1,
    Tanggal: k.tanggal,
    Sektor: k.sektor,
    Unit: k.unit,
    NKK: k.nkkTujuan,
    'Keluarga Tujuan': k.keluargaTujuan,
    'Jenis Kunjungan': k.jenisKunjungan,
    'Tim Pelayan': k.timPelayan,
    'Catatan & Pokok Doa': k.catatanDoa,
    'Status Tindak Lanjut': k.statusTindakLanjut,
  }));

  exportToExcel(formatted, `Jurnal_Kunjungan_Pastoral_Getsemani_${new Date().toISOString().slice(0, 10)}`, 'Kunjungan');
}

/**
 * Export Inventaris to Excel
 */
export function exportInventarisToExcel(inventarisList: Inventaris[]) {
  const formatted = inventarisList.map((inv, index) => ({
    No: index + 1,
    'Kode Barang': inv.kodeBarang,
    'Nama Barang': inv.namaBarang,
    Kategori: inv.kategori,
    Lokasi: inv.lokasi,
    Jumlah: inv.jumlah,
    Satuan: inv.satuan,
    'Tahun Perolehan': inv.tahunPerolehan,
    Kondisi: inv.kondisi,
    Keterangan: inv.keterangan,
  }));

  exportToExcel(formatted, `Inventaris_Gereja_Getsemani_${new Date().toISOString().slice(0, 10)}`, 'Inventaris');
}

/**
 * Export Mutasi to Excel
 */
export function exportMutasiToExcel(mutasiList: Mutasi[]) {
  const formatted = mutasiList.map((m, index) => ({
    No: index + 1,
    'Tanggal Mutasi': m.tanggalMutasi,
    NIK: m.nik,
    Nama: m.nama,
    'NKK Lama': m.nkkLama,
    'Jenis Mutasi': m.jenisMutasi,
    'NKK Baru': m.nkkBaru || '-',
    Keterangan: m.keterangan,
  }));

  exportToExcel(formatted, `Mutasi_Anggota_Jemaat_Getsemani_${new Date().toISOString().slice(0, 10)}`, 'Mutasi');
}

/**
 * Export DOM element to PDF using html2canvas & jsPDF
 */
export async function exportElementToPDF(
  elementId: string,
  filename: string,
  orientation: 'p' | 'l' = 'p',
  format: 'a4' | 'letter' = 'a4'
): Promise<boolean> {
  try {
    const element = document.getElementById(elementId);
    if (!element) {
      console.error(`Element #${elementId} not found`);
      return false;
    }

    const canvas = await html2canvas(element, {
      scale: 2, // High resolution
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format,
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    const imgProps = pdf.getImageProperties(imgData);
    const ratio = imgProps.width / imgProps.height;

    let renderWidth = pdfWidth;
    let renderHeight = renderWidth / ratio;

    if (renderHeight > pdfHeight) {
      renderHeight = pdfHeight;
      renderWidth = renderHeight * ratio;
    }

    const x = (pdfWidth - renderWidth) / 2;
    const y = (pdfHeight - renderHeight) / 2;

    pdf.addImage(imgData, 'PNG', x, y, renderWidth, renderHeight);
    pdf.save(`${filename}.pdf`);
    return true;
  } catch (err) {
    console.error('Error generating PDF:', err);
    return false;
  }
}

/**
 * Export full application database to local JSON file for backup & archiving
 */
export function exportDatabaseToJSON(db: {
  users: any[];
  jemaat: any[];
  kunjungan: any[];
  inventaris: any[];
  mutasi: any[];
  diakonia?: any[];
}) {
  const backupPayload = {
    appName: "DATABASE JEMAAT GETSEMANI",
    organization: "GPI Papua Jemaat Getsemani Klasis Sorong",
    backupDate: new Date().toISOString(),
    version: "1.1",
    data: {
      users: db.users,
      jemaat: db.jemaat,
      kunjungan: db.kunjungan,
      inventaris: db.inventaris,
      mutasi: db.mutasi,
      diakonia: db.diakonia || [],
    },
  };

  const jsonStr = JSON.stringify(backupPayload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Backup_Database_Jemaat_Getsemani_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Parse and validate uploaded backup JSON file
 */
export function parseDatabaseJSON(jsonText: string): {
  users?: any[];
  jemaat?: any[];
  kunjungan?: any[];
  inventaris?: any[];
  mutasi?: any[];
  diakonia?: any[];
} | null {
  try {
    const parsed = JSON.parse(jsonText);
    if (parsed && parsed.data && Array.isArray(parsed.data.jemaat)) {
      return {
        users: Array.isArray(parsed.data.users) ? parsed.data.users : undefined,
        jemaat: parsed.data.jemaat,
        kunjungan: Array.isArray(parsed.data.kunjungan) ? parsed.data.kunjungan : undefined,
        inventaris: Array.isArray(parsed.data.inventaris) ? parsed.data.inventaris : undefined,
        mutasi: Array.isArray(parsed.data.mutasi) ? parsed.data.mutasi : undefined,
        diakonia: Array.isArray(parsed.data.diakonia) ? parsed.data.diakonia : undefined,
      };
    }
    if (parsed && Array.isArray(parsed.jemaat)) {
      return {
        users: Array.isArray(parsed.users) ? parsed.users : undefined,
        jemaat: parsed.jemaat,
        kunjungan: Array.isArray(parsed.kunjungan) ? parsed.kunjungan : undefined,
        inventaris: Array.isArray(parsed.inventaris) ? parsed.inventaris : undefined,
        mutasi: Array.isArray(parsed.mutasi) ? parsed.mutasi : undefined,
      };
    }
    return null;
  } catch (err) {
    console.error('Error parsing backup JSON:', err);
    return null;
  }
}

/**
 * Download official Excel (.xlsx) template for bulk importing Jemaat data
 */
export function downloadJemaatImportTemplate() {
  const sampleRows = [
    {
      NIK: '9271011205850001',
      NKK: 'JG0101120519850101',
      'Nama Lengkap': 'Yohanes Patinama',
      'Jenis Kelamin': 'Laki-laki',
      'Tempat Lahir': 'Sorong',
      'Tanggal Lahir': '1985-05-12',
      'Gol Darah': 'O',
      Pendidikan: 'S1',
      Pekerjaan: 'ASN',
      'Status Sosial': 'Umum',
      'Hubungan Keluarga': 'Kepala Keluarga',
      'Status Keanggotaan': 'Jemaat Tetap',
      Sektor: 'Filadelfia',
      Unit: 'Rehobot',
      'Wadah Kategorial': 'PERPRI',
      'Tgl Baptis': '1985-07-14',
      'Tgl Sidi': '2002-10-27',
      'Tgl Nikah': '2012-06-15',
      'No HP': '081248001234',
      Email: 'yohanes@email.com',
      Alamat: 'Jl. Basuki Rahmat Km 7, Sorong',
      Keterangan: 'Contoh baris 1 (hapus/timpa dengan data riil)',
    },
    {
      NIK: '9271015408880002',
      NKK: 'JG0101120519850101',
      'Nama Lengkap': 'Maria Kambuaya-Patinama',
      'Jenis Kelamin': 'Perempuan',
      'Tempat Lahir': 'Biak',
      'Tanggal Lahir': '1988-08-14',
      'Gol Darah': 'A',
      Pendidikan: 'SMA',
      Pekerjaan: 'Ibu Rumah Tangga',
      'Status Sosial': 'Umum',
      'Hubungan Keluarga': 'Pasangan',
      'Status Keanggotaan': 'Jemaat Tetap',
      Sektor: 'Filadelfia',
      Unit: 'Rehobot',
      'Wadah Kategorial': 'PERWATA',
      'Tgl Baptis': '1988-10-02',
      'Tgl Sidi': '2005-04-10',
      'Tgl Nikah': '2012-06-15',
      'No HP': '081344550099',
      Email: '',
      Alamat: 'Jl. Basuki Rahmat Km 7, Sorong',
      Keterangan: 'Contoh baris anggota keluarga satu NKK',
    },
  ];

  const guideRows = [
    { Kolom: 'NIK', Keterangan: 'Wajib 16 digit angka sesuai KTP. Gunakan tanda petik di Excel atau format Text agar angka 0 tidak hilang.' },
    { Kolom: 'NKK', Keterangan: 'Nomor Kartu Keluarga (18 karakter). Jika dikosongkan, sistem akan membuatkan NKK otomatis.' },
    { Kolom: 'Jenis Kelamin', Keterangan: 'Isi: Laki-laki atau Perempuan' },
    { Kolom: 'Tanggal Lahir', Keterangan: 'Format YYYY-MM-DD (contoh: 1985-05-12) atau DD/MM/YYYY' },
    { Kolom: 'Sektor & Unit', Keterangan: 'Filadelfia (Unit: Rehobot / Silo) atau Petra (Unit: Pniel / Siloam)' },
    { Kolom: 'Hubungan Keluarga', Keterangan: 'Kepala Keluarga, Pasangan, Anak, Orang Tua, Saudara' },
    { Kolom: 'Status Keanggotaan', Keterangan: 'Jemaat Tetap, Simpatisan, Dinonaktifkan' },
    { Kolom: 'Wadah Kategorial', Keterangan: 'PAR, PP, PERPRI, PERWATA, LANSIA (otomatis dihitung dari umur jika kosong)' },
  ];

  const wsData = XLSX.utils.json_to_sheet(sampleRows);
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsData, 'Template_Jemaat');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan_Pengisian');
  XLSX.writeFile(wb, 'Template_Impor_Jemaat_GPI_Getsemani.xlsx');
}

function normalizeImportedDate(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number') {
    // Excel serial date number
    const utcDays = Math.floor(val - 25569);
    const utcValue = utcDays * 86400;
    const dateInfo = new Date(utcValue * 1000);
    if (!isNaN(dateInfo.getTime())) {
      const y = dateInfo.getUTCFullYear();
      const m = String(dateInfo.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dateInfo.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const s = String(val).replace(/^'/, '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return '';
}

export interface ParsedImportRow {
  rowIndex: number;
  data: Omit<Jemaat, 'id'>;
  isDuplicateNik: boolean;
  warnings: string[];
  error?: string;
}

/**
 * Parse uploaded Excel (.xlsx/.xls) or CSV (.csv) file into validated Jemaat records
 */
export async function parseJemaatImportFile(
  file: File,
  existingJemaat: Jemaat[]
): Promise<{ rows: ParsedImportRow[]; fatalError?: string }> {
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { rows: [], fatalError: 'File spreadsheet kosong atau tidak memiliki lembar kerja.' };
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

    if (rawJson.length === 0) {
      return { rows: [], fatalError: 'Tidak ditemukan baris data di dalam file yang diunggah.' };
    }

    const existingNikSet = new Set(existingJemaat.map((j) => j.nik.trim()));
    const seenInFileSet = new Set<string>();
    const tempListForNkk: Jemaat[] = [...existingJemaat];

    const getVal = (obj: Record<string, unknown>, keys: string[]): string => {
      const normalizedKeys = Object.keys(obj);
      for (const k of keys) {
        if (obj[k] !== undefined && obj[k] !== '') return String(obj[k]).replace(/^'/, '').trim();
        const foundKey = normalizedKeys.find(
          (nk) => nk.toLowerCase().replace(/[^a-z0-9]/g, '') === k.toLowerCase().replace(/[^a-z0-9]/g, '')
        );
        if (foundKey && obj[foundKey] !== undefined && obj[foundKey] !== '') {
          return String(obj[foundKey]).replace(/^'/, '').trim();
        }
      }
      return '';
    };

    const rows: ParsedImportRow[] = rawJson.map((raw, idx) => {
      const rowNum = idx + 2; // Excel row index (row 1 is header)
      const warnings: string[] = [];

      const rawNik = getVal(raw, ['NIK', 'nik']).replace(/\D/g, '');
      const nama = getVal(raw, ['Nama Lengkap', 'Nama', 'nama']);
      const rawJk = getVal(raw, ['Jenis Kelamin', 'JK', 'jenisKelamin']).toLowerCase();
      const jenisKelamin: JenisKelamin =
        rawJk.startsWith('p') || rawJk.includes('wanita') ? 'Perempuan' : 'Laki-laki';

      const tempatLahir = getVal(raw, ['Tempat Lahir', 'tempatLahir']) || 'Sorong';

      // Extract raw birthdate cell (might be number for Excel date)
      const birthKey = Object.keys(raw).find((k) =>
        ['tanggallahir', 'tgllahir', 'birthdate'].includes(k.toLowerCase().replace(/[^a-z0-9]/g, ''))
      );
      const tanggalLahir = normalizeImportedDate(birthKey ? raw[birthKey] : '') || '1990-01-01';
      if (!birthKey || !normalizeImportedDate(raw[birthKey])) {
        warnings.push('Tanggal lahir kosong/tidak standar, diset default 1990-01-01');
      }
      const umur = calculateAge(tanggalLahir);

      const rawGol = getVal(raw, ['Gol Darah', 'Golongan Darah', 'golonganDarah']).toUpperCase();
      const golonganDarah: GolonganDarah = (['A', 'B', 'AB', 'O', '-'].includes(rawGol)
        ? rawGol
        : '-') as GolonganDarah;

      const validPendidikan: Pendidikan[] = [
        'Tidak sekolah', 'SD', 'SMP', 'SMA', 'D1', 'D2', 'D3', 'D4', 'S1', 'S2', 'S3',
      ];
      const rawPend = getVal(raw, ['Pendidikan', 'pendidikan']);
      const pendidikan: Pendidikan =
        validPendidikan.find((p) => p.toLowerCase() === rawPend.toLowerCase()) || 'SMA';

      const validPekerjaan: PekerjaanUtama[] = [
        'ASN', 'TNI', 'POLRI', 'Karyawan Swasta', 'Karyawan BUMN/BUMD', 'Wirausaha',
        'Petani', 'Peternak', 'Nelayan', 'Tukang/Buruh', 'Driver', 'Mahasiswa',
        'Pelajar', 'Ibu Rumah Tangga', 'Pensiunan', 'Pendeta/Pelayan Firman', 'Lain-lain',
      ];
      const rawPek = getVal(raw, ['Pekerjaan', 'pekerjaan']);
      const matchedPek = validPekerjaan.find((p) => p.toLowerCase() === rawPek.toLowerCase());
      const pekerjaan: PekerjaanUtama = matchedPek || (rawPek ? 'Lain-lain' : 'Karyawan Swasta');
      const pekerjaanLainnya = !matchedPek && rawPek ? rawPek : undefined;

      const rawSosial = getVal(raw, ['Status Sosial', 'statusSosial']);
      const validSosial: StatusSosial[] = ['Umum', 'Duda', 'Janda', 'Yatim', 'Piatu', 'Yatim Piatu'];
      const statusSosial: StatusSosial =
        validSosial.find((s) => s.toLowerCase() === rawSosial.toLowerCase()) || 'Umum';

      const rawHub = getVal(raw, ['Hubungan Keluarga', 'hubunganKeluarga']);
      const validHub: HubunganKeluarga[] = ['Kepala Keluarga', 'Pasangan', 'Anak', 'Orang Tua', 'Saudara'];
      const hubunganKeluarga: HubunganKeluarga =
        validHub.find((h) => h.toLowerCase() === rawHub.toLowerCase()) || 'Kepala Keluarga';

      const rawStatus = getVal(raw, ['Status Keanggotaan', 'Status Anggota', 'statusKeanggotaan']);
      const validStatus: StatusKeanggotaan[] = ['Jemaat Tetap', 'Simpatisan', 'Dinonaktifkan'];
      const statusKeanggotaan: StatusKeanggotaan =
        validStatus.find((s) => s.toLowerCase() === rawStatus.toLowerCase()) || 'Jemaat Tetap';

      const rawSektor = getVal(raw, ['Sektor', 'sektor']).toLowerCase();
      const sektor: SektorName = rawSektor.includes('petra') ? 'Petra' : 'Filadelfia';

      const rawUnit = getVal(raw, ['Unit', 'unit']);
      const allowedUnits = UNIT_OPTIONS[sektor];
      const unit: UnitName =
        allowedUnits.find((u) => u.toLowerCase() === rawUnit.toLowerCase()) || allowedUnits[0];

      const rawTglBaptisKey = Object.keys(raw).find((k) =>
        k.toLowerCase().replace(/[^a-z0-9]/g, '').includes('baptis')
      );
      const rawTglSidiKey = Object.keys(raw).find((k) =>
        k.toLowerCase().replace(/[^a-z0-9]/g, '').includes('sidi')
      );
      const rawTglNikahKey = Object.keys(raw).find((k) =>
        k.toLowerCase().replace(/[^a-z0-9]/g, '').includes('nikah')
      );

      const tglBaptis = rawTglBaptisKey ? normalizeImportedDate(raw[rawTglBaptisKey]) : undefined;
      const tglSidi = rawTglSidiKey ? normalizeImportedDate(raw[rawTglSidiKey]) : undefined;
      const tglNikah = rawTglNikahKey ? normalizeImportedDate(raw[rawTglNikahKey]) : undefined;

      const rawWadah = getVal(raw, ['Wadah Kategorial', 'Wadah', 'wadahKategorial']).toUpperCase();
      const validWadah: WadahKategorial[] = ['PAR', 'PP', 'PERPRI', 'PERWATA', 'LANSIA'];
      const wadahKategorial: WadahKategorial =
        (validWadah.find((w) => w === rawWadah) as WadahKategorial) ||
        determineWadahKategorial(umur, jenisKelamin, !!tglNikah || hubunganKeluarga === 'Pasangan');

      let nkk = getVal(raw, ['NKK', 'nkk', 'No KK']);
      if (!nkk) {
        nkk = generateNKK(sektor, unit, tanggalLahir, jenisKelamin, tempListForNkk);
        warnings.push('NKK dibuat otomatis');
      }

      const noHp = getVal(raw, ['No HP', 'HP', 'WhatsApp', 'noHp']);
      const email = getVal(raw, ['Email', 'email']);
      const alamat = getVal(raw, ['Alamat', 'alamat']) || `Wilayah Sektor ${sektor} Unit ${unit}, Sorong`;
      const keterangan = getVal(raw, ['Keterangan', 'keterangan']);

      let error: string | undefined;
      if (!nama) {
        error = 'Nama Lengkap wajib diisi';
      } else if (!rawNik || rawNik.length !== 16) {
        error = `NIK "${rawNik || '(kosong)'}" harus tepat 16 digit angka`;
      }

      const isDuplicateNik = existingNikSet.has(rawNik) || seenInFileSet.has(rawNik);
      if (rawNik) seenInFileSet.add(rawNik);

      const data: Omit<Jemaat, 'id'> = {
        nik: rawNik,
        nkk,
        nama,
        jenisKelamin,
        tempatLahir,
        tanggalLahir,
        umur,
        golonganDarah,
        pendidikan,
        pekerjaan,
        pekerjaanLainnya,
        disabilitas: 'Tidak',
        statusSosial,
        hubunganKeluarga,
        statusKeanggotaan,
        statusMutasi: statusKeanggotaan === 'Dinonaktifkan' ? 'Sudah Mutasi' : 'Normal',
        sektor,
        unit,
        tglBaptis: tglBaptis || undefined,
        tglSidi: tglSidi || undefined,
        tglNikah: tglNikah || undefined,
        jabatanStruktural: 'None',
        jabatanPelayan: 'None',
        wadahKategorial,
        pengurusIntiWadah: 'None',
        noHp,
        email,
        alamat,
        keterangan,
      };

      if (!error && !isDuplicateNik) {
        tempListForNkk.push({ ...data, id: `tmp-${idx}` });
      }

      return {
        rowIndex: rowNum,
        data,
        isDuplicateNik,
        warnings,
        error,
      };
    });

    return { rows };
  } catch (err) {
    console.error('Error parsing Excel/CSV import:', err);
    return {
      rows: [],
      fatalError: 'Gagal membaca file Excel/CSV. Pastikan format file benar (.xlsx, .xls, atau .csv).',
    };
  }
}

/**
 * Export Riwayat Penyaluran Diakonia to Excel
 */
export function exportDiakoniaPenyaluranToExcel(records: DiakoniaPenyaluran[]) {
  const formatted = records.map((d, idx) => ({
    No: idx + 1,
    Tanggal: d.tanggal,
    'Nama Penerima': d.namaPenerima,
    NIK: d.nikPenerima,
    Sektor: d.sektor,
    Unit: d.unit,
    'Kategori Bantuan': d.kategoriBantuan,
    'Nilai / Paket Bantuan': d.nilaiAtauPaket,
    'Penanggung Jawab': d.penanggungJawab,
    Keterangan: d.keterangan || '-',
  }));
  exportToExcel(
    formatted,
    `Riwayat_Penyaluran_Diakonia_Getsemani_${new Date().toISOString().slice(0, 10)}`,
    'Penyaluran_Diakonia'
  );
}

/**
 * Export Radar Sakramen (Belum Baptis / Calon Katekisasi Sidi) to Excel
 */
export function exportSakramenListToExcel(jemaatList: Jemaat[], label: string) {
  const formatted = jemaatList.map((j, idx) => ({
    No: idx + 1,
    Nama: j.nama,
    NIK: j.nik,
    NKK: j.nkk,
    'Jenis Kelamin': j.jenisKelamin,
    'Tanggal Lahir': j.tanggalLahir,
    'Umur (Thn)': j.umur,
    Sektor: j.sektor,
    Unit: j.unit,
    Wadah: j.wadahKategorial,
    'Tgl Baptis': j.tglBaptis || 'Belum Tercatat',
    'Tgl Sidi': j.tglSidi || 'Belum Tercatat',
    'No HP / WA': j.noHp || '-',
    Alamat: j.alamat,
  }));
  exportToExcel(
    formatted,
    `Daftar_${label.replace(/\s+/g, '_')}_Getsemani_${new Date().toISOString().slice(0, 10)}`,
    label.slice(0, 30)
  );
}

/**
 * Export multiple A4 pages of Batch e-KTP cards into a single multi-page A4 PDF
 */
export async function exportBatchKtpPagesToPDF(pageElementIds: string[], filename: string): Promise<boolean> {
  if (pageElementIds.length === 0) return false;
  try {
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();

    for (let i = 0; i < pageElementIds.length; i++) {
      const el = document.getElementById(pageElementIds[i]);
      if (!el) continue;
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      const imgData = canvas.toDataURL('image/png');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

      if (i > 0) {
        pdf.addPage();
      }
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    }

    pdf.save(`${filename}.pdf`);
    return true;
  } catch (err) {
    console.error('Error generating batch e-KTP PDF:', err);
    return false;
  }
}



import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Jemaat, KategoriBantuanDiakonia, SektorName, UnitName } from '../../types';
import { exportDiakoniaPenyaluranToExcel } from '../../services/exportService';
import {
  Heart,
  Users,
  Search,
  Filter,
  Download,
  MessageCircle,
  CreditCard,
  MapPin,
  Calendar,
  ShieldAlert,
  Accessibility,
  PlusCircle,
  History,
  CheckCircle2,
  Trash2,
  X,
  HandHeart,
  FileSpreadsheet,
} from 'lucide-react';

const KATEGORI_BANTUAN_OPTIONS: KategoriBantuanDiakonia[] = [
  'Sembako / Paket Kasih',
  'Dana Kedukaan',
  'Beasiswa / Pendidikan',
  'Bantuan Medis / Kesehatan',
  'Bantuan Disabilitas / Lansia',
  'Bantuan Khusus Lainnya',
];

export const DiakoniaView: React.FC = () => {
  const {
    jemaat,
    diakonia,
    addDiakoniaPenyaluran,
    deleteDiakoniaPenyaluran,
    setActiveMenu,
    setSelectedJemaatForKtp,
    currentUser,
    canDelete,
    addToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'sasaran' | 'riwayat'>('sasaran');

  // Filters for Tab 1 (Sasaran Diakonia)
  const [selectedSocialStatus, setSelectedSocialStatus] = useState<string>('SEMUA');
  const [selectedSektor, setSelectedSektor] = useState<string>('SEMUA');
  const [selectedUnit, setSelectedUnit] = useState<string>('SEMUA');
  const [selectedKeanggotaan, setSelectedKeanggotaan] = useState<string>('SEMUA');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Filters for Tab 2 (Riwayat Penyaluran)
  const currentMonthPrefix = new Date().toISOString().slice(0, 7); // YYYY-MM
  const [riwayatMonth, setRiwayatMonth] = useState<string>('SEMUA');
  const [riwayatSektor, setRiwayatSektor] = useState<string>('SEMUA');
  const [riwayatKategori, setRiwayatKategori] = useState<string>('SEMUA');
  const [riwayatSearch, setRiwayatSearch] = useState<string>('');

  // Modal Form Catat Penyaluran
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [formJemaatId, setFormJemaatId] = useState<string>('');
  const [formTanggal, setFormTanggal] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [formKategori, setFormKategori] = useState<KategoriBantuanDiakonia>('Sembako / Paket Kasih');
  const [formNilaiPaket, setFormNilaiPaket] = useState<string>('');
  const [formPenanggungJawab, setFormPenanggungJawab] = useState<string>(
    currentUser?.nama || 'Tim Diakonia Jemaat'
  );
  const [formKeterangan, setFormKeterangan] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const activeJemaatList = useMemo(
    () => jemaat.filter((j) => j.statusKeanggotaan !== 'Dinonaktifkan'),
    [jemaat]
  );

  // Target Diakonia list (Duda, Janda, Yatim, Piatu, Yatim Piatu, or Disabilitas)
  const activeDiakoniaTargets = useMemo(() => {
    return activeJemaatList.filter((j) => {
      const isSocialDiakonia = ['Duda', 'Janda', 'Yatim', 'Piatu', 'Yatim Piatu'].includes(j.statusSosial);
      const isDisability = j.disabilitas && j.disabilitas !== 'Tidak';
      return isSocialDiakonia || isDisability;
    });
  }, [activeJemaatList]);

  // Map of jemaatId -> count of aid received in current month (to prevent double aid)
  const aidedThisMonthMap = useMemo(() => {
    const map = new Map<string, number>();
    diakonia.forEach((d) => {
      if (d.tanggal && d.tanggal.startsWith(currentMonthPrefix)) {
        map.set(d.jemaatId, (map.get(d.jemaatId) || 0) + 1);
      }
    });
    return map;
  }, [diakonia, currentMonthPrefix]);

  // Filtered Sasaran Diakonia list
  const diakoniaList = useMemo(() => {
    return activeDiakoniaTargets.filter((j) => {
      const isDisability = j.disabilitas && j.disabilitas !== 'Tidak';

      if (selectedSocialStatus !== 'SEMUA') {
        if (selectedSocialStatus === 'Disabilitas') {
          if (!isDisability) return false;
        } else {
          if (j.statusSosial !== selectedSocialStatus) return false;
        }
      }

      if (selectedSektor !== 'SEMUA' && j.sektor !== selectedSektor) return false;
      if (selectedUnit !== 'SEMUA' && j.unit !== selectedUnit) return false;
      if (selectedKeanggotaan !== 'SEMUA' && j.statusKeanggotaan !== selectedKeanggotaan) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = j.nama.toLowerCase().includes(q);
        const matchNik = j.nik.toLowerCase().includes(q);
        const matchAlamat = j.alamat.toLowerCase().includes(q);
        if (!matchName && !matchNik && !matchAlamat) return false;
      }

      return true;
    });
  }, [activeDiakoniaTargets, selectedSocialStatus, selectedSektor, selectedUnit, selectedKeanggotaan, searchQuery]);

  // Available months in Riwayat
  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonthPrefix]);
    diakonia.forEach((d) => {
      if (d.tanggal && d.tanggal.length >= 7) {
        set.add(d.tanggal.slice(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [diakonia, currentMonthPrefix]);

  // Filtered Riwayat Penyaluran
  const filteredRiwayat = useMemo(() => {
    return diakonia.filter((d) => {
      if (riwayatMonth !== 'SEMUA' && !d.tanggal.startsWith(riwayatMonth)) return false;
      if (riwayatSektor !== 'SEMUA' && d.sektor !== riwayatSektor) return false;
      if (riwayatKategori !== 'SEMUA' && d.kategoriBantuan !== riwayatKategori) return false;
      if (riwayatSearch.trim()) {
        const q = riwayatSearch.toLowerCase().trim();
        const match =
          d.namaPenerima.toLowerCase().includes(q) ||
          d.nikPenerima.toLowerCase().includes(q) ||
          d.nilaiAtauPaket.toLowerCase().includes(q) ||
          d.penanggungJawab.toLowerCase().includes(q) ||
          (d.keterangan || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [diakonia, riwayatMonth, riwayatSektor, riwayatKategori, riwayatSearch]);

  // Summary statistics
  const stats = useMemo(() => {
    const bulanIniRecords = diakonia.filter((d) => d.tanggal.startsWith(currentMonthPrefix));
    const uniqueBulanIni = new Set(bulanIniRecords.map((d) => d.jemaatId)).size;

    return {
      total: activeDiakoniaTargets.length,
      jandaDuda:
        activeDiakoniaTargets.filter((j) => j.statusSosial === 'Janda').length +
        activeDiakoniaTargets.filter((j) => j.statusSosial === 'Duda').length,
      yatimPiatu: activeDiakoniaTargets.filter((j) =>
        ['Yatim', 'Piatu', 'Yatim Piatu'].includes(j.statusSosial)
      ).length,
      disabilitas: activeDiakoniaTargets.filter((j) => j.disabilitas && j.disabilitas !== 'Tidak').length,
      totalRiwayat: diakonia.length,
      riwayatBulanIni: bulanIniRecords.length,
      penerimaUnikBulanIni: uniqueBulanIni,
    };
  }, [activeDiakoniaTargets, diakonia, currentMonthPrefix]);

  const openCatatModal = (preselectedJemaat?: Jemaat) => {
    const defaultTarget =
      preselectedJemaat || activeDiakoniaTargets[0] || activeJemaatList[0];
    setFormJemaatId(defaultTarget?.id || '');
    setFormTanggal(new Date().toISOString().slice(0, 10));
    setFormKategori('Sembako / Paket Kasih');
    setFormNilaiPaket('');
    setFormPenanggungJawab(currentUser?.nama || 'Tim Diakonia Jemaat');
    setFormKeterangan('');
    setIsModalOpen(true);
  };

  const handleSubmitSantunan = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = jemaat.find((j) => j.id === formJemaatId);
    if (!target) {
      addToast('error', 'Penerima Belum Dipilih', 'Pilih warga jemaat penerima bantuan terlebih dahulu.');
      return;
    }
    if (!formNilaiPaket.trim()) {
      addToast('warning', 'Nilai / Paket Kosong', 'Isi nominal dana atau jenis paket santunan (misal: Sembako 1 Paket / Rp 500.000).');
      return;
    }

    setIsSubmitting(true);
    const ok = await addDiakoniaPenyaluran({
      tanggal: formTanggal,
      jemaatId: target.id,
      nikPenerima: target.nik,
      namaPenerima: target.nama,
      sektor: target.sektor as SektorName,
      unit: target.unit as UnitName,
      kategoriBantuan: formKategori,
      nilaiAtauPaket: formNilaiPaket.trim(),
      penanggungJawab: formPenanggungJawab.trim() || currentUser?.nama || 'Tim Diakonia',
      keterangan: formKeterangan.trim(),
    });
    setIsSubmitting(false);

    if (ok) {
      setIsModalOpen(false);
      setActiveTab('riwayat');
    }
  };

  // Export Sasaran Diakonia Report to CSV
  const handleExportCSV = () => {
    if (diakoniaList.length === 0) return;
    const headers = [
      'NIK',
      'Nama',
      'Jenis Kelamin',
      'Status Sosial',
      'Disabilitas',
      'Sektor',
      'Unit',
      'Status Keanggotaan',
      'No HP',
      'Alamat',
      'Dibantu Bulan Ini',
    ];
    const rows = diakoniaList.map((j) => [
      `"${j.nik}"`,
      `"${j.nama}"`,
      j.jenisKelamin,
      j.statusSosial,
      j.disabilitas !== 'Tidak' ? `${j.disabilitas} (${j.disabilitasDetail || ''})` : 'Tidak',
      j.sektor,
      j.unit,
      j.statusKeanggotaan,
      `"${j.noHp}"`,
      `"${j.alamat.replace(/"/g, '""')}"`,
      aidedThisMonthMap.get(j.id) ? `Sudah (${aidedThisMonthMap.get(j.id)}x)` : 'Belum',
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Data_Sasaran_Diakonia_Getsemani_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const createWhatsAppLink = (j: Jemaat) => {
    if (!j.noHp) return '';
    let phone = j.noHp.replace(/\D/g, '');
    if (phone.startsWith('0')) {
      phone = '62' + phone.substring(1);
    }
    const message = encodeURIComponent(
      `Syalom ${j.jenisKelamin === 'Laki-laki' ? 'Bapak' : 'Ibu'} ${j.nama},\n\nSegenap Majelis Jemaat dan Bidang Diakonia GPI Getsemani Sorong menyampaikan salam kasih dalam Tuhan Yesus Kristus.\n\nKami senantiasa mendoakan kesehatan dan kiranya penyertaan Tuhan Yesus melimpah atas Bapak/Ibu sekeluarga.\n\nSalam Kasih & Doa,\nBidang Diakonia GPI Getsemani`
    );
    return `https://wa.me/${phone}?text=${message}`;
  };

  const selectedFormTarget = jemaat.find((j) => j.id === formJemaatId);
  const selectedTargetAidCount = selectedFormTarget
    ? aidedThisMonthMap.get(selectedFormTarget.id) || 0
    : 0;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#09090b] via-[#1a140a] to-[#0b0b0e] text-white p-6 rounded-2xl shadow-lg border border-amber-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-rose-400" />
            Pelayanan Kasih &amp; Transparansi Santunan
          </span>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight mt-1 text-white">
            Diakonia &amp; Penyaluran Santunan Jemaat
          </h2>
          <p className="text-xs md:text-sm text-zinc-300 mt-1 max-w-2xl leading-relaxed">
            Pantau daftar warga sasaran diakonia (Janda, Duda, Yatim/Piatu, Disabilitas) serta catat riwayat penyaluran bantuan agar merata, tidak tumpang tindih, dan akuntabel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={() => openCatatModal()}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 transition-all shadow-md"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Catat Santunan Diakonia</span>
          </button>

          {activeTab === 'sasaran' ? (
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-zinc-950 transition-all shadow-md"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Sasaran (CSV)</span>
            </button>
          ) : (
            <button
              onClick={() => exportDiakoniaPenyaluranToExcel(filteredRiwayat)}
              disabled={filteredRiwayat.length === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-zinc-950 transition-all shadow-md"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel Riwayat ({filteredRiwayat.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('sasaran')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all border ${
            activeTab === 'sasaran'
              ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Daftar Sasaran Diakonia</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-black/10">
            {stats.total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('riwayat')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all border ${
            activeTab === 'riwayat'
              ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Riwayat Penyaluran Bantuan</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-black/10">
            {stats.totalRiwayat}
          </span>
        </button>
      </div>

      {activeTab === 'sasaran' ? (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-slate-200/80 dark:border-amber-500/20 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase">Total Sasaran</span>
                <Users className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono mt-1">
                {stats.total} <span className="text-xs font-normal text-slate-500">Jiwa</span>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-slate-200/80 dark:border-amber-500/20 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase">Janda &amp; Duda</span>
                <Heart className="w-4 h-4 text-rose-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono mt-1">
                {stats.jandaDuda} <span className="text-xs font-normal text-slate-500">Jiwa</span>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-slate-200/80 dark:border-amber-500/20 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase">Yatim / Piatu</span>
                <ShieldAlert className="w-4 h-4 text-blue-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono mt-1">
                {stats.yatimPiatu} <span className="text-xs font-normal text-slate-500">Jiwa</span>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-slate-200/80 dark:border-amber-500/20 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase">Disabilitas</span>
                <Accessibility className="w-4 h-4 text-purple-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono mt-1">
                {stats.disabilitas} <span className="text-xs font-normal text-slate-500">Jiwa</span>
              </div>
            </div>
          </div>

          {/* Advanced Filter Bar */}
          <div className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-slate-200/80 dark:border-amber-500/20 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-amber-300 pb-2 border-b border-slate-100 dark:border-zinc-800">
              <Filter className="w-4 h-4 text-amber-600" />
              <span>Filter Kategori Diakonia, Sektor, Unit, &amp; Tingkat Jemaat</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                  Kategori Diakonia
                </label>
                <select
                  value={selectedSocialStatus}
                  onChange={(e) => setSelectedSocialStatus(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-1 focus:ring-amber-500 focus:outline-none"
                >
                  <option value="SEMUA">Semua Kategori Diakonia</option>
                  <option value="Janda">Janda</option>
                  <option value="Duda">Duda</option>
                  <option value="Yatim">Yatim</option>
                  <option value="Piatu">Piatu</option>
                  <option value="Yatim Piatu">Yatim Piatu</option>
                  <option value="Disabilitas">Penyandang Disabilitas</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                  Sektor Jemaat
                </label>
                <select
                  value={selectedSektor}
                  onChange={(e) => setSelectedSektor(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-1 focus:ring-amber-500 focus:outline-none"
                >
                  <option value="SEMUA">Semua Sektor</option>
                  <option value="Filadelfia">Sektor Filadelfia</option>
                  <option value="Petra">Sektor Petra</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                  Unit Pelayanan
                </label>
                <select
                  value={selectedUnit}
                  onChange={(e) => setSelectedUnit(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-1 focus:ring-amber-500 focus:outline-none"
                >
                  <option value="SEMUA">Semua Unit</option>
                  <option value="Rehobot">Rehobot (Filadelfia)</option>
                  <option value="Silo">Silo (Filadelfia)</option>
                  <option value="Pniel">Pniel (Petra)</option>
                  <option value="Siloam">Siloam (Petra)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                  Tingkat / Status Jemaat
                </label>
                <select
                  value={selectedKeanggotaan}
                  onChange={(e) => setSelectedKeanggotaan(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 rounded-xl px-3 py-2 text-xs font-medium focus:ring-1 focus:ring-amber-500 focus:outline-none"
                >
                  <option value="SEMUA">Semua Tingkat Keanggotaan</option>
                  <option value="Jemaat Tetap">Jemaat Tetap</option>
                  <option value="Simpatisan">Simpatisan</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                  Cari Nama / NIK
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari jemaat..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800 dark:text-zinc-200 placeholder-slate-400 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Diakonia Results List */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-amber-500/20 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-rose-500" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Daftar Warga Jemaat Sasaran Diakonia
                </h3>
              </div>
              <span className="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 px-3 py-1 rounded-lg">
                {diakoniaList.length} Jiwa Ditampilkan
              </span>
            </div>

            {diakoniaList.length === 0 ? (
              <div className="py-16 text-center text-slate-500">
                <Heart className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                  Tidak Ada Jemaat yang Sesuai Filter Diakonia
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Tidak ditemukan data jemaat berstatus Duda, Janda, Yatim, Piatu, Yatim Piatu, atau Disabilitas dengan filter sektor/unit yang dipilih.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 p-4 sm:p-5">
                {diakoniaList.map((j) => {
                  const isDisability = j.disabilitas && j.disabilitas !== 'Tidak';
                  const aidCountThisMonth = aidedThisMonthMap.get(j.id) || 0;
                  return (
                    <div
                      key={j.id}
                      className="bg-slate-50 dark:bg-[#141418] p-4 rounded-xl border border-slate-200 dark:border-zinc-800 hover:border-amber-400 transition-all flex flex-col justify-between gap-3 shadow-2xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                              {j.nama}
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono mt-0.5">
                              NIK: {j.nik || '-'} · {j.umur} Thn ({j.jenisKelamin})
                            </p>
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200">
                              {j.statusSosial}
                            </span>
                            {isDisability && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200">
                                Disabilitas: {j.disabilitas}
                              </span>
                            )}
                          </div>
                        </div>

                        {aidCountThisMonth > 0 && (
                          <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Sudah Dibantu Bulan Ini ({aidCountThisMonth}x)</span>
                          </div>
                        )}

                        <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-zinc-300">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">Sektor {j.sektor} ({j.unit}) · {j.alamat}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>Lahir: {j.tanggalLahir}</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200/60 dark:border-zinc-800 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openCatatModal(j)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] transition-colors"
                        >
                          <HandHeart className="w-3.5 h-3.5" />
                          <span>Catat Santunan</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          {j.noHp && (
                            <a
                              href={createWhatsAppLink(j)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-[11px] transition-colors"
                              title="Kirim pesan WhatsApp sapaan diakonia"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WA</span>
                            </a>
                          )}
                          <button
                            onClick={() => {
                              setSelectedJemaatForKtp(j);
                              setActiveMenu('kelola-kartu-anggota');
                            }}
                            className="p-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:text-amber-600 transition-colors"
                            title="Lihat KTP Jemaat"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        /* TAB 2: RIWAYAT PENYALURAN BANTUAN */
        <div className="space-y-5">
          {/* KPIs Penyaluran */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <span className="text-xs font-medium text-slate-500 uppercase">Total Penyaluran Tercatat</span>
              <div className="text-2xl font-bold text-slate-900 font-mono mt-1">
                {stats.totalRiwayat} <span className="text-xs font-normal text-slate-500">Kali</span>
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <span className="text-xs font-medium text-slate-500 uppercase">Penyaluran Bulan Ini</span>
              <div className="text-2xl font-bold text-emerald-700 font-mono mt-1">
                {stats.riwayatBulanIni} <span className="text-xs font-normal text-slate-500">Paket / Santunan</span>
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <span className="text-xs font-medium text-slate-500 uppercase">Penerima Unik Bulan Ini</span>
              <div className="text-2xl font-bold text-amber-700 font-mono mt-1">
                {stats.penerimaUnikBulanIni} <span className="text-xs font-normal text-slate-500">Warga</span>
              </div>
            </div>
          </div>

          {/* Filter Bar Riwayat */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Bulan Penyaluran</label>
              <select
                value={riwayatMonth}
                onChange={(e) => setRiwayatMonth(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                <option value="SEMUA">Semua Bulan</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {m} {m === currentMonthPrefix ? '(Bulan Ini)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Sektor Penyalur</label>
              <select
                value={riwayatSektor}
                onChange={(e) => setRiwayatSektor(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                <option value="SEMUA">Semua Sektor</option>
                <option value="Filadelfia">Sektor Filadelfia</option>
                <option value="Petra">Sektor Petra</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Kategori Bantuan</label>
              <select
                value={riwayatKategori}
                onChange={(e) => setRiwayatKategori(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                <option value="SEMUA">Semua Kategori</option>
                {KATEGORI_BANTUAN_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Cari Penerima / PJ</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Nama, NIK, paket, PJ..."
                  value={riwayatSearch}
                  onChange={(e) => setRiwayatSearch(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>

          {/* History Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Buku Catatan Penyaluran Santunan Diakonia
                </h3>
              </div>
              <span className="text-xs font-mono text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
                {filteredRiwayat.length} Catatan
              </span>
            </div>

            {filteredRiwayat.length === 0 ? (
              <div className="py-16 text-center text-slate-500">
                <HandHeart className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-700">
                  Belum Ada Riwayat Penyaluran Santunan
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  Klik tombol &quot;Catat Santunan Diakonia&quot; di atas atau langsung dari kartu jemaat sasaran untuk mulai mendokumentasikan bantuan.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b border-slate-200">
                      <th className="py-3 px-4 font-bold">Tanggal</th>
                      <th className="py-3 px-4 font-bold">Penerima &amp; NIK</th>
                      <th className="py-3 px-4 font-bold">Sektor / Unit</th>
                      <th className="py-3 px-4 font-bold">Kategori Bantuan</th>
                      <th className="py-3 px-4 font-bold">Nilai / Paket</th>
                      <th className="py-3 px-4 font-bold">Penanggung Jawab</th>
                      <th className="py-3 px-4 font-bold">Keterangan</th>
                      {canDelete && <th className="py-3 px-4 font-bold text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRiwayat.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                          {rec.tanggal}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{rec.namaPenerima}</div>
                          <div className="text-[11px] font-mono text-slate-500">{rec.nikPenerima || '-'}</div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-semibold text-slate-700">{rec.sektor}</span>
                          <span className="text-slate-400"> · {rec.unit}</span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            {rec.kategoriBantuan}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-emerald-700">
                          {rec.nilaiAtauPaket}
                        </td>
                        <td className="py-3 px-4 text-slate-700">{rec.penanggungJawab}</td>
                        <td className="py-3 px-4 text-slate-500 max-w-xs truncate">
                          {rec.keterangan || '-'}
                        </td>
                        {canDelete && (
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => deleteDiakoniaPenyaluran(rec.id)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
                              title="Hapus catatan penyaluran (Super Admin)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: FORM CATAT SANTUNAN DIAKONIA */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
        >
          <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#09090b] via-[#1a140a] to-[#0b0b0e] text-white px-5 py-4 flex items-center justify-between border-b border-amber-500/30">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center border border-amber-400/30">
                  <HandHeart className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Catat Penyaluran Bantuan Diakonia</h3>
                  <p className="text-[11px] text-zinc-300">Tercatat di Audit Log &amp; tersinkron ke Google Sheets</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-300 hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitSantunan} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Warga Jemaat Penerima *
                </label>
                <select
                  value={formJemaatId}
                  onChange={(e) => setFormJemaatId(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <optgroup label="Sasaran Utama Diakonia (Janda/Duda/Yatim/Disabilitas)">
                    {activeDiakoniaTargets.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nama} — {t.statusSosial} · {t.sektor} ({t.unit})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Warga Jemaat Aktif Lainnya">
                    {activeJemaatList
                      .filter((j) => !activeDiakoniaTargets.some((t) => t.id === j.id))
                      .map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.nama} — {j.sektor} ({j.unit})
                        </option>
                      ))}
                  </optgroup>
                </select>
                {selectedTargetAidCount > 0 && (
                  <p className="mt-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
                    ⚠️ Perhatian: Penerima ini sudah tercatat menerima santunan {selectedTargetAidCount}x pada bulan ini ({currentMonthPrefix}). Pastikan bukan penyaluran ganda.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tanggal Penyaluran *
                  </label>
                  <input
                    type="date"
                    value={formTanggal}
                    onChange={(e) => setFormTanggal(e.target.value)}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Kategori Bantuan *
                  </label>
                  <select
                    value={formKategori}
                    onChange={(e) => setFormKategori(e.target.value as KategoriBantuanDiakonia)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    {KATEGORI_BANTUAN_OPTIONS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nilai Nominal / Rincian Paket *
                </label>
                <input
                  type="text"
                  value={formNilaiPaket}
                  onChange={(e) => setFormNilaiPaket(e.target.value)}
                  placeholder="Contoh: 1 Paket Sembako Kasih / Rp 500.000"
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Majelis / Petugas Penyalur *
                </label>
                <input
                  type="text"
                  value={formPenanggungJawab}
                  onChange={(e) => setFormPenanggungJawab(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Keterangan Tambahan
                </label>
                <textarea
                  rows={2}
                  value={formKeterangan}
                  onChange={(e) => setFormKeterangan(e.target.value)}
                  placeholder="Catatan penyerahan, perwakilan keluarga penerima, dll."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 transition-colors shadow-xs"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Catatan Santunan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

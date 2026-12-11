import React, { useState, useMemo } from 'react';
import { Jemaat } from '../../types';
import { exportSakramenListToExcel } from '../../services/exportService';
import {
  Heart,
  BookOpen,
  Droplets,
  Calendar,
  Copy,
  Check,
  Download,
  Filter,
  Search,
  MessageCircle,
  ChevronRight,
  Sparkles,
  Users,
  AlertCircle,
} from 'lucide-react';

interface SakramenRadarCardProps {
  jemaat: Jemaat[];
  onOpenKtp?: (j: Jemaat) => void;
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

type RadarTab = 'hut_nikah' | 'calon_sidi' | 'belum_baptis';

export const SakramenRadarCard: React.FC<SakramenRadarCardProps> = ({
  jemaat,
  onOpenKtp,
}) => {
  const now = new Date();
  const currentMonthIdx = now.getMonth();
  const currentDay = now.getDate();
  const currentYear = now.getFullYear();

  const [activeTab, setActiveTab] = useState<RadarTab>('hut_nikah');
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonthIdx);
  const [selectedSektor, setSelectedSektor] = useState<string>('SEMUA');
  const [selectedUnit, setSelectedUnit] = useState<string>('SEMUA');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [minSidiAge, setMinSidiAge] = useState<number>(15);
  const [baptisAgeGroup, setBaptisAgeGroup] = useState<'ALL' | 'ANAK' | 'DEWASA'>('ALL');
  const [copiedWarta, setCopiedWarta] = useState<boolean>(false);

  const activeMembers = useMemo(
    () => jemaat.filter((j) => j.statusKeanggotaan !== 'Dinonaktifkan'),
    [jemaat]
  );

  // Common Sektor / Unit / Search filter
  const matchesFilter = (j: Jemaat) => {
    if (selectedSektor !== 'SEMUA' && j.sektor !== selectedSektor) return false;
    if (selectedUnit !== 'SEMUA' && j.unit !== selectedUnit) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      if (
        !j.nama.toLowerCase().includes(q) &&
        !j.unit.toLowerCase().includes(q) &&
        !j.nik.includes(q)
      ) {
        return false;
      }
    }
    return true;
  };

  // TAB 1: HUT Pernikahan Kudus
  const hutNikahList = useMemo(() => {
    return activeMembers
      .filter((j) => {
        if (!j.tglNikah) return false;
        const p = j.tglNikah.split('-').map(Number);
        if (p.length < 3 || isNaN(p[1]) || isNaN(p[2])) return false;
        return p[1] - 1 === selectedMonth;
      })
      .map((j) => {
        const p = (j.tglNikah || '').split('-').map(Number);
        const nikahYear = p[0];
        const nikahDay = p[2];
        const anniversaryYear = Math.max(0, currentYear - nikahYear);
        const isToday = selectedMonth === currentMonthIdx && nikahDay === currentDay;
        return {
          ...j,
          nikahYear,
          nikahDay,
          anniversaryYear,
          isToday,
        };
      })
      .sort((a, b) => a.nikahDay - b.nikahDay);
  }, [activeMembers, selectedMonth, currentYear, currentMonthIdx, currentDay]);

  const filteredHutNikah = useMemo(
    () => hutNikahList.filter(matchesFilter),
    [hutNikahList, selectedSektor, selectedUnit, searchQuery]
  );

  // TAB 2: Calon Katekisasi Sidi (aktif, belum tglSidi, umur >= threshold)
  const calonSidiAll = useMemo(() => {
    return activeMembers
      .filter((j) => !j.tglSidi?.trim() && (j.umur || 0) >= minSidiAge)
      .sort((a, b) => a.umur - b.umur);
  }, [activeMembers, minSidiAge]);

  const filteredCalonSidi = useMemo(
    () => calonSidiAll.filter(matchesFilter),
    [calonSidiAll, selectedSektor, selectedUnit, searchQuery]
  );

  // TAB 3: Belum Baptisan Kudus (aktif, belum tglBaptis)
  const belumBaptisAll = useMemo(() => {
    return activeMembers
      .filter((j) => !j.tglBaptis?.trim())
      .sort((a, b) => a.umur - b.umur);
  }, [activeMembers]);

  const filteredBelumBaptis = useMemo(() => {
    return belumBaptisAll.filter((j) => {
      if (!matchesFilter(j)) return false;
      if (baptisAgeGroup === 'ANAK' && (j.umur || 0) >= 15) return false;
      if (baptisAgeGroup === 'DEWASA' && (j.umur || 0) < 15) return false;
      return true;
    });
  }, [belumBaptisAll, baptisAgeGroup, selectedSektor, selectedUnit, searchQuery]);

  const createWaHref = (j: Jemaat, text: string) => {
    if (!j.noHp) return '';
    let phone = j.noHp.replace(/\D/g, '');
    if (phone.startsWith('0')) phone = '62' + phone.substring(1);
    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  };

  const handleCopyWartaHutNikah = () => {
    if (filteredHutNikah.length === 0) return;
    const lines = [
      `WARTA HUT PERNIKAHAN KUDUS GPI GETSEMANI SORONG`,
      `Bulan: ${MONTH_NAMES[selectedMonth]} ${currentYear}`,
      `Total: ${filteredHutNikah.length} Warga Jemaat`,
      `----------------------------------------`,
      ...filteredHutNikah.map((item, idx) => {
        const dateStr = `${String(item.nikahDay).padStart(2, '0')} ${MONTH_NAMES[selectedMonth]}`;
        return `${idx + 1}. [${dateStr}] ${item.nama} (HUT Pernikahan Ke-${item.anniversaryYear} Thn) - Sektor ${item.sektor} (${item.unit})`;
      }),
      `----------------------------------------`,
      `"Demikianlah mereka bukan lagi dua, melainkan satu. Karena itu, apa yang telah dipersatukan Allah, tidak boleh diceraikan manusia." (Matius 19:6)`,
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedWarta(true);
    setTimeout(() => setCopiedWarta(false), 3000);
  };

  return (
    <div
      id="sakramen-radar-card"
      className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden"
    >
      {/* Top Dark Obsidian-Gold Header */}
      <div className="bg-gradient-to-r from-[#09090b] via-[#1a140a] to-[#0b0b0e] text-white p-5 sm:p-6 border-b border-amber-500/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-amber-400 tracking-wider uppercase bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20">
                  Radar Pelayanan Sakramen &amp; Pastoral
                </span>
                <span className="text-xs text-zinc-300">Pendeta &amp; Majelis Jemaat</span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white mt-1">
                Pemantauan Sakramen &amp; HUT Pernikahan Kudus
              </h3>
              <p className="text-xs text-zinc-300 mt-0.5 max-w-2xl">
                Deteksi otomatis jemaat yang merayakan HUT Pernikahan, calon peserta Katekisasi Sidi, serta warga yang belum tercatat Baptisan Kudus.
              </p>
            </div>
          </div>

          {/* Action button contextual per tab */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeTab === 'hut_nikah' && (
              <>
                <div className="flex items-center bg-white/10 rounded-xl p-1 border border-white/15">
                  <Calendar className="w-4 h-4 text-amber-300 ml-2 mr-1.5 shrink-0" />
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    aria-label="Pilih Bulan HUT Pernikahan"
                    className="bg-transparent text-white text-xs font-semibold focus:outline-none pr-3 py-1 cursor-pointer"
                  >
                    {MONTH_NAMES.map((m, idx) => (
                      <option key={m} value={idx} className="text-slate-900 bg-white">
                        {m} {idx === currentMonthIdx ? '• (Bulan Ini)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={handleCopyWartaHutNikah}
                  disabled={filteredHutNikah.length === 0}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all disabled:opacity-50 ${
                    copiedWarta
                      ? 'bg-emerald-500 text-white'
                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  }`}
                >
                  {copiedWarta ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedWarta ? 'Tersalin!' : 'Salin Warta HUT Nikah'}</span>
                </button>
              </>
            )}

            {activeTab === 'calon_sidi' && (
              <button
                onClick={() =>
                  exportSakramenListToExcel(filteredCalonSidi, 'Calon_Katekisasi_Sidi')
                }
                disabled={filteredCalonSidi.length === 0}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Excel Calon Sidi ({filteredCalonSidi.length})</span>
              </button>
            )}

            {activeTab === 'belum_baptis' && (
              <button
                onClick={() =>
                  exportSakramenListToExcel(filteredBelumBaptis, 'Belum_Baptisan_Kudus')
                }
                disabled={filteredBelumBaptis.length === 0}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Excel Belum Baptis ({filteredBelumBaptis.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Interactive Tabs */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('hut_nikah')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'hut_nikah'
                ? 'bg-amber-400 text-zinc-950 shadow-md'
                : 'bg-white/10 text-zinc-200 hover:bg-white/15 border border-white/15'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>HUT Pernikahan Kudus</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                activeTab === 'hut_nikah' ? 'bg-zinc-950/15 text-zinc-950' : 'bg-white/15 text-white'
              }`}
            >
              {hutNikahList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calon_sidi')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'calon_sidi'
                ? 'bg-amber-400 text-zinc-950 shadow-md'
                : 'bg-white/10 text-zinc-200 hover:bg-white/15 border border-white/15'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Calon Katekisasi Sidi (≥ {minSidiAge} Thn)</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                activeTab === 'calon_sidi' ? 'bg-zinc-950/15 text-zinc-950' : 'bg-white/15 text-white'
              }`}
            >
              {calonSidiAll.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('belum_baptis')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'belum_baptis'
                ? 'bg-amber-400 text-zinc-950 shadow-md'
                : 'bg-white/10 text-zinc-200 hover:bg-white/15 border border-white/15'
            }`}
          >
            <Droplets className="w-3.5 h-3.5" />
            <span>Belum Baptisan Kudus</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                activeTab === 'belum_baptis' ? 'bg-zinc-950/15 text-zinc-950' : 'bg-white/15 text-white'
              }`}
            >
              {belumBaptisAll.length}
            </span>
          </button>
        </div>
      </div>

      {/* Shared Filter Bar */}
      <div className="p-4 bg-slate-50/80 border-b border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-500 font-semibold mr-1">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter:</span>
          </div>

          <select
            value={selectedSektor}
            onChange={(e) => {
              setSelectedSektor(e.target.value);
              setSelectedUnit('SEMUA');
            }}
            aria-label="Filter Sektor Radar Sakramen"
            className="bg-white border border-slate-200 text-slate-800 rounded-lg px-2.5 py-1.5 text-xs font-medium focus:ring-1 focus:ring-amber-500 focus:outline-none"
          >
            <option value="SEMUA">Semua Sektor</option>
            <option value="Filadelfia">Sektor Filadelfia</option>
            <option value="Petra">Sektor Petra</option>
          </select>

          <select
            value={selectedUnit}
            onChange={(e) => setSelectedUnit(e.target.value)}
            aria-label="Filter Unit Radar Sakramen"
            className="bg-white border border-slate-200 text-slate-800 rounded-lg px-2.5 py-1.5 text-xs font-medium focus:ring-1 focus:ring-amber-500 focus:outline-none"
          >
            <option value="SEMUA">Semua Unit</option>
            {(selectedSektor === 'SEMUA' || selectedSektor === 'Filadelfia') && (
              <>
                <option value="Rehobot">Rehobot</option>
                <option value="Silo">Silo</option>
              </>
            )}
            {(selectedSektor === 'SEMUA' || selectedSektor === 'Petra') && (
              <>
                <option value="Pniel">Pniel</option>
                <option value="Siloam">Siloam</option>
              </>
            )}
          </select>

          {activeTab === 'calon_sidi' && (
            <select
              value={minSidiAge}
              onChange={(e) => setMinSidiAge(Number(e.target.value))}
              aria-label="Filter Minimal Umur Katekisasi Sidi"
              className="bg-white border border-slate-200 text-slate-800 rounded-lg px-2.5 py-1.5 text-xs font-medium focus:ring-1 focus:ring-amber-500 focus:outline-none"
            >
              <option value={15}>Usia ≥ 15 Thn (Standar GPI)</option>
              <option value={13}>Usia ≥ 13 Thn (Persiapan)</option>
              <option value={0}>Semua Usia Belum Sidi</option>
            </select>
          )}

          {activeTab === 'belum_baptis' && (
            <select
              value={baptisAgeGroup}
              onChange={(e) =>
                setBaptisAgeGroup(e.target.value as 'ALL' | 'ANAK' | 'DEWASA')
              }
              aria-label="Filter Kelompok Usia Belum Baptis"
              className="bg-white border border-slate-200 text-slate-800 rounded-lg px-2.5 py-1.5 text-xs font-medium focus:ring-1 focus:ring-amber-500 focus:outline-none"
            >
              <option value="ALL">Semua Usia</option>
              <option value="ANAK">Balita &amp; Anak (&lt; 15 Thn)</option>
              <option value="DEWASA">Remaja &amp; Dewasa (≥ 15 Thn)</option>
            </select>
          )}
        </div>

        <div className="relative min-w-[210px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama, NIK, atau unit..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:ring-1 focus:ring-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* TAB CONTENT */}
      <div className="p-4 sm:p-5">
        {activeTab === 'hut_nikah' && (
          <>
            {filteredHutNikah.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                <Heart className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
                <p className="text-sm font-semibold text-slate-700">
                  Tidak Ada HUT Pernikahan di Bulan {MONTH_NAMES[selectedMonth]}
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  Pastikan tanggal pernikahan kudus (`Tgl Nikah`) sudah terisi pada profil warga jemaat atau pilih bulan lain.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filteredHutNikah.map((item) => {
                  const waLink = createWaHref(
                    item,
                    `Syalom ${item.jenisKelamin === 'Laki-laki' ? 'Bapak' : 'Ibu'} ${item.nama},\n\nSegenap Majelis Jemaat GPI Getsemani Sorong mengucapkan:\n💍 Selamat Hari Ulang Tahun Pernikahan Kudus ke-${item.anniversaryYear} Tahun 💍\n\nKiranya kasih Tuhan Yesus Kristus senantiasa menjadi dasar dan pengikat kesatuan rumah tangga.\n\n"Demikianlah mereka bukan lagi dua, melainkan satu." (Matius 19:6)\n\nSalam Kasih & Doa,\nPHMJ GPI Getsemani Sorong`
                  );
                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                        item.isToday
                          ? 'bg-rose-50/70 border-rose-300 ring-2 ring-rose-300/40'
                          : 'bg-white border-slate-200/90 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-12 h-13 rounded-xl flex flex-col items-center justify-center shrink-0 border leading-none ${
                            item.isToday
                              ? 'bg-rose-500 text-white border-rose-600 font-extrabold'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          <span className="text-[10px] font-bold uppercase">
                            {item.isToday ? 'HARI INI' : MONTH_NAMES[selectedMonth].slice(0, 3)}
                          </span>
                          <span className="text-lg font-black font-mono mt-0.5">
                            {String(item.nikahDay).padStart(2, '0')}
                          </span>
                        </div>

                        <div className="flex-1 min-w-0">
                          <h4 className="text-xs font-bold text-slate-900 truncate">
                            {item.nama}
                          </h4>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded font-mono">
                              Ke-{item.anniversaryYear} Thn
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono">
                              ({item.tglNikah})
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1.5">
                            Sektor {item.sektor} ({item.unit}) · {item.hubunganKeluarga}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-[11px] text-slate-400 font-mono">
                          NKK: {item.nkk.slice(-6)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {waLink ? (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-semibold text-[11px] transition-colors"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>Kirim Doa WA</span>
                            </a>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">No HP kosong</span>
                          )}
                          {onOpenKtp && (
                            <button
                              onClick={() => onOpenKtp(item)}
                              className="p-1 rounded-lg hover:bg-amber-50 text-slate-600 hover:text-amber-700 transition-colors"
                              title="Lihat e-KTP"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeTab === 'calon_sidi' && (
          <>
            {filteredCalonSidi.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
                <p className="text-sm font-semibold text-slate-700">
                  Tidak Ada Calon Katekisasi Sidi yang Memenuhi Kriteria
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Semua jemaat usia ≥ {minSidiAge} tahun pada filter ini sudah tercatat Sidi.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filteredCalonSidi.map((item) => {
                  const hasBaptis = Boolean(item.tglBaptis?.trim());
                  const waLink = createWaHref(
                    item,
                    `Syalom ${item.nama},\n\nBerdasarkan pendataan Sekretariat GPI Getsemani Sorong, kami mengundang Saudara/i untuk mengikuti pendataan kelas Katekisasi Sidi Jemaat.\n\nSilakan menghubungi Majelis Sektor ${item.sektor} (${item.unit}) atau Sekretariat Gereja.\nTuhan Yesus memberkati!`
                  );
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border border-slate-200/90 bg-white hover:border-amber-300 transition-all flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-900 truncate">
                              {item.nama}
                            </h4>
                            <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                              {item.umur} Thn · Lahir {item.tanggalLahir}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${
                              hasBaptis
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {hasBaptis ? 'Sudah Baptis ✓' : 'Belum Baptis'}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-600">
                          <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            Sektor {item.sektor} ({item.unit}) · {item.wadahKategorial}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          Siap Katekisasi Sidi
                        </span>
                        <div className="flex items-center gap-1.5">
                          {waLink ? (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-semibold text-[11px] transition-colors"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>Hubungi WA</span>
                            </a>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">No HP kosong</span>
                          )}
                          {onOpenKtp && (
                            <button
                              onClick={() => onOpenKtp(item)}
                              className="p-1 rounded-lg hover:bg-amber-50 text-slate-600 hover:text-amber-700 transition-colors"
                              title="Lihat Profil & e-KTP"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeTab === 'belum_baptis' && (
          <>
            {filteredBelumBaptis.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                <Droplets className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
                <p className="text-sm font-semibold text-slate-700">
                  Seluruh Warga Sesuai Filter Sudah Tercatat Baptisan Kudus
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filteredBelumBaptis.map((item) => {
                  const isChild = (item.umur || 0) < 15;
                  const waLink = createWaHref(
                    item,
                    `Syalom keluarga ${item.nama},\n\nBerdasarkan data Sekretariat GPI Getsemani Sorong, catatan tanggal Baptisan Kudus untuk ${item.nama} belum terisi. Mohon konfirmasi kepada Majelis Sektor ${item.sektor} (${item.unit}) apabila sudah dibaptis atau ingin mendaftarkan Baptisan Kudus.\n\nTuhan Yesus memberkati!`
                  );
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border border-slate-200/90 bg-white hover:border-sky-300 transition-all flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-900 truncate">
                              {item.nama}
                            </h4>
                            <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                              {item.umur} Thn · {item.hubunganKeluarga}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${
                              isChild
                                ? 'bg-sky-50 text-sky-700 border-sky-200'
                                : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            }`}
                          >
                            {isChild ? 'Anak / Balita' : 'Remaja / Dewasa'}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-600">
                          <AlertCircle className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span>
                            Sektor {item.sektor} ({item.unit}) · Lahir {item.tanggalLahir}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-[10px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                          Tgl Baptis Kosong
                        </span>
                        <div className="flex items-center gap-1.5">
                          {waLink ? (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-semibold text-[11px] transition-colors"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>Konfirmasi WA</span>
                            </a>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">No HP kosong</span>
                          )}
                          {onOpenKtp && (
                            <button
                              onClick={() => onOpenKtp(item)}
                              className="p-1 rounded-lg hover:bg-amber-50 text-slate-600 hover:text-amber-700 transition-colors"
                              title="Lihat Profil & e-KTP"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

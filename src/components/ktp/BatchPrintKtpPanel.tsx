import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Jemaat } from '../../types';
import { BarcodeRenderer } from '../BarcodeRenderer';
import { exportBatchKtpPagesToPDF } from '../../services/exportService';
import {
  Search,
  Printer,
  Download,
  CheckSquare,
  Square,
  UserCheck,
  Scissors,
  Layers,
  Filter,
  Camera,
  Trash2,
  Sparkles,
} from 'lucide-react';

const formatShortDate = (iso?: string) => {
  if (!iso) return '-';
  const p = iso.split('-');
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : iso;
};

export const BatchPrintKtpPanel: React.FC = () => {
  const { jemaat, addAuditLog, addToast } = useApp();

  const [selectedSektor, setSelectedSektor] = useState<string>('SEMUA');
  const [selectedUnit, setSelectedUnit] = useState<string>('SEMUA');
  const [selectedWadah, setSelectedWadah] = useState<string>('SEMUA');
  const [activeOnly, setActiveOnly] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [photoColor, setPhotoColor] = useState<'blue' | 'red'>('blue');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    jemaat.filter((j) => j.statusKeanggotaan !== 'Dinonaktifkan').slice(0, 8).map((j) => j.id)
  );
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const ketuaPhmj = useMemo(
    () => jemaat.find((j) => j.jabatanStruktural === 'Ketua PHMJ') || null,
    [jemaat]
  );

  const filteredCandidates = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return jemaat.filter((j) => {
      if (activeOnly && j.statusKeanggotaan === 'Dinonaktifkan') return false;
      if (selectedSektor !== 'SEMUA' && j.sektor !== selectedSektor) return false;
      if (selectedUnit !== 'SEMUA' && j.unit !== selectedUnit) return false;
      if (selectedWadah !== 'SEMUA' && j.wadahKategorial !== selectedWadah) return false;
      if (q) {
        const match =
          j.nama.toLowerCase().includes(q) ||
          j.nik.includes(q) ||
          j.nkk.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [jemaat, activeOnly, selectedSektor, selectedUnit, selectedWadah, searchTerm]);

  const selectedMembers = useMemo(() => {
    const map = new Map(jemaat.map((j) => [j.id, j]));
    return selectedIds.map((id) => map.get(id)).filter((j): j is Jemaat => Boolean(j));
  }, [jemaat, selectedIds]);

  // Chunk into A4 pages of 8 cards (2 columns x 4 rows)
  const pages = useMemo(() => {
    const result: Jemaat[][] = [];
    for (let i = 0; i < selectedMembers.length; i += 8) {
      result.push(selectedMembers.slice(i, i + 8));
    }
    return result;
  }, [selectedMembers]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllFiltered = () => {
    const ids = filteredCandidates.map((j) => j.id);
    setSelectedIds(ids);
    addToast('info', 'Pilihan Diperbarui', `${ids.length} jemaat sesuai filter dipilih untuk cetak massal.`);
  };

  const selectOnlyWithPhoto = () => {
    const ids = filteredCandidates.filter((j) => Boolean(j.fotoUrl)).map((j) => j.id);
    setSelectedIds(ids);
    addToast(
      ids.length > 0 ? 'info' : 'warning',
      'Filter Pas Foto',
      ids.length > 0
        ? `${ids.length} jemaat yang sudah memiliki Pas Foto dipilih.`
        : 'Belum ada jemaat pada filter ini yang mengunggah Pas Foto.'
    );
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const handleBatchDownloadPdf = async () => {
    if (selectedMembers.length === 0) {
      addToast('warning', 'Belum Ada Kartu Dipilih', 'Pilih minimal 1 jemaat terlebih dahulu.');
      return;
    }
    setIsExportingPdf(true);
    const pageIds = pages.map((_, idx) => `batch-ktp-page-${idx}`);
    const filterLabel =
      selectedUnit !== 'SEMUA'
        ? selectedUnit
        : selectedSektor !== 'SEMUA'
        ? selectedSektor
        : 'Semua_Sektor';
    const filename = `Batch_eKTP_${filterLabel}_${selectedMembers.length}Kartu_${new Date()
      .toISOString()
      .slice(0, 10)}`;

    const ok = await exportBatchKtpPagesToPDF(pageIds, filename);
    setIsExportingPdf(false);
    if (ok) {
      addToast(
        'success',
        'PDF A4 Massal Siap',
        `${selectedMembers.length} kartu (${pages.length} halaman A4) berhasil diunduh.`
      );
      addAuditLog(
        'CETAK_BATCH_KTP',
        `Mengunduh PDF Cetak Massal ${selectedMembers.length} e-KTP Jemaat (${pages.length} halaman A4, filter: ${filterLabel})`
      );
    } else {
      addToast('error', 'Gagal Ekspor PDF', 'Terjadi kendala saat membuat dokumen PDF massal.');
    }
  };

  const handleBatchPrint = () => {
    if (selectedMembers.length === 0) {
      addToast('warning', 'Belum Ada Kartu Dipilih', 'Pilih minimal 1 jemaat terlebih dahulu.');
      return;
    }
    addAuditLog(
      'CETAK_BATCH_KTP',
      `Mencetak langsung (Print A4) ${selectedMembers.length} e-KTP Jemaat (${pages.length} halaman)`
    );
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Control & Filter Panel (Hidden when printing) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 no-print">
        {/* Left: Filter + Checklist */}
        <div className="lg:col-span-5 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Filter className="w-4 h-4 text-amber-600" />
              <span>1. Pilih Jemaat / Sektor / Unit</span>
            </h3>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900">
              {selectedMembers.length} Dipilih ({pages.length} Hal A4)
            </span>
          </div>

          {/* Filter Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <select
              value={selectedSektor}
              onChange={(e) => {
                setSelectedSektor(e.target.value);
                setSelectedUnit('SEMUA');
              }}
              aria-label="Filter Sektor Batch KTP"
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
            >
              <option value="SEMUA">Semua Sektor</option>
              <option value="Filadelfia">Filadelfia</option>
              <option value="Petra">Petra</option>
            </select>

            <select
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value)}
              aria-label="Filter Unit Batch KTP"
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
            >
              <option value="SEMUA">Semua Unit</option>
              {(selectedSektor === 'SEMUA' || selectedSektor === 'Filadelfia') && (
                <>
                  <option value="Rehobot">Rehobot (Filadelfia)</option>
                  <option value="Silo">Silo (Filadelfia)</option>
                </>
              )}
              {(selectedSektor === 'SEMUA' || selectedSektor === 'Petra') && (
                <>
                  <option value="Pniel">Pniel (Petra)</option>
                  <option value="Siloam">Siloam (Petra)</option>
                </>
              )}
            </select>

            <select
              value={selectedWadah}
              onChange={(e) => setSelectedWadah(e.target.value)}
              aria-label="Filter Wadah Batch KTP"
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
            >
              <option value="SEMUA">Semua Wadah</option>
              <option value="PAR">PAR</option>
              <option value="PP">PP</option>
              <option value="PERPRI">PERPRI</option>
              <option value="PERWATA">PERWATA</option>
              <option value="LANSIA">LANSIA</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nama / NIK / NKK..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={activeOnly}
                onChange={(e) => setActiveOnly(e.target.checked)}
                className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
              <span>Hanya Aktif</span>
            </label>
          </div>

          {/* Bulk Quick Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={selectAllFiltered}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Pilih Semua ({filteredCandidates.length})</span>
            </button>
            <button
              type="button"
              onClick={selectOnlyWithPhoto}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 transition-colors"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Yg Ada Pas Foto</span>
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Kosongkan</span>
            </button>
          </div>

          {/* Member Checklist */}
          <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto pr-1 border border-slate-200/80 rounded-xl">
            {filteredCandidates.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Tidak ada jemaat sesuai filter.
              </div>
            ) : (
              filteredCandidates.map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex items-center justify-between gap-2.5 px-3 py-2 cursor-pointer transition-colors ${
                      checked ? 'bg-amber-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          toggleSelect(item.id);
                        }}
                        className="text-amber-600 shrink-0"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-amber-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                      <div className="min-w-0" onClick={() => toggleSelect(item.id)}>
                        <div className="text-xs font-semibold text-slate-900 truncate flex items-center gap-1.5">
                          <span>{item.nama}</span>
                          {item.fotoUrl && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold">
                              FOTO ✓
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {item.nik || 'Belum ada NIK'} · {item.sektor} ({item.unit}) · {item.wadahKategorial}
                        </div>
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Print Config & Export Actions */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-amber-600 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Cetak Massal Lembar A4 (8 Kartu / Halaman)</span>
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  Tata Letak Siap Cetak, Gunting &amp; Laminating
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Setiap halaman A4 Portrait tersusun rapi dalam grid 2 kolom × 4 baris (8 kartu e-KTP proporsi standar ISO ID-1) lengkap dengan garis potong putus-putus untuk Sekretariat.
                </p>
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-500 uppercase">Kartu Terpilih</span>
                <div className="text-xl font-black font-mono text-slate-900 mt-0.5">
                  {selectedMembers.length}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-500 uppercase">Total Lembar A4</span>
                <div className="text-xl font-black font-mono text-amber-700 mt-0.5">
                  {pages.length} <span className="text-xs font-normal text-slate-500">Hal</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-500 uppercase">Dengan Pas Foto</span>
                <div className="text-xl font-black font-mono text-emerald-700 mt-0.5">
                  {selectedMembers.filter((m) => Boolean(m.fotoUrl)).length}
                </div>
              </div>
            </div>

            {/* Photo fallback background toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <span className="font-semibold text-slate-700">
                Latar Fallback (Jika Belum Ada Pas Foto):
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPhotoColor('blue')}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                    photoColor === 'blue'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  Biru (Genap)
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoColor('red')}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                    photoColor === 'red'
                      ? 'bg-rose-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  Merah (Ganjil)
                </button>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <Scissors className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Tip Percetakan: Gunakan kertas PVC Inkjet / Art Paper 260gsm ukuran A4 tanpa margin tambahan (<em>Scale 100%</em>) agar kartu mudah digunting mengikuti garis putus-putus.
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handleBatchDownloadPdf}
              disabled={isExportingPdf || selectedMembers.length === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>
                {isExportingPdf
                  ? `Menyusun ${pages.length} Hal PDF...`
                  : `Download PDF A4 (${selectedMembers.length} Kartu)`}
              </span>
            </button>
            <button
              type="button"
              onClick={handleBatchPrint}
              disabled={selectedMembers.length === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 shadow-sm transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Langsung (Print A4)</span>
            </button>
          </div>
        </div>
      </div>

      {/* PRINTABLE A4 PREVIEW AREA */}
      <div id="batch-ktp-printable" className="space-y-6">
        {pages.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 py-16 text-center text-slate-400 no-print">
            <Sparkles className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm font-semibold text-slate-600">
              Belum ada jemaat dipilih untuk pratinjau lembar cetak A4.
            </p>
            <p className="text-xs mt-1">
              Centang anggota atau klik tombol &quot;Pilih Semua&quot; di panel sebelah kiri.
            </p>
          </div>
        ) : (
          pages.map((chunk, pageIndex) => (
            <div
              key={`page-${pageIndex}`}
              id={`batch-ktp-page-${pageIndex}`}
              className="batch-ktp-page bg-white text-slate-900 mx-auto shadow-md border border-slate-300 rounded-lg p-4 sm:p-5"
              style={{
                width: '100%',
                maxWidth: '794px', // ~A4 portrait width at 96dpi
              }}
            >
              {/* Page Top Header */}
              <div className="flex items-center justify-between border-b border-slate-300 pb-2 mb-3 text-[10px] text-slate-600">
                <div className="font-bold uppercase tracking-wider text-slate-900">
                  GPI PAPUA · KLASIS SORONG · JEMAAT GETSEMANI — LEMBAR CETAK MASSAL e-KTP
                </div>
                <div className="font-mono">
                  Hal {pageIndex + 1}/{pages.length} · {chunk.length} Kartu
                </div>
              </div>

              {/* 2x4 Grid of Compact Dukcapil Cards with Cut Guides */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {chunk.map((member) => (
                  <div
                    key={member.id}
                    className="p-1 border border-dashed border-slate-400 rounded-[12px] bg-white"
                  >
                    <div
                      className="w-full rounded-[10px] border border-sky-900/40 p-2.5 text-slate-950 relative overflow-hidden flex flex-col justify-between"
                      style={{
                        aspectRatio: '85.6 / 53.98',
                        background:
                          'linear-gradient(135deg, #b8dcf6 0%, #7bc0ec 45%, #589fe0 78%, #90cbf5 100%)',
                      }}
                    >
                      {/* Micro pattern */}
                      <div
                        className="absolute inset-0 pointer-events-none opacity-20"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(30, 64, 175, 0.1) 4px, rgba(30, 64, 175, 0.1) 5px)',
                        }}
                      />

                      {/* Card Top Title */}
                      <div className="relative text-center border-b border-sky-900/35 pb-0.5 leading-tight">
                        <div className="text-[8.5px] font-black tracking-widest uppercase font-serif text-slate-950">
                          GPI PAPUA · KLASIS SORONG
                        </div>
                        <div className="text-[7.5px] font-bold tracking-wider uppercase text-sky-950">
                          JEMAAT GETSEMANI · KARTU ANGGOTA JEMAAT
                        </div>
                      </div>

                      {/* NIK */}
                      <div className="relative mt-1 flex items-center text-[9px] font-mono font-black text-slate-950 leading-none">
                        <span className="w-16 text-[7.5px] font-sans font-bold uppercase text-slate-800">
                          NIK
                        </span>
                        <span className="tracking-wider">: {member.nik || '-'}</span>
                      </div>

                      {/* Body Split */}
                      <div className="relative mt-1 grid grid-cols-12 gap-1.5 flex-1 items-center">
                        <div className="col-span-8 space-y-[2px] text-[7.5px] leading-tight text-slate-950">
                          <div className="flex">
                            <span className="w-16 text-slate-800 shrink-0">Nama</span>
                            <span className="font-bold uppercase truncate">: {member.nama}</span>
                          </div>
                          <div className="flex">
                            <span className="w-16 text-slate-800 shrink-0">TTL</span>
                            <span className="uppercase truncate">
                              : {member.tempatLahir}, {formatShortDate(member.tanggalLahir)}
                            </span>
                          </div>
                          <div className="flex">
                            <span className="w-16 text-slate-800 shrink-0">JK / Gol</span>
                            <span className="uppercase truncate">
                              : {member.jenisKelamin === 'Laki-laki' ? 'LAKI-LAKI' : 'PEREMPUAN'} · {member.golonganDarah}
                            </span>
                          </div>
                          <div className="flex">
                            <span className="w-16 text-slate-800 shrink-0">Sektor/Unit</span>
                            <span className="font-bold uppercase text-sky-950 truncate">
                              : {member.sektor} / {member.unit}
                            </span>
                          </div>
                          <div className="flex">
                            <span className="w-16 text-slate-800 shrink-0">Wadah</span>
                            <span className="font-bold uppercase truncate">
                              : {member.wadahKategorial} ({member.statusKeanggotaan})
                            </span>
                          </div>
                          <div className="flex">
                            <span className="w-16 text-slate-800 shrink-0">Alamat</span>
                            <span className="uppercase truncate">: {member.alamat || '-'}</span>
                          </div>
                        </div>

                        {/* Photo + Sign */}
                        <div className="col-span-4 flex flex-col items-center justify-center">
                          <div
                            className={`w-12 h-16 rounded border border-white/90 shadow-xs overflow-hidden flex flex-col items-center justify-center text-white ${
                              photoColor === 'blue'
                                ? 'bg-gradient-to-b from-blue-600 to-blue-800'
                                : 'bg-gradient-to-b from-rose-600 to-rose-800'
                            }`}
                          >
                            {member.fotoUrl ? (
                              <img
                                src={member.fotoUrl}
                                alt={member.nama}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <>
                                <UserCheck className="w-5 h-5 opacity-90" />
                                <span className="text-[5.5px] font-bold uppercase mt-0.5">
                                  3x4
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-center text-[5.5px] leading-tight mt-0.5 text-slate-900">
                            <div className="font-bold uppercase">KETUA PHMJ</div>
                            <div className="font-bold underline truncate max-w-[78px]">
                              {ketuaPhmj ? ketuaPhmj.nama : 'PHMJ GETSEMANI'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Bottom Barcode NKK */}
                      <div className="relative mt-1 pt-0.5 border-t border-sky-900/25 flex items-center justify-between px-1.5 bg-white/75 rounded">
                        <span className="text-[6.5px] font-mono font-bold text-slate-800">
                          NKK: {member.nkk}
                        </span>
                        <BarcodeRenderer value={member.nkk} width={0.75} height={13} fontSize={6} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

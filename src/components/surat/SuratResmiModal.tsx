import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Jemaat } from '../../types';
import { BarcodeRenderer } from '../BarcodeRenderer';
import { exportElementToPDF } from '../../services/exportService';
import {
  X,
  Printer,
  Download,
  FileText,
  ArrowRightLeft,
  UserCheck,
} from 'lucide-react';

export type JenisSuratResmi = 'ATESTASI_PINDAH' | 'KETERANGAN_ANGGOTA';

interface SuratResmiModalProps {
  isOpen: boolean;
  onClose: () => void;
  jemaat: Jemaat | null;
  defaultJenis?: JenisSuratResmi;
  defaultKeperluan?: string;
}

export const SuratResmiModal: React.FC<SuratResmiModalProps> = ({
  isOpen,
  onClose,
  jemaat: targetJemaat,
  defaultJenis,
  defaultKeperluan,
}) => {
  const { jemaat: allJemaat, addAuditLog, addToast } = useApp();

  const initialJenis: JenisSuratResmi =
    defaultJenis ||
    (targetJemaat?.statusMutasi === 'Akan Mutasi' ||
    targetJemaat?.statusMutasi === 'Sudah Mutasi'
      ? 'ATESTASI_PINDAH'
      : 'KETERANGAN_ANGGOTA');

  const [jenisSurat, setJenisSurat] = useState<JenisSuratResmi>(initialJenis);
  const [nomorSurat, setNomorSurat] = useState(() => {
    const now = new Date();
    const romanMonths = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    const seq = String(Math.floor(10 + Math.random() * 89)).padStart(3, '0');
    return `${seq}/PHMJ-GETS/${romanMonths[now.getMonth()]}/${now.getFullYear()}`;
  });
  const [tujuanAtauKeperluan, setTujuanAtauKeperluan] = useState(
    defaultKeperluan ||
      targetJemaat?.rencanaMutasiDetail ||
      (initialJenis === 'ATESTASI_PINDAH'
        ? 'GPI Papua Jemaat Tujuan (Mutasi Pindah Domisili / Tugas)'
        : 'Administrasi Kepegawaian / Pendidikan / Pernikahan Gerejawi')
  );
  const [catatanTambahan, setCatatanTambahan] = useState(
    'Yang bersangkutan selama menjadi warga jemaat GPI Papua Getsemani Sorong berkelakuan baik dan aktif dalam persekutuan.'
  );
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const ketuaPhmj = useMemo(
    () => allJemaat.find((j) => j.jabatanStruktural === 'Ketua PHMJ'),
    [allJemaat]
  );
  const sekretarisPhmj = useMemo(
    () => allJemaat.find((j) => j.jabatanStruktural === 'Sekretaris PHMJ'),
    [allJemaat]
  );

  if (!isOpen || !targetJemaat) return null;

  const formattedTanggalSurat = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    const prefix = jenisSurat === 'ATESTASI_PINDAH' ? 'Surat_Atestasi' : 'Surat_Keterangan_Jemaat';
    const ok = await exportElementToPDF(
      'surat-resmi-printable',
      `${prefix}_${targetJemaat.nama.replace(/\s+/g, '_')}_${targetJemaat.nik || targetJemaat.id}`,
      'p',
      'a4'
    );
    setIsExportingPdf(false);
    if (ok) {
      addAuditLog(
        'CETAK_SURAT',
        `Mengunduh PDF ${jenisSurat === 'ATESTASI_PINDAH' ? 'Surat Atestasi Keluar' : 'Surat Keterangan Anggota'} a.n. ${targetJemaat.nama} (No: ${nomorSurat})`
      );
      addToast('success', 'Surat PDF Diunduh', 'Dokumen surat resmi gereja siap digunakan.');
    }
  };

  const handlePrint = () => {
    addAuditLog(
      'CETAK_SURAT',
      `Mencetak ${jenisSurat === 'ATESTASI_PINDAH' ? 'Surat Atestasi Keluar' : 'Surat Keterangan Anggota'} a.n. ${targetJemaat.nama} (No: ${nomorSurat})`
    );
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-300 overflow-hidden my-4 flex flex-col max-h-[94vh] text-slate-900">
        {/* Top Controls Bar */}
        <div className="px-5 py-3.5 bg-[#0a0a0d] border-b border-amber-500/30 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-bold text-sm text-amber-200">
                Generator Surat Resmi Gereja (Otomatis)
              </h3>
              <p className="text-[11px] text-zinc-400">
                a.n. {targetJemaat.nama} · NIK: {targetJemaat.nik || 'Belum dilengkapi'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{isExportingPdf ? 'Menyiapkan PDF...' : 'Unduh PDF (A4)'}</span>
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Configuration Bar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs shrink-0">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Jenis Surat Resmi</label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setJenisSurat('KETERANGAN_ANGGOTA')}
                className={`px-2.5 py-1.5 rounded-lg font-semibold flex items-center justify-center gap-1 border transition-colors ${
                  jenisSurat === 'KETERANGAN_ANGGOTA'
                    ? 'bg-slate-900 text-amber-300 border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Ket. Jemaat</span>
              </button>
              <button
                type="button"
                onClick={() => setJenisSurat('ATESTASI_PINDAH')}
                className={`px-2.5 py-1.5 rounded-lg font-semibold flex items-center justify-center gap-1 border transition-colors ${
                  jenisSurat === 'ATESTASI_PINDAH'
                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Atestasi Pindah</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Nomor Surat PHMJ</label>
            <input
              type="text"
              value={nomorSurat}
              onChange={(e) => setNomorSurat(e.target.value)}
              className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {jenisSurat === 'ATESTASI_PINDAH' ? 'Jemaat / Klasis Tujuan' : 'Keperluan Surat'}
            </label>
            <input
              type="text"
              value={tujuanAtauKeperluan}
              onChange={(e) => setTujuanAtauKeperluan(e.target.value)}
              className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block font-semibold text-slate-700 mb-1">Catatan Keterangan Tambahan</label>
            <input
              type="text"
              value={catatanTambahan}
              onChange={(e) => setCatatanTambahan(e.target.value)}
              className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
            />
          </div>
        </div>

        {/* Printable A4 Sheet Preview */}
        <div className="p-4 sm:p-6 overflow-y-auto bg-slate-200/70 flex justify-center">
          <div
            id="surat-resmi-printable"
            className="bg-white w-full max-w-[760px] p-8 sm:p-10 shadow-lg border border-slate-300 text-slate-950 space-y-5 font-serif"
          >
            {/* KOP SURAT RESMI GPI PAPUA */}
            <div className="flex items-center justify-between border-b-4 border-double border-slate-900 pb-4">
              <div className="flex items-center gap-4">
                <img
                  src="/src/assets/images/church_emblem_1794476998536.jpg"
                  alt="Logo GPI Papua"
                  className="w-16 h-16 rounded-full border-2 border-amber-600 object-cover"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <div className="text-xs font-bold uppercase tracking-widest text-slate-700">
                    GEREJA PROTESTAN INDONESIA DI PAPUA (GPI PAPUA)
                  </div>
                  <div className="text-base sm:text-lg font-black uppercase tracking-wide text-slate-950">
                    KLASIS SORONG · JEMAAT GETSEMANI
                  </div>
                  <div className="text-[11px] text-slate-600 font-sans">
                    Sekretariat PHMJ: Jl. Ahmad Yani, Kota Sorong, Papua Barat Daya · Telp. (0951) 321-XXX
                  </div>
                </div>
              </div>
            </div>

            {/* JUDUL & NOMOR SURAT */}
            <div className="text-center pt-2 space-y-1">
              <h2 className="text-base sm:text-lg font-black uppercase underline underline-offset-4 tracking-wider">
                {jenisSurat === 'ATESTASI_PINDAH'
                  ? 'SURAT KETERANGAN PINDAH / ATESTASI JEMAAT'
                  : 'SURAT KETERANGAN ANGGOTA JEMAAT'}
              </h2>
              <p className="text-xs font-mono font-semibold text-slate-700">
                Nomor: {nomorSurat}
              </p>
            </div>

            {/* PARAGRAF PEMBUKA */}
            <div className="text-xs sm:text-sm leading-relaxed text-justify space-y-3 font-sans">
              <p>
                Salam sejahtera dalam kasih Tuhan Yesus Kristus. Pelaksana Harian Majelis Jemaat (PHMJ)
                GPI Papua Jemaat Getsemani Klasis Sorong dengan ini menerangkan dengan sesungguhnya bahwa:
              </p>

              {/* TABEL BIODATA ANGGOTA */}
              <div className="bg-slate-50 border border-slate-300 rounded-lg p-4">
                <table className="w-full text-xs sm:text-sm">
                  <tbody className="divide-y divide-slate-200/70">
                    <tr>
                      <td className="py-1.5 w-44 text-slate-600 font-medium">Nama Lengkap</td>
                      <td className="py-1.5 font-bold uppercase">: {targetJemaat.nama}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 text-slate-600 font-medium">NIK / NKK</td>
                      <td className="py-1.5 font-mono">
                        : {targetJemaat.nik || '-'} / {targetJemaat.nkk}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 text-slate-600 font-medium">Tempat, Tanggal Lahir</td>
                      <td className="py-1.5">
                        : {targetJemaat.tempatLahir}, {targetJemaat.tanggalLahir} ({targetJemaat.umur} tahun)
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 text-slate-600 font-medium">Jenis Kelamin</td>
                      <td className="py-1.5">: {targetJemaat.jenisKelamin}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 text-slate-600 font-medium">Sektor / Unit Pelayanan</td>
                      <td className="py-1.5 font-semibold">
                        : Sektor {targetJemaat.sektor} · Unit {targetJemaat.unit}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 text-slate-600 font-medium">Wadah / Status Anggota</td>
                      <td className="py-1.5">
                        : {targetJemaat.wadahKategorial} ({targetJemaat.statusKeanggotaan})
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 text-slate-600 font-medium">Status Sakramen</td>
                      <td className="py-1.5 font-mono text-xs">
                        : Baptis ({targetJemaat.tglBaptis || '-'}) · Sidi ({targetJemaat.tglSidi || '-'}) · Nikah ({targetJemaat.tglNikah || '-'})
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 text-slate-600 font-medium">Alamat Domisili</td>
                      <td className="py-1.5">: {targetJemaat.alamat}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {jenisSurat === 'ATESTASI_PINDAH' ? (
                <p>
                  Adalah benar warga jemaat terdaftar pada GPI Papua Jemaat Getsemani Sorong yang saat ini
                  mengajukan permohonan mutasi / pindah keanggotaan gerejawi ke:{' '}
                  <strong className="underline">{tujuanAtauKeperluan}</strong>. Dengan diterbitkannya surat
                  atestasi ini, kami menyerahkan pelayanan pastoral bagi saudara/i tersebut kepada Majelis Jemaat setempat.
                </p>
              ) : (
                <p>
                  Adalah benar terdaftar aktif sebagai warga jemaat pada GPI Papua Jemaat Getsemani Klasis Sorong.
                  Surat keterangan ini diterbitkan untuk keperluan:{' '}
                  <strong className="underline">{tujuanAtauKeperluan}</strong>.
                </p>
              )}

              {catatanTambahan && <p>{catatanTambahan}</p>}

              <p>
                Demikian surat keterangan resmi ini dibuat dengan sebenarnya agar dapat dipergunakan
                sebagaimana mestinya. Tuhan Yesus Kristus Sang Kepala Gereja senantiasa memberkati.
              </p>
            </div>

            {/* FOOTER BARCODE & TANDA TANGAN PHMJ */}
            <div className="pt-6 grid grid-cols-12 gap-4 items-end font-sans">
              <div className="col-span-4 space-y-1">
                <div className="text-[10px] font-mono text-slate-500 uppercase">
                  Verifikasi Arsip NKK:
                </div>
                <div className="p-2 border border-slate-200 rounded inline-block bg-white">
                  <BarcodeRenderer value={targetJemaat.nkk} width={1.1} height={26} fontSize={9} />
                </div>
              </div>

              <div className="col-span-4 text-center text-xs space-y-14">
                <div>
                  <p className="text-slate-600">Mengetahui,</p>
                  <p className="font-bold text-slate-900">Ketua PHMJ Getsemani</p>
                </div>
                <div className="font-bold underline uppercase">
                  {ketuaPhmj ? ketuaPhmj.nama : '........................................'}
                </div>
              </div>

              <div className="col-span-4 text-center text-xs space-y-14">
                <div>
                  <p className="text-slate-600">Sorong, {formattedTanggalSurat}</p>
                  <p className="font-bold text-slate-900">Sekretaris PHMJ Getsemani</p>
                </div>
                <div className="font-bold underline uppercase">
                  {sekretarisPhmj ? sekretarisPhmj.nama : '........................................'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import {
  downloadJemaatImportTemplate,
  downloadJemaatEditTemplate,
  parseJemaatImportFile,
  ParsedImportRow,
} from '../../services/exportService';
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Loader2,
  RefreshCw,
  FileEdit,
} from 'lucide-react';

interface ImportJemaatModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ImportJemaatModal: React.FC<ImportJemaatModalProps> = ({ isOpen, onClose }) => {
  const { jemaat, importJemaatBulk, addToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [parsedRows, setParsedRows] = useState<ParsedImportRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [fatalError, setFatalError] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importMode, setImportMode] = useState<'upsert' | 'skip_existing'>('upsert');

  if (!isOpen) return null;

  const newRows = parsedRows.filter((r) => !r.error && !r.isDuplicateInFile && !r.isExistingMatch);
  const updateRows = parsedRows.filter((r) => !r.error && !r.isDuplicateInFile && r.isExistingMatch);
  const skippedRows =
    importMode === 'upsert'
      ? parsedRows.filter((r) => !r.error && r.isDuplicateInFile)
      : parsedRows.filter((r) => !r.error && (r.isDuplicateInFile || r.isExistingMatch));
  const errorRows = parsedRows.filter((r) => !!r.error);

  const actionableRows = importMode === 'upsert' ? [...newRows, ...updateRows] : newRows;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setFatalError('');
    setParsedRows([]);
    setIsParsing(true);

    const res = await parseJemaatImportFile(file, jemaat);
    setIsParsing(false);

    if (res.fatalError) {
      setFatalError(res.fatalError);
    } else {
      setParsedRows(res.rows);
    }
    e.target.value = '';
  };

  const handleConfirmImport = async () => {
    if (actionableRows.length === 0) return;
    setIsImporting(true);
    const records = actionableRows.map((r) => ({
      ...r.data,
      targetId: r.targetId,
    }));
    const result = await importJemaatBulk(records, { mode: importMode });
    setIsImporting(false);
    if (result.added > 0 || result.updated > 0) {
      setParsedRows([]);
      setFileName('');
      onClose();
    }
  };

  const handleReset = () => {
    setParsedRows([]);
    setFileName('');
    setFatalError('');
  };

  const getConfirmButtonLabel = () => {
    if (importMode === 'upsert') {
      if (newRows.length > 0 && updateRows.length > 0) {
        return `Proses ${newRows.length} Baru & ${updateRows.length} Update`;
      }
      if (updateRows.length > 0) {
        return `Perbarui ${updateRows.length} Data Jemaat`;
      }
      return `Impor ${newRows.length} Data Baru`;
    }
    return `Impor ${newRows.length} Data Baru`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-[#121216] rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200 dark:border-amber-500/30 overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0a0a0d] border-b border-amber-500/30 text-white flex items-center justify-between shrink-0">
          <div>
            <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
              Percepatan Input &amp; Pembaruan Data Sekretariat
            </span>
            <h3 className="font-bold text-base text-amber-100 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
              <span>Impor &amp; Update Massal Data Jemaat (Excel / CSV)</span>
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs text-slate-700 dark:text-zinc-200">
          {/* Step 1: Download Template / Editable Current Data */}
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 space-y-3">
            <div>
              <h4 className="font-bold text-amber-950 dark:text-amber-200 text-sm">
                1. Pilih Format Excel (Tambah Baru atau Edit Data Saat Ini)
              </h4>
              <p className="text-amber-800 dark:text-amber-300/80 mt-0.5">
                Unduh <strong>Template Kosong</strong> untuk input anggota baru, atau unduh{' '}
                <strong>Data Saat Ini</strong> (dilengkapi kolom <code className="font-mono font-bold">ID Sistem</code>) untuk mengedit banyak data jemaat sekaligus di Excel lalu unggah kembali.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  downloadJemaatImportTemplate();
                  addToast(
                    'info',
                    'Template Kosong Diunduh',
                    'File Template_Impor_Jemaat_GPI_Getsemani.xlsx berhasil diunduh.'
                  );
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-xs transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Unduh Template Kosong (.xlsx)</span>
              </button>

              <button
                type="button"
                disabled={jemaat.length === 0}
                onClick={() => {
                  downloadJemaatEditTemplate(jemaat);
                  addToast(
                    'info',
                    'Data Edit Massal Diunduh',
                    `${jemaat.length} data jemaat diekspor ke format edit Excel (.xlsx).`
                  );
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-white shadow-xs transition-colors"
              >
                <FileEdit className="w-4 h-4" />
                <span>Unduh Data Saat Ini untuk Edit ({jemaat.length})</span>
              </button>
            </div>
          </div>

          {/* Mode Selector */}
          <div className="space-y-2">
            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
              2. Mode Pemrosesan Data yang Sudah Terdaftar
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setImportMode('upsert')}
                className={`text-left p-3.5 rounded-xl border transition-all ${
                  importMode === 'upsert'
                    ? 'bg-sky-50 dark:bg-sky-950/30 border-sky-500 ring-2 ring-sky-400/40'
                    : 'bg-slate-50 dark:bg-zinc-900/50 border-slate-200 dark:border-zinc-800 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                  <RefreshCw className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Update Data Lama + Tambah Baru</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-1">
                  Baris yang cocok via <strong>ID Sistem</strong> atau <strong>NIK</strong> akan diperbarui otomatis; data baru akan ditambahkan.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setImportMode('skip_existing')}
                className={`text-left p-3.5 rounded-xl border transition-all ${
                  importMode === 'skip_existing'
                    ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500 ring-2 ring-amber-400/40'
                    : 'bg-slate-50 dark:bg-zinc-900/50 border-slate-200 dark:border-zinc-800 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Hanya Tambah Baru (Lewati Data Lama)</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-1">
                  Hanya mengimpor anggota yang belum terdaftar. Data yang NIK/ID-nya sudah ada tidak akan diubah.
                </p>
              </button>
            </div>
          </div>

          {/* Step 3: Upload File */}
          <div className="space-y-2">
            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
              3. Unggah File Spreadsheet (.xlsx, .xls, atau .csv)
            </h4>

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 dark:border-amber-500/30 hover:border-amber-500 bg-slate-50 dark:bg-zinc-900/60 rounded-2xl p-6 text-center cursor-pointer transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              {isParsing ? (
                <div className="flex flex-col items-center gap-2 text-amber-600">
                  <Loader2 className="w-8 h-8 animate-spin" />
                  <span className="font-semibold">Membaca dan memvalidasi data spreadsheet...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div className="font-bold text-slate-800 dark:text-zinc-100 text-sm">
                    {fileName ? `File dipilih: ${fileName}` : 'Klik di sini untuk memilih file Excel atau CSV'}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Mendukung file .xlsx, .xls, dan .csv · Deteksi otomatis data baru, update, dan duplikat
                  </p>
                </div>
              )}
            </div>
          </div>

          {fatalError && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{fatalError}</span>
            </div>
          )}

          {/* Step 4: Preview Validation Results */}
          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                  4. Pratinjau &amp; Validasi Data ({parsedRows.length} Baris)
                </h4>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Baru: {newRows.length}
                  </span>
                  {importMode === 'upsert' && (
                    <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-800 border border-sky-300 flex items-center gap-1">
                      <RefreshCw className="w-3.5 h-3.5" />
                      Siap Update: {updateRows.length}
                    </span>
                  )}
                  {skippedRows.length > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Dilewati: {skippedRows.length}
                    </span>
                  )}
                  {errorRows.length > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Perlu Perbaikan: {errorRows.length}
                    </span>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden max-h-64 overflow-y-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-slate-100 dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 sticky top-0">
                    <tr>
                      <th className="py-2 px-3">Baris</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">NIK</th>
                      <th className="py-2 px-3">Nama Lengkap</th>
                      <th className="py-2 px-3">Sektor / Unit</th>
                      <th className="py-2 px-3">Wadah</th>
                      <th className="py-2 px-3">Catatan Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                    {parsedRows.map((row) => {
                      const isSkipped =
                        !row.error &&
                        (row.isDuplicateInFile || (row.isExistingMatch && importMode === 'skip_existing'));
                      const isUpdate =
                        !row.error && !row.isDuplicateInFile && row.isExistingMatch && importMode === 'upsert';

                      return (
                        <tr
                          key={row.rowIndex}
                          className={
                            row.error
                              ? 'bg-rose-50/70 dark:bg-rose-950/20'
                              : isSkipped
                              ? 'bg-amber-50/60 dark:bg-amber-950/20'
                              : isUpdate
                              ? 'bg-sky-50/60 dark:bg-sky-950/20'
                              : 'hover:bg-slate-50 dark:hover:bg-zinc-900/40'
                          }
                        >
                          <td className="py-2 px-3 font-mono text-slate-500">#{row.rowIndex}</td>
                          <td className="py-2 px-3">
                            {row.error ? (
                              <span className="font-bold text-rose-700 dark:text-rose-400">Gagal</span>
                            ) : row.isDuplicateInFile ? (
                              <span className="font-bold text-amber-700 dark:text-amber-400">Duplikat File</span>
                            ) : isSkipped ? (
                              <span className="font-bold text-amber-700 dark:text-amber-400">Dilewati</span>
                            ) : isUpdate ? (
                              <span className="font-bold text-sky-700 dark:text-sky-400">Update</span>
                            ) : (
                              <span className="font-bold text-emerald-700 dark:text-emerald-400">Baru</span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono">{row.data.nik || '-'}</td>
                          <td className="py-2 px-3 font-semibold">{row.data.nama || '-'}</td>
                          <td className="py-2 px-3">
                            {row.data.sektor} ({row.data.unit})
                          </td>
                          <td className="py-2 px-3 font-bold">{row.data.wadahKategorial}</td>
                          <td className="py-2 px-3 text-slate-600 dark:text-zinc-400">
                            {row.error ? (
                              <span className="text-rose-700 dark:text-rose-300 font-medium">{row.error}</span>
                            ) : row.isDuplicateInFile ? (
                              <span className="text-amber-700 dark:text-amber-300">
                                Baris duplikat di dalam file Excel (dilewati)
                              </span>
                            ) : isSkipped ? (
                              <span className="text-amber-700 dark:text-amber-300">
                                Data sudah ada di database (dilewati pada mode ini)
                              </span>
                            ) : isUpdate ? (
                              <span className="text-sky-700 dark:text-sky-300">
                                Memperbarui data {row.matchedExistingName || row.data.nama}
                                {row.warnings.length > 0 ? ` · ${row.warnings.join('; ')}` : ''}
                              </span>
                            ) : row.warnings.length > 0 ? (
                              <span>{row.warnings.join('; ')}</span>
                            ) : (
                              <span className="text-emerald-700 dark:text-emerald-400">Siap ditambahkan</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-zinc-900/80 border-t border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div>
            {parsedRows.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-zinc-200"
              >
                Pilih File Lain
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-200 bg-slate-200 dark:bg-zinc-800 hover:bg-slate-300"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={actionableRows.length === 0 || isImporting}
              onClick={handleConfirmImport}
              className="px-5 py-2 rounded-xl text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 shadow-xs"
            >
              {isImporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memproses Data...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{getConfirmButtonLabel()}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

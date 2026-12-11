import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import {
  downloadJemaatImportTemplate,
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

  if (!isOpen) return null;

  const validRows = parsedRows.filter((r) => !r.error && !r.isDuplicateNik);
  const duplicateRows = parsedRows.filter((r) => !r.error && r.isDuplicateNik);
  const errorRows = parsedRows.filter((r) => !!r.error);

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
    if (validRows.length === 0) return;
    setIsImporting(true);
    const records = validRows.map((r) => r.data);
    const result = await importJemaatBulk(records);
    setIsImporting(false);
    if (result.added > 0) {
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-[#121216] rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200 dark:border-amber-500/30 overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0a0a0d] border-b border-amber-500/30 text-white flex items-center justify-between shrink-0">
          <div>
            <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
              Percepatan Input Data Sekretariat
            </span>
            <h3 className="font-bold text-base text-amber-100 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
              <span>Impor Massal Data Jemaat (Excel / CSV)</span>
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
          {/* Step 1: Download Template */}
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-amber-950 dark:text-amber-200 text-sm">
                1. Gunakan Format Template Excel Resmi
              </h4>
              <p className="text-amber-800 dark:text-amber-300/80 mt-0.5">
                Unduh template resmi agar nama kolom (NIK, NKK, Nama Lengkap, Sektor, Unit, Sakramen) langsung cocok otomatis. NKK kosong akan dibuatkan otomatis.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadJemaatImportTemplate();
                addToast('info', 'Template Diunduh', 'File Template_Impor_Jemaat_GPI_Getsemani.xlsx berhasil diunduh.');
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-xs transition-colors shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Template (.xlsx)</span>
            </button>
          </div>

          {/* Step 2: Upload File */}
          <div className="space-y-2">
            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
              2. Unggah File Spreadsheet (.xlsx, .xls, atau .csv)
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
                    Mendukung file .xlsx, .xls, dan .csv · Deteksi otomatis duplikat NIK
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

          {/* Step 3: Preview Validation Results */}
          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                  3. Pratinjau & Validasi Data ({parsedRows.length} Baris)
                </h4>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Siap Impor: {validRows.length}
                  </span>
                  {duplicateRows.length > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Duplikat NIK (Dilewati): {duplicateRows.length}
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
                    {parsedRows.map((row) => (
                      <tr
                        key={row.rowIndex}
                        className={
                          row.error
                            ? 'bg-rose-50/70 dark:bg-rose-950/20'
                            : row.isDuplicateNik
                            ? 'bg-amber-50/60 dark:bg-amber-950/20'
                            : 'hover:bg-slate-50 dark:hover:bg-zinc-900/40'
                        }
                      >
                        <td className="py-2 px-3 font-mono text-slate-500">#{row.rowIndex}</td>
                        <td className="py-2 px-3">
                          {row.error ? (
                            <span className="font-bold text-rose-700 dark:text-rose-400">Gagal</span>
                          ) : row.isDuplicateNik ? (
                            <span className="font-bold text-amber-700 dark:text-amber-400">Duplikat</span>
                          ) : (
                            <span className="font-bold text-emerald-700 dark:text-emerald-400">Valid</span>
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
                          ) : row.isDuplicateNik ? (
                            <span className="text-amber-700 dark:text-amber-300">NIK sudah ada di database (akan dilewati)</span>
                          ) : row.warnings.length > 0 ? (
                            <span>{row.warnings.join('; ')}</span>
                          ) : (
                            <span className="text-emerald-700 dark:text-emerald-400">Siap diimpor</span>
                          )}
                        </td>
                      </tr>
                    ))}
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
              disabled={validRows.length === 0 || isImporting}
              onClick={handleConfirmImport}
              className="px-5 py-2 rounded-xl text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 shadow-xs"
            >
              {isImporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengimpor Data...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Impor {validRows.length} Data Valid</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

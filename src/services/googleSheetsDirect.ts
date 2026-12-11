import { SHEET_HEADERS } from './appsScriptTemplate';
import {
  AppDatabase,
  SheetHealthStatus,
  mapSheetUser,
  mapSheetJemaat,
  mapSheetKunjungan,
  mapSheetInventaris,
  mapSheetMutasi,
  mapSheetDiakonia,
  mapSheetAuditLog,
  toSheetPayload,
  saveLocalDatabase,
} from './api';
import { INITIAL_USERS } from './seedData';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const REQUIRED_SHEET_NAMES = [
  'Users',
  'Jemaat',
  'Kunjungan_Pastoral',
  'Inventaris',
  'Mutasi',
  'Diakonia_Penyaluran',
  'Audit_Logs',
] as const;

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

export function getSpreadsheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
}

function safeCell(val: unknown): string | number {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return val;
  const s = String(val);
  // Google Sheets single cell limit is 50,000 characters
  if (s.length > 48000) {
    return '';
  }
  return s;
}

function rowsToObjects(values: unknown[][], sheetName?: string): Record<string, unknown>[] {
  if (!Array.isArray(values) || values.length === 0) return [];
  const firstRow = values[0] || [];
  const firstCell = String(firstRow[0] || '').trim();
  const expectedHeaders = sheetName ? SHEET_HEADERS[sheetName] || [] : [];
  const expectedFirst = expectedHeaders[0] || '';

  // Detect if Row 1 is actually a data row (broken sheet missing header row, e.g. USR-03, JMT-01)
  const looksLikeDataRow =
    expectedFirst !== '' &&
    firstCell !== '' &&
    firstCell !== expectedFirst &&
    /^(USR-|JMT-|INV-|KNJ-|MTS-|DAK-|LOG-|\d{10,16}$)/i.test(firstCell);

  const headers = looksLikeDataRow
    ? expectedHeaders
    : firstRow.map((h) => String(h || '').trim());
  const startIdx = looksLikeDataRow ? 0 : 1;

  if (!looksLikeDataRow && values.length <= 1) return [];

  const objects: Record<string, unknown>[] = [];
  for (let i = startIdx; i < values.length; i++) {
    const row = values[i] || [];
    const obj: Record<string, unknown> = {};
    let hasContent = false;
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (!key) continue;
      const cell = row[c];
      if (cell !== undefined && cell !== null && String(cell).trim() !== '') {
        hasContent = true;
      }
      obj[key] = cell ?? '';
    }
    if (hasContent) objects.push(obj);
  }
  return objects;
}

function entitiesToMatrix(sheetName: string, items: Record<string, unknown>[]): (string | number)[][] {
  const headers = SHEET_HEADERS[sheetName] || [];
  const rows = items.map((item) => {
    const payload = toSheetPayload(sheetName, item);
    return headers.map((h) => safeCell(payload[h]));
  });
  return [headers, ...rows];
}

async function sheetsFetch(url: string, accessToken: string, options: RequestInit = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      (json as { error?: { message?: string } })?.error?.message ||
      `HTTP ${res.status} dari Google Sheets API`;
    const err = new Error(errMsg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return json;
}

/**
 * Creates a brand-new Google Spreadsheet pre-formatted with all 7 church tabs and headers
 */
export async function createChurchSpreadsheet(
  accessToken: string,
  title = 'Database Jemaat GPI Getsemani Sorong'
): Promise<{ spreadsheetId: string; title: string; url: string }> {
  const payload = {
    properties: {
      title,
      locale: 'id_ID',
      timeZone: 'Asia/Jayapura',
    },
    sheets: REQUIRED_SHEET_NAMES.map((sheetName) => ({
      properties: {
        title: sheetName,
        gridProperties: {
          frozenRowCount: 1,
        },
      },
    })),
  };

  const created = (await sheetsFetch(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  })) as {
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const spreadsheetId = created.spreadsheetId;

  // Write headers to all 7 tabs
  const valueUpdates = REQUIRED_SHEET_NAMES.map((sheetName) => ({
    range: `'${sheetName}'!A1`,
    values: [SHEET_HEADERS[sheetName]],
  }));

  await sheetsFetch(`${SHEETS_API_BASE}/${spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: valueUpdates,
    }),
  });

  // Format header rows cleanly (Navy background, bold white text)
  const formatRequests = (created.sheets || [])
    .filter((s) => s.properties?.sheetId !== undefined)
    .map((s) => ({
      repeatCell: {
        range: {
          sheetId: s.properties!.sheetId,
          startRowIndex: 0,
          endRowIndex: 1,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.05, green: 0.12, blue: 0.22 },
            textFormat: {
              foregroundColor: { red: 1, green: 1, blue: 1 },
              bold: true,
            },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    }));

  if (formatRequests.length > 0) {
    await sheetsFetch(`${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests: formatRequests }),
    }).catch(() => {});
  }

  return {
    spreadsheetId,
    title: created.properties?.title || title,
    url: getSpreadsheetUrl(spreadsheetId),
  };
}

/**
 * Inspects metadata and row health for all 7 required tabs in a Spreadsheet
 */
export async function checkSpreadsheetHealthDirect(
  accessToken: string,
  spreadsheetId: string
): Promise<{ title: string; health: SheetHealthStatus[] }> {
  const meta = (await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}?fields=properties.title,sheets.properties(sheetId,title)`,
    accessToken
  )) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const existingTitles = new Set(
    (meta.sheets || []).map((s) => s.properties?.title || '').filter(Boolean)
  );
  const spreadsheetTitle = meta.properties?.title || 'Spreadsheet Terhubung';

  const presentRequired = REQUIRED_SHEET_NAMES.filter((name) => existingTitles.has(name));
  const valuesMap = new Map<string, unknown[][]>();

  if (presentRequired.length > 0) {
    const rangesQuery = presentRequired
      .map((name) => `ranges=${encodeURIComponent(`'${name}'!A1:AZ`)}`)
      .join('&');
    const batchRes = (await sheetsFetch(
      `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?${rangesQuery}`,
      accessToken
    )) as { valueRanges?: Array<{ range?: string; values?: unknown[][] }> };

    (batchRes.valueRanges || []).forEach((vr, idx) => {
      const sheetName = presentRequired[idx];
      if (sheetName) {
        valuesMap.set(sheetName, vr.values || []);
      }
    });
  }

  const health: SheetHealthStatus[] = REQUIRED_SHEET_NAMES.map((sheetName) => {
    if (!existingTitles.has(sheetName)) {
      return {
        sheet: sheetName,
        rowCount: 0,
        status: 'empty_no_header',
        firstHeader: '',
        message: `Tab "${sheetName}" belum ada di Spreadsheet ini. Akan dibuat otomatis saat sinkronisasi kirim data.`,
      };
    }

    const values = valuesMap.get(sheetName) || [];
    if (values.length === 0 || !values[0] || values[0].length === 0) {
      return {
        sheet: sheetName,
        rowCount: 0,
        status: 'empty_no_header',
        firstHeader: '',
        message: `Tab "${sheetName}" masih kosong (belum ada header kolom baris 1).`,
      };
    }

    const firstHeader = String(values[0][0] || '').trim();
    const expectedFirst = SHEET_HEADERS[sheetName]?.[0] || '';
    const rowCount = Math.max(0, values.length - 1);

    if (firstHeader !== expectedFirst) {
      return {
        sheet: sheetName,
        rowCount,
        status: 'broken_header',
        firstHeader,
        message: `Header kolom A1 tab "${sheetName}" tertulis "${firstHeader}", seharusnya "${expectedFirst}".`,
      };
    }

    const expectedLen = SHEET_HEADERS[sheetName]?.length || 0;
    if (values[0].length < expectedLen) {
      return {
        sheet: sheetName,
        rowCount,
        status: 'ok',
        firstHeader,
        message: `Terhubung · ${rowCount} baris (kolom tambahan akan dilengkapi otomatis)`,
      };
    }

    return {
      sheet: sheetName,
      rowCount,
      status: 'ok',
      firstHeader,
      message: rowCount > 0 ? `Header valid (${firstHeader}) · ${rowCount} baris` : `Header valid (${firstHeader}) · Siap diisi`,
    };
  });

  return { title: spreadsheetTitle, health };
}

/**
 * Ensures all 7 required tabs exist in the connected spreadsheet and adds missing headers
 */
export async function ensureSpreadsheetStructureDirect(
  accessToken: string,
  spreadsheetId: string
): Promise<string> {
  const meta = (await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}?fields=properties.title,sheets.properties(sheetId,title)`,
    accessToken
  )) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const existingTitles = new Set(
    (meta.sheets || []).map((s) => s.properties?.title || '').filter(Boolean)
  );

  const missingTabs = REQUIRED_SHEET_NAMES.filter((name) => !existingTitles.has(name));
  if (missingTabs.length > 0) {
    await sheetsFetch(`${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: {
            properties: {
              title,
              gridProperties: { frozenRowCount: 1 },
            },
          },
        })),
      }),
    });
  }

  return meta.properties?.title || 'Spreadsheet Terhubung';
}

/**
 * Pulls all 7 sheets from the connected Google Spreadsheet using Google Sheets API v4
 */
export async function pullFromGoogleSheetsDirect(
  accessToken: string,
  spreadsheetId: string,
  currentDb: AppDatabase
): Promise<{ success: boolean; message: string; title: string; updatedDb: AppDatabase }> {
  const meta = (await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}?fields=properties.title,sheets.properties(title)`,
    accessToken
  )) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const title = meta.properties?.title || 'Google Spreadsheet';
  const existingTitles = new Set(
    (meta.sheets || []).map((s) => s.properties?.title || '').filter(Boolean)
  );
  const availableRequired = REQUIRED_SHEET_NAMES.filter((s) => existingTitles.has(s));

  if (availableRequired.length === 0) {
    return {
      success: false,
      title,
      message: `Spreadsheet "${title}" belum memiliki tab database GPI Getsemani (Users, Jemaat, dll). Klik "Kirim Semua Data ke Google Sheets" untuk menginisialisasinya.`,
      updatedDb: currentDb,
    };
  }

  const rangesQuery = availableRequired
    .map((name) => `ranges=${encodeURIComponent(`'${name}'!A1:AZ`)}`)
    .join('&');

  const batchRes = (await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?${rangesQuery}`,
    accessToken
  )) as { valueRanges?: Array<{ values?: unknown[][] }> };

  const sheetObjects = new Map<string, Record<string, unknown>[]>();
  (batchRes.valueRanges || []).forEach((vr, idx) => {
    const name = availableRequired[idx];
    if (name) {
      sheetObjects.set(name, rowsToObjects(vr.values || [], name));
    }
  });

  let updatedUsers = currentDb.users;
  let updatedJemaat = currentDb.jemaat;
  let updatedKunjungan = currentDb.kunjungan;
  let updatedInventaris = currentDb.inventaris;
  let updatedMutasi = currentDb.mutasi;
  let updatedDiakonia = currentDb.diakonia || [];
  let updatedAuditLogs = currentDb.auditLogs;

  const statsInfo: string[] = [];

  const usersRows = sheetObjects.get('Users') || [];
  if (usersRows.length > 0) {
    const mapped = usersRows.map(mapSheetUser).filter((u) => u.username !== '');
    if (mapped.length > 0) {
      const ids = new Set(mapped.map((u) => u.id));
      const missingDefaults = INITIAL_USERS.filter((iu) => !ids.has(iu.id));
      updatedUsers = [...mapped, ...missingDefaults];
      statsInfo.push(`${mapped.length} akun`);
    }
  }

  const jemaatRows = sheetObjects.get('Jemaat') || [];
  if (jemaatRows.length > 0) {
    const mapped = jemaatRows.map(mapSheetJemaat).filter((j) => j.nama !== '');
    if (mapped.length > 0) {
      const localById = new Map(currentDb.jemaat.map((j) => [j.id, j]));
      updatedJemaat = mapped.map((remoteJ) => {
        const localJ = localById.get(remoteJ.id);
        return {
          ...remoteJ,
          fotoUrl: remoteJ.fotoUrl || localJ?.fotoUrl,
          statusMutasi: remoteJ.statusMutasi || localJ?.statusMutasi || 'Normal',
          rencanaMutasiDetail: remoteJ.rencanaMutasiDetail || localJ?.rencanaMutasiDetail,
        };
      });
      statsInfo.push(`${updatedJemaat.length} jemaat`);
    }
  }

  const kunjRows = sheetObjects.get('Kunjungan_Pastoral') || [];
  if (kunjRows.length > 0) {
    const mapped = kunjRows.map(mapSheetKunjungan).filter((k) => k.keluargaTujuan !== '');
    if (mapped.length > 0) {
      updatedKunjungan = mapped;
      statsInfo.push(`${mapped.length} kunjungan`);
    }
  }

  const invRows = sheetObjects.get('Inventaris') || [];
  if (invRows.length > 0) {
    const mapped = invRows.map(mapSheetInventaris).filter((i) => i.namaBarang !== '');
    if (mapped.length > 0) {
      updatedInventaris = mapped;
      statsInfo.push(`${mapped.length} inventaris`);
    }
  }

  const mutRows = sheetObjects.get('Mutasi') || [];
  if (mutRows.length > 0) {
    const mapped = mutRows.map(mapSheetMutasi).filter((m) => m.nama !== '');
    if (mapped.length > 0) {
      updatedMutasi = mapped;
      statsInfo.push(`${mapped.length} mutasi`);
    }
  }

  const diakRows = sheetObjects.get('Diakonia_Penyaluran') || [];
  if (diakRows.length > 0) {
    const mapped = diakRows.map(mapSheetDiakonia).filter((d) => d.namaPenerima !== '');
    if (mapped.length > 0) {
      updatedDiakonia = mapped;
      statsInfo.push(`${mapped.length} diakonia`);
    }
  }

  const auditRows = sheetObjects.get('Audit_Logs') || [];
  if (auditRows.length > 0) {
    const mapped = auditRows.map(mapSheetAuditLog).filter((l) => l.description !== '');
    if (mapped.length > 0) {
      const existingIds = new Set((currentDb.auditLogs || []).map((l) => l.id));
      updatedAuditLogs = [
        ...(currentDb.auditLogs || []),
        ...mapped.filter((l) => !existingIds.has(l.id)),
      ]
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 300);
      statsInfo.push(`${mapped.length} audit log`);
    }
  }

  const now = new Date().toISOString();
  const updatedDb: AppDatabase = {
    users: updatedUsers,
    jemaat: updatedJemaat,
    kunjungan: updatedKunjungan,
    inventaris: updatedInventaris,
    mutasi: updatedMutasi,
    diakonia: updatedDiakonia,
    auditLogs: updatedAuditLogs,
    lastSync: now,
    isOnline: true,
  };

  saveLocalDatabase(updatedDb);

  return {
    success: true,
    title,
    message:
      statsInfo.length > 0
        ? `Tersinkron dari Google Sheets "${title}" (${statsInfo.join(', ')}).`
        : `Terhubung ke "${title}". Tab ditemukan, namun belum berisi baris data. Klik "Kirim Data ke Google Sheets" untuk mengisi data awal.`,
    updatedDb,
  };
}

/**
 * Pushes all 7 tables cleanly to Google Sheets via batchClear + batchUpdate
 * NOTE: Always obtain explicit user confirmation in UI before calling this mutating sync!
 */
export async function pushToGoogleSheetsDirect(
  accessToken: string,
  spreadsheetId: string,
  db: AppDatabase
): Promise<{
  success: boolean;
  title: string;
  pushedCounts: Record<string, number>;
}> {
  const title = await ensureSpreadsheetStructureDirect(accessToken, spreadsheetId);

  const tableMap: Record<string, Record<string, unknown>[]> = {
    Users: db.users as unknown as Record<string, unknown>[],
    Jemaat: db.jemaat as unknown as Record<string, unknown>[],
    Kunjungan_Pastoral: db.kunjungan as unknown as Record<string, unknown>[],
    Inventaris: db.inventaris as unknown as Record<string, unknown>[],
    Mutasi: db.mutasi as unknown as Record<string, unknown>[],
    Diakonia_Penyaluran: (db.diakonia || []) as unknown as Record<string, unknown>[],
    Audit_Logs: (db.auditLogs || []).slice(0, 200) as unknown as Record<string, unknown>[],
  };

  const clearRanges = REQUIRED_SHEET_NAMES.map((name) => `'${name}'!A1:AZ`);

  await sheetsFetch(`${SHEETS_API_BASE}/${spreadsheetId}/values:batchClear`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ ranges: clearRanges }),
  });

  const dataUpdates = REQUIRED_SHEET_NAMES.map((sheetName) => ({
    range: `'${sheetName}'!A1`,
    values: entitiesToMatrix(sheetName, tableMap[sheetName] || []),
  }));

  await sheetsFetch(`${SHEETS_API_BASE}/${spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: dataUpdates,
    }),
  });

  const pushedCounts: Record<string, number> = {
    Users: db.users.length,
    Jemaat: db.jemaat.length,
    Kunjungan_Pastoral: db.kunjungan.length,
    Inventaris: db.inventaris.length,
    Mutasi: db.mutasi.length,
    Diakonia_Penyaluran: (db.diakonia || []).length,
    Audit_Logs: Math.min(200, (db.auditLogs || []).length),
  };

  return {
    success: true,
    title,
    pushedCounts,
  };
}

function mergeById<T extends { id: string }>(localItems: T[], remoteItems: T[]): T[] {
  const byId = new Map<string, T>();
  for (const item of remoteItems) {
    if (item.id) byId.set(item.id, item);
  }
  for (const item of localItems) {
    if (item.id) {
      const existing = byId.get(item.id);
      byId.set(item.id, existing ? { ...existing, ...item } : item);
    }
  }
  return Array.from(byId.values());
}

/**
 * Automatically repairs the primary Spreadsheet (creating missing tabs, fixing broken/missing Row 1 headers,
 * applying dark-navy frozen header styling), merges any valid records from old/legacy Spreadsheets + current local DB,
 * and writes back the complete, clean 7-tab structure.
 */
export async function repairAndMergeSpreadsheetDirect(
  accessToken: string,
  primarySpreadsheetId: string,
  currentDb: AppDatabase,
  legacySpreadsheetIds: string[] = []
): Promise<{
  title: string;
  mergedDb: AppDatabase;
  pushedCounts: Record<string, number>;
  rescuedRemoteRows: number;
  createdTabs: string[];
}> {
  const allToInspect = Array.from(
    new Set([primarySpreadsheetId, ...legacySpreadsheetIds.filter(Boolean)])
  );

  let mergedUsers = [...currentDb.users];
  let mergedJemaat = [...currentDb.jemaat];
  let mergedKunjungan = [...currentDb.kunjungan];
  let mergedInventaris = [...currentDb.inventaris];
  let mergedMutasi = [...currentDb.mutasi];
  let mergedDiakonia = [...(currentDb.diakonia || [])];
  let mergedAuditLogs = [...(currentDb.auditLogs || [])];
  let rescuedRemoteRows = 0;

  for (const sheetId of allToInspect) {
    try {
      const pullRes = await pullFromGoogleSheetsDirect(accessToken, sheetId, {
        ...currentDb,
        users: [],
        jemaat: [],
        kunjungan: [],
        inventaris: [],
        mutasi: [],
        diakonia: [],
        auditLogs: [],
      });

      const remoteDb = pullRes.updatedDb;
      // Count rescued remote items (excluding fallback INITIAL_USERS)
      const remoteJCount = remoteDb.jemaat.length;
      const remoteKCount = remoteDb.kunjungan.length;
      const remoteICount = remoteDb.inventaris.length;
      const remoteMCount = remoteDb.mutasi.length;
      const remoteDCount = (remoteDb.diakonia || []).length;
      rescuedRemoteRows += remoteJCount + remoteKCount + remoteICount + remoteMCount + remoteDCount;

      if (remoteDb.users.length > 0) {
        mergedUsers = mergeById(mergedUsers, remoteDb.users);
      }
      if (remoteJCount > 0) {
        // Merge remote Jemaat while keeping rich local fotoUrl / statusMutasi if remote lacks it
        const localById = new Map(mergedJemaat.map((j) => [j.id, j]));
        const remoteEnhanced = remoteDb.jemaat.map((rj) => {
          const lj = localById.get(rj.id);
          return {
            ...rj,
            fotoUrl: rj.fotoUrl || lj?.fotoUrl,
            statusMutasi: rj.statusMutasi || lj?.statusMutasi || 'Normal',
            rencanaMutasiDetail: rj.rencanaMutasiDetail || lj?.rencanaMutasiDetail,
          };
        });
        mergedJemaat = mergeById(mergedJemaat, remoteEnhanced);
      }
      if (remoteKCount > 0) {
        mergedKunjungan = mergeById(mergedKunjungan, remoteDb.kunjungan);
      }
      if (remoteICount > 0) {
        mergedInventaris = mergeById(mergedInventaris, remoteDb.inventaris);
      }
      if (remoteMCount > 0) {
        mergedMutasi = mergeById(mergedMutasi, remoteDb.mutasi);
      }
      if (remoteDCount > 0) {
        mergedDiakonia = mergeById(mergedDiakonia, remoteDb.diakonia || []);
      }
      if (remoteDb.auditLogs && remoteDb.auditLogs.length > 0) {
        mergedAuditLogs = mergeById(mergedAuditLogs, remoteDb.auditLogs)
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 300);
      }
    } catch {
      // Skip unreadable spreadsheet safely without blocking the repair
    }
  }

  // Ensure all 7 required tabs exist on primarySpreadsheetId
  const metaBefore = (await sheetsFetch(
    `${SHEETS_API_BASE}/${primarySpreadsheetId}?fields=properties.title,sheets.properties(sheetId,title)`,
    accessToken
  )) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const existingTitles = new Set(
    (metaBefore.sheets || []).map((s) => s.properties?.title || '').filter(Boolean)
  );
  const createdTabs = REQUIRED_SHEET_NAMES.filter((name) => !existingTitles.has(name));

  if (createdTabs.length > 0) {
    await sheetsFetch(`${SHEETS_API_BASE}/${primarySpreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: createdTabs.map((title) => ({
          addSheet: {
            properties: {
              title,
              gridProperties: { frozenRowCount: 1 },
            },
          },
        })),
      }),
    });
  }

  const now = new Date().toISOString();
  const mergedDb: AppDatabase = {
    users: mergedUsers,
    jemaat: mergedJemaat,
    kunjungan: mergedKunjungan,
    inventaris: mergedInventaris,
    mutasi: mergedMutasi,
    diakonia: mergedDiakonia,
    auditLogs: mergedAuditLogs,
    lastSync: now,
    isOnline: true,
  };

  // Push repaired headers & unified data to all 7 tabs
  const pushResult = await pushToGoogleSheetsDirect(accessToken, primarySpreadsheetId, mergedDb);

  // Format Row 1 headers across all 7 tabs cleanly
  const metaAfter = (await sheetsFetch(
    `${SHEETS_API_BASE}/${primarySpreadsheetId}?fields=sheets.properties(sheetId,title)`,
    accessToken
  )) as {
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const formatRequests = (metaAfter.sheets || [])
    .filter((s) => s.properties?.sheetId !== undefined && REQUIRED_SHEET_NAMES.includes((s.properties?.title || '') as typeof REQUIRED_SHEET_NAMES[number]))
    .flatMap((s) => [
      {
        updateSheetProperties: {
          properties: {
            sheetId: s.properties!.sheetId,
            gridProperties: { frozenRowCount: 1 },
          },
          fields: 'gridProperties.frozenRowCount',
        },
      },
      {
        repeatCell: {
          range: {
            sheetId: s.properties!.sheetId,
            startRowIndex: 0,
            endRowIndex: 1,
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: { red: 0.05, green: 0.12, blue: 0.22 },
              textFormat: {
                foregroundColor: { red: 1, green: 1, blue: 1 },
                bold: true,
              },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      },
    ]);

  if (formatRequests.length > 0) {
    await sheetsFetch(`${SHEETS_API_BASE}/${primarySpreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests: formatRequests }),
    }).catch(() => {});
  }

  saveLocalDatabase(mergedDb);

  return {
    title: pushResult.title,
    mergedDb,
    pushedCounts: pushResult.pushedCounts,
    rescuedRemoteRows,
    createdTabs,
  };
}


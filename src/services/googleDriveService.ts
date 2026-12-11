const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

export const DRIVE_ROOT_FOLDER_NAME = 'Database Jemaat GPI Getsemani Sorong';
export const DRIVE_SUBFOLDER_JEMAAT = 'Foto Anggota Jemaat';
export const DRIVE_SUBFOLDER_INVENTARIS = 'Foto Inventaris Gereja';
export const DRIVE_SUBFOLDER_BERKAS = 'Berkas & Arsip Gereja';

export interface DriveFolderStructure {
  rootFolderId: string;
  rootFolderName: string;
  rootFolderUrl: string;
  fotoJemaatFolderId: string;
  fotoJemaatFolderUrl: string;
  fotoInventarisFolderId: string;
  fotoInventarisFolderUrl: string;
  berkasFolderId: string;
  berkasFolderUrl: string;
}

export interface DriveFileEntry {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  folderCategory: 'jemaat' | 'inventaris' | 'berkas';
}

export function getDriveFolderUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${folderId}`;
}

export function getDriveFileUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${fileId}/view`;
}

function escapeDriveQueryStr(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function driveFetch<T = unknown>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.body && !(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(options.headers || {}),
    },
  });

  if (res.status === 204) {
    return {} as T;
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      (json as { error?: { message?: string } })?.error?.message ||
      `HTTP ${res.status} dari Google Drive API`;
    const err = new Error(errMsg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return json as T;
}

async function verifyFolderExists(accessToken: string, folderId?: string): Promise<boolean> {
  if (!folderId) return false;
  try {
    const meta = await driveFetch<{ id: string; trashed?: boolean; mimeType?: string }>(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(folderId)}?fields=id,trashed,mimeType`,
      accessToken
    );
    return Boolean(
      meta.id &&
        !meta.trashed &&
        meta.mimeType === 'application/vnd.google-apps.folder'
    );
  } catch {
    return false;
  }
}

async function findFolderByName(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<{ id: string; webViewLink?: string } | null> {
  const safeName = escapeDriveQueryStr(name);
  const parentFilter = parentId ? ` and '${escapeDriveQueryStr(parentId)}' in parents` : '';
  const query = `mimeType = 'application/vnd.google-apps.folder' and name = '${safeName}' and trashed = false${parentFilter}`;

  const data = await driveFetch<{ files?: Array<{ id: string; webViewLink?: string }> }>(
    `${DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&pageSize=5`,
    accessToken
  );

  if (data.files && data.files.length > 0) {
    return data.files[0];
  }
  return null;
}

async function createFolder(
  accessToken: string,
  name: string,
  parentId?: string,
  description?: string
): Promise<{ id: string; webViewLink: string }> {
  const metadata: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
    ...(description ? { description } : {}),
    ...(parentId ? { parents: [parentId] } : {}),
  };

  const created = await driveFetch<{ id: string; webViewLink?: string }>(
    `${DRIVE_API_BASE}/files?fields=id,name,webViewLink`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(metadata),
    }
  );

  return {
    id: created.id,
    webViewLink: created.webViewLink || getDriveFolderUrl(created.id),
  };
}

async function ensureSingleFolder(
  accessToken: string,
  name: string,
  existingId?: string,
  parentId?: string,
  description?: string
): Promise<{ id: string; url: string }> {
  if (existingId && (await verifyFolderExists(accessToken, existingId))) {
    return { id: existingId, url: getDriveFolderUrl(existingId) };
  }

  const found = await findFolderByName(accessToken, name, parentId);
  if (found) {
    return { id: found.id, url: found.webViewLink || getDriveFolderUrl(found.id) };
  }

  const created = await createFolder(accessToken, name, parentId, description);
  return { id: created.id, url: created.webViewLink };
}

/**
 * Ensures the dedicated GPI Getsemani Sorong folder hierarchy exists in Google Drive:
 * - Database Jemaat GPI Getsemani Sorong/
 *   ├── Foto Anggota Jemaat/
 *   ├── Foto Inventaris Gereja/
 *   └── Berkas & Arsip Gereja/
 */
export async function ensureChurchDriveFolders(
  accessToken: string,
  existing?: Partial<DriveFolderStructure> | null
): Promise<DriveFolderStructure> {
  const root = await ensureSingleFolder(
    accessToken,
    DRIVE_ROOT_FOLDER_NAME,
    existing?.rootFolderId,
    undefined,
    'Folder utama penyimpanan berkas, pas foto jemaat, foto inventaris, dan arsip Aplikasi Database GPI Papua Jemaat Getsemani Sorong.'
  );

  const [jemaatSub, inventarisSub, berkasSub] = await Promise.all([
    ensureSingleFolder(
      accessToken,
      DRIVE_SUBFOLDER_JEMAAT,
      existing?.fotoJemaatFolderId,
      root.id,
      'Pas foto 3x4 dan foto profil warga jemaat GPI Getsemani Sorong.'
    ),
    ensureSingleFolder(
      accessToken,
      DRIVE_SUBFOLDER_INVENTARIS,
      existing?.fotoInventarisFolderId,
      root.id,
      'Dokumentasi foto aset & inventaris gedung gereja GPI Getsemani Sorong.'
    ),
    ensureSingleFolder(
      accessToken,
      DRIVE_SUBFOLDER_BERKAS,
      existing?.berkasFolderId,
      root.id,
      'Arsip cadangan JSON database, surat mutasi, dan dokumen pelayanan gereja.'
    ),
  ]);

  return {
    rootFolderId: root.id,
    rootFolderName: DRIVE_ROOT_FOLDER_NAME,
    rootFolderUrl: root.url,
    fotoJemaatFolderId: jemaatSub.id,
    fotoJemaatFolderUrl: jemaatSub.url,
    fotoInventarisFolderId: inventarisSub.id,
    fotoInventarisFolderUrl: inventarisSub.url,
    berkasFolderId: berkasSub.id,
    berkasFolderUrl: berkasSub.url,
  };
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const bstr = atob(parts[1] || '');
  const u8arr = new Uint8Array(bstr.length);
  for (let i = 0; i < bstr.length; i++) {
    u8arr[i] = bstr.charCodeAt(i);
  }
  return new Blob([u8arr], { type: mime });
}

export function sanitizeDriveFileName(rawName: string): string {
  return rawName
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Uploads a Blob, File, or DataURL into a specified Google Drive folder using multipart/form-data
 */
export async function uploadFileToDriveFolder(
  accessToken: string,
  options: {
    folderId: string;
    fileName: string;
    content: Blob | File | string;
    description?: string;
    category: 'jemaat' | 'inventaris' | 'berkas';
  }
): Promise<DriveFileEntry> {
  const blob =
    typeof options.content === 'string'
      ? options.content.startsWith('data:')
        ? dataUrlToBlob(options.content)
        : new Blob([options.content], { type: 'application/json' })
      : options.content;

  const cleanName = sanitizeDriveFileName(options.fileName);

  const metadata = {
    name: cleanName,
    parents: [options.folderId],
    ...(options.description ? { description: options.description } : {}),
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob, cleanName);

  const uploaded = await driveFetch<{
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    modifiedTime?: string;
    webViewLink?: string;
    thumbnailLink?: string;
  }>(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink`,
    accessToken,
    {
      method: 'POST',
      body: form,
    }
  );

  return {
    id: uploaded.id,
    name: uploaded.name,
    mimeType: uploaded.mimeType,
    size: uploaded.size,
    modifiedTime: uploaded.modifiedTime,
    webViewLink: uploaded.webViewLink || getDriveFileUrl(uploaded.id),
    thumbnailLink: uploaded.thumbnailLink,
    folderCategory: options.category,
  };
}

export async function listDriveFolderFiles(
  accessToken: string,
  folderId: string,
  category: 'jemaat' | 'inventaris' | 'berkas'
): Promise<DriveFileEntry[]> {
  const query = `'${escapeDriveQueryStr(folderId)}' in parents and trashed = false`;
  const data = await driveFetch<{
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime?: string;
      webViewLink?: string;
      thumbnailLink?: string;
    }>;
  }>(
    `${DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink)&orderBy=modifiedTime desc&pageSize=100`,
    accessToken
  );

  return (data.files || []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    size: f.size,
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink || getDriveFileUrl(f.id),
    thumbnailLink: f.thumbnailLink,
    folderCategory: category,
  }));
}

export async function deleteDriveFileById(
  accessToken: string,
  fileId: string
): Promise<void> {
  await driveFetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, accessToken, {
    method: 'DELETE',
  });
}

export interface DriveCandidateItem {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  suggestedTarget: 'root_sheet' | 'archive_sheet' | 'jemaat' | 'inventaris' | 'berkas';
  isChurchMatch: boolean;
  reason: string;
  selected: boolean;
}

const CHURCH_SHEET_KEYWORDS = [
  'getsemani',
  'jemaat',
  'gpi',
  'sorong',
  'diakonia',
  'inventaris',
  'mutasi',
  'kunjungan',
  'database',
  'warta',
];

const INVENTARIS_KEYWORDS = [
  'inventaris',
  'barang',
  'aset',
  'gereja',
  'sound',
  'inv-',
  'inv_',
  'kursi',
  'mimbar',
  'elektronik',
];

const JEMAAT_PHOTO_KEYWORDS = [
  'jemaat',
  'ktp',
  'pas foto',
  'pasfoto',
  'foto',
  'nik',
  'jmt-',
  'jmt_',
  'anggota',
  'kk',
];

/**
 * Moves a file or Spreadsheet from its current parent folder(s) into targetFolderId
 */
export async function moveDriveFileToFolder(
  accessToken: string,
  fileId: string,
  targetFolderId: string,
  knownParents?: string[]
): Promise<{ id: string; parents?: string[]; webViewLink?: string }> {
  let currentParents = knownParents;
  if (!currentParents || currentParents.length === 0) {
    const meta = await driveFetch<{ parents?: string[] }>(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=parents`,
      accessToken
    );
    currentParents = meta.parents || [];
  }

  // Already in target folder exclusively
  if (currentParents.includes(targetFolderId) && currentParents.length === 1) {
    return { id: fileId, parents: currentParents };
  }

  const removeParents = currentParents.filter((p) => p !== targetFolderId).join(',');
  const queryParams = new URLSearchParams({
    addParents: targetFolderId,
    fields: 'id,name,parents,webViewLink',
  });
  if (removeParents) {
    queryParams.set('removeParents', removeParents);
  }

  return driveFetch<{ id: string; parents?: string[]; webViewLink?: string }>(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?${queryParams.toString()}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({}),
    }
  );
}

/**
 * Scans the user's Google Drive for existing Google Spreadsheets, old church photos, backups,
 * and legacy folders outside the organized church folder structure so they can be automatically repaired and moved.
 */
export async function discoverLegacyDriveItems(
  accessToken: string,
  targetFolders: DriveFolderStructure,
  connectedSpreadsheetId?: string
): Promise<{
  spreadsheets: DriveCandidateItem[];
  files: DriveCandidateItem[];
  legacyFoldersCount: number;
}> {
  const managedFolderIds = new Set([
    targetFolders.rootFolderId,
    targetFolders.fotoJemaatFolderId,
    targetFolders.fotoInventarisFolderId,
    targetFolders.berkasFolderId,
  ]);

  const rawFilesRes = await driveFetch<{
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      parents?: string[];
      modifiedTime?: string;
      size?: string;
      webViewLink?: string;
    }>;
  }>(
    `${DRIVE_API_BASE}/files?q=${encodeURIComponent("'me' in owners and trashed = false")}&fields=files(id,name,mimeType,parents,modifiedTime,size,webViewLink)&orderBy=modifiedTime desc&pageSize=200`,
    accessToken
  );

  const allItems = rawFilesRes.files || [];

  // Map legacy folders (outside managedFolders) to check their names for classification
  const folderNameById = new Map<string, string>();
  let legacyFoldersCount = 0;

  for (const item of allItems) {
    if (item.mimeType === 'application/vnd.google-apps.folder') {
      folderNameById.set(item.id, item.name);
      const lower = item.name.toLowerCase();
      if (
        !managedFolderIds.has(item.id) &&
        CHURCH_SHEET_KEYWORDS.some((kw) => lower.includes(kw))
      ) {
        legacyFoldersCount++;
      }
    }
  }

  const spreadsheets: DriveCandidateItem[] = [];
  const files: DriveCandidateItem[] = [];
  let assignedPrimarySheet = false;

  // First pass: check if connectedSpreadsheetId exists in allItems so it can be prioritized as primary
  const hasConnectedInList = Boolean(
    connectedSpreadsheetId && allItems.some((i) => i.id === connectedSpreadsheetId)
  );

  for (const item of allItems) {
    if (item.mimeType === 'application/vnd.google-apps.folder') continue;

    const parents = item.parents || [];
    const lowerName = item.name.toLowerCase();
    const parentNames = parents.map((p) => (folderNameById.get(p) || '').toLowerCase()).join(' ');
    const inLegacyChurchFolder = CHURCH_SHEET_KEYWORDS.some((kw) => parentNames.includes(kw));

    // Google Spreadsheets
    if (item.mimeType === 'application/vnd.google-apps.spreadsheet') {
      const matchesChurch =
        item.id === connectedSpreadsheetId ||
        CHURCH_SHEET_KEYWORDS.some((kw) => lowerName.includes(kw)) ||
        inLegacyChurchFolder;

      const alreadyInsideRoot = parents.includes(targetFolders.rootFolderId);
      const alreadyInsideBerkas = parents.includes(targetFolders.berkasFolderId);

      let suggestedTarget: DriveCandidateItem['suggestedTarget'] = 'archive_sheet';
      let reason = 'Spreadsheet tambahan (arsip lama)';

      if (hasConnectedInList && item.id === connectedSpreadsheetId) {
        suggestedTarget = 'root_sheet';
        assignedPrimarySheet = true;
        reason = alreadyInsideRoot
          ? 'Spreadsheet Utama Aktif (akan diperiksa & diperbaiki 7 tab-nya)'
          : 'Spreadsheet Utama Aktif — akan dipindahkan ke Folder Utama & diperbaiki';
      } else if (!hasConnectedInList && matchesChurch && !assignedPrimarySheet) {
        suggestedTarget = 'root_sheet';
        assignedPrimarySheet = true;
        reason = alreadyInsideRoot
          ? 'Spreadsheet Gereja utama (siap diperbaiki & digabung)'
          : 'Spreadsheet Gereja terbaru — akan dijadikan Sheet Utama, diperbaiki & dipindahkan ke Folder Utama';
      } else if (matchesChurch) {
        suggestedTarget = 'archive_sheet';
        reason = alreadyInsideBerkas
          ? 'Sudah berada di Berkas & Arsip Gereja (data akan digabung ke Sheet Utama)'
          : 'Spreadsheet gereja versi sebelumnya — datanya akan digabung & file dipindah ke Berkas & Arsip Gereja';
      } else {
        suggestedTarget = 'archive_sheet';
        reason = 'Spreadsheet lain di Drive Anda (centang hanya jika merupakan data gereja lama)';
      }

      spreadsheets.push({
        id: item.id,
        name: item.name,
        mimeType: item.mimeType,
        parents,
        modifiedTime: item.modifiedTime,
        size: item.size,
        webViewLink: item.webViewLink || getDriveFileUrl(item.id),
        suggestedTarget,
        isChurchMatch: matchesChurch,
        reason,
        selected: matchesChurch,
      });
      continue;
    }

    // Skip non-spreadsheet files that are ALREADY organized inside our 3 subfolders
    if (
      parents.includes(targetFolders.fotoJemaatFolderId) ||
      parents.includes(targetFolders.fotoInventarisFolderId) ||
      parents.includes(targetFolders.berkasFolderId)
    ) {
      continue;
    }

    const isImage = item.mimeType.startsWith('image/');
    const isBackupOrDoc =
      item.mimeType.includes('json') ||
      item.mimeType.includes('pdf') ||
      item.mimeType.includes('wordprocessingml') ||
      item.mimeType.includes('spreadsheetml') ||
      item.mimeType.includes('document') ||
      lowerName.endsWith('.json') ||
      lowerName.endsWith('.pdf') ||
      lowerName.endsWith('.xlsx') ||
      lowerName.endsWith('.csv');

    const matchesInv =
      INVENTARIS_KEYWORDS.some((kw) => lowerName.includes(kw)) ||
      parentNames.includes('inventaris');
    const matchesJemaat =
      JEMAAT_PHOTO_KEYWORDS.some((kw) => lowerName.includes(kw)) ||
      parentNames.includes('jemaat') ||
      parentNames.includes('ktp');
    const matchesChurchBackup =
      CHURCH_SHEET_KEYWORDS.some((kw) => lowerName.includes(kw)) ||
      lowerName.includes('backup') ||
      inLegacyChurchFolder;

    let suggestedTarget: DriveCandidateItem['suggestedTarget'] = 'berkas';
    let reason = 'Dipindahkan ke Berkas & Arsip Gereja';
    let isChurchMatch = false;

    if (isImage && matchesInv) {
      suggestedTarget = 'inventaris';
      isChurchMatch = true;
      reason = 'Terdeteksi sebagai Foto Inventaris → dipindah ke "Foto Inventaris Gereja"';
    } else if (isImage && matchesJemaat) {
      suggestedTarget = 'jemaat';
      isChurchMatch = true;
      reason = 'Terdeteksi sebagai Foto Anggota Jemaat → dipindah ke "Foto Anggota Jemaat"';
    } else if (isBackupOrDoc && matchesChurchBackup) {
      suggestedTarget = 'berkas';
      isChurchMatch = true;
      reason = 'Berkas/arsip gereja lama → dipindah ke "Berkas & Arsip Gereja"';
    } else if (isImage) {
      suggestedTarget = 'jemaat';
      isChurchMatch = inLegacyChurchFolder;
      reason = inLegacyChurchFolder
        ? 'Foto dari folder gereja lama → dipindah ke "Foto Anggota Jemaat"'
        : 'Gambar lain di Drive (centang jika foto jemaat/inventaris)';
    } else {
      suggestedTarget = 'berkas';
      isChurchMatch = inLegacyChurchFolder;
      reason = inLegacyChurchFolder
        ? 'File dari folder gereja lama → dipindah ke "Berkas & Arsip Gereja"'
        : 'File lain di Drive (centang hanya jika ingin dipindah ke Berkas & Arsip Gereja)';
    }

    files.push({
      id: item.id,
      name: item.name,
      mimeType: item.mimeType,
      parents,
      modifiedTime: item.modifiedTime,
      size: item.size,
      webViewLink: item.webViewLink || getDriveFileUrl(item.id),
      suggestedTarget,
      isChurchMatch,
      reason,
      selected: isChurchMatch,
    });
  }

  return {
    spreadsheets,
    files,
    legacyFoldersCount,
  };
}


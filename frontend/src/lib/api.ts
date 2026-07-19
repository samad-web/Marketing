import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? '/api';
export const api = axios.create({ baseURL });

const TOKEN_KEY = 'ps_token';
export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// On 401, drop the token and bounce to login (handled by the router guard).
api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err?.response?.status === 401) {
      setToken(null);
      if (location.pathname !== '/login') location.assign('/login');
    }
    return Promise.reject(err);
  },
);

/* ============================ DTOs ============================ */
export type Frequency = 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export interface SafeZone { top: number; right: number; bottom: number; left: number; }
export interface TemplateLayer {
  type: 'text' | 'image' | 'button';
  xPct: number; yPct: number; wPct: number; hPct: number;
  anchor: string; font?: string; size?: number; color?: string; source?: string;
  overrides?: Record<string, Partial<Pick<TemplateLayer, 'xPct' | 'yPct' | 'wPct' | 'hPct'>>>;
}

export interface AuthUser { id: string; email: string; name: string; role: 'Admin' | 'Editor' | 'Viewer'; }
export interface ClientCategoryRef { id: string; name: string; slug: string; }
export interface ClientDTO {
  id: string; name: string; slug: string; timezone: string; phone: string | null;
  driveFolderId: string | null; waFormatId: string | null; active: boolean;
  sheetId: string | null; sheetRange: string | null; sheetAuthMode: string;
  evolutionUrl: string | null; evolutionInstance: string | null; createdAt: string;
  inspirationCategories?: ClientCategoryRef[];
}
export interface SocialFormatDTO {
  id: string; name: string; platform: string; width: number; height: number;
  slug: string; isDefault: boolean; active: boolean;
}
export interface TemplateVersionDTO {
  id: string;
  templateId: string;
  versionNumber: number;
  description?: string;
  baseWidth: number;
  baseHeight: number;
  safeZoneJson: SafeZone;
  layersJson: TemplateLayer[];
  defaultFormats: string[];
  createdAt: string;
}

export interface TemplateDTO {
  id: string; clientId: string; name: string;
  currentVersion?: TemplateVersionDTO;
  baseWidth?: number; baseHeight?: number;
  safeZoneJson?: SafeZone; layersJson?: TemplateLayer[]; defaultFormats?: string[]; createdAt: string;
}
export interface PosterDTO {
  id: string; setId: string; clientId: string; formatId: string; fileName: string;
  driveViewUrl: string | null; driveDownloadUrl: string | null;
  width: number; height: number; fileSizeBytes: number | null; status: string;
  format?: SocialFormatDTO;
}
export interface PosterSetDTO {
  id: string; clientId: string; templateId: string; caption: string | null;
  recipientGroup: string | null; dataJson: Record<string, unknown>;
  scheduledFor: string | null; nextFireAt: string | null; frequency: Frequency;
  status: string; createdAt: string; posters: PosterDTO[]; template?: TemplateDTO;
}
export interface RecipientDTO {
  id: string; clientId: string; name: string; phone: string;
  groupTag: string | null; active: boolean; valid: boolean; lastSentAt: string | null;
}
export interface SendLogDTO {
  id: string; phone: string; format: string; status: string;
  attempts: number; latencyMs: number | null; error: string | null; createdAt: string;
}
export interface SyncLogDTO {
  id: string; added: number; updated: number; skipped: number;
  status: string; durationMs: number | null; error: string | null; createdAt: string;
}
export interface UserDTO {
  id: string; email: string; name: string; role: string; clientIds: string[]; lastActiveAt: string | null;
}
export interface OverviewDTO {
  client: ClientDTO; setCount: number; posterCount: number; recipientCount: number; driveUsedFraction: number | null;
}
export interface PreviewItem { formatId: string; slug: string; width: number; height: number; dataUrl: string; }

/** A poster image living in the client's Drive folder. */
export interface DriveAssetDTO {
  id: string; clientId: string; driveFileId: string; fileName: string;
  mimeType: string | null; webViewLink: string | null; webContentLink: string | null;
  thumbnailLink: string | null; sizeBytes: number | null; source: string;
  createdAt: string; driveModifiedAt: string | null;
}
export interface AssetScheduleDTO {
  id: string; clientId: string; assetId: string; caption: string | null;
  recipientGroup: string | null; frequency: Frequency; scheduledFor: string;
  nextFireAt: string | null; status: string; createdAt: string; asset?: DriveAssetDTO;
}
/** A global "field of inspiration" — a reference-image library shared across clients. */
export interface InspirationCategoryDTO {
  id: string; name: string; slug: string; description: string | null;
  stylePrompt: string | null; createdAt: string; imageCount: number;
}
/** A single reference image in a category (url is a tokenized public thumbnail). */
export interface InspirationImageDTO {
  id: string; fileName: string; mimeType: string | null;
  width: number | null; height: number | null; sizeBytes: number | null;
  url: string; createdAt: string;
}
export interface InspirationCategoryDetailDTO extends InspirationCategoryDTO {
  images: InspirationImageDTO[];
}

/** A sheet row with a stable hash (used to generate that specific row). */
export interface SheetEntryDTO { hash: string; cells: Record<string, string>; }
/** Contract-free sheet snapshot for the Sheet section. */
export interface SheetSnapshotDTO {
  sheetId: string | null; sheetRange: string | null;
  header: string[]; rows: SheetEntryDTO[];
}

/* ============================ endpoints ============================ */
export const Api = {
  // auth
  login: (email: string, password: string) =>
    api.post<{ token: string; user: AuthUser }>('/auth/login', { email, password }).then((r) => r.data),
  me: () => api.get<{ user: AuthUser }>('/auth/me').then((r) => r.data.user),

  // clients
  clients: () => api.get<ClientDTO[]>('/clients').then((r) => r.data),
  createClient: (body: { name: string; slug: string; timezone?: string; phone?: string; inspirationCategoryIds?: string[] }) =>
    api.post<ClientDTO>('/clients', body).then((r) => r.data),
  overview: (id: string) => api.get<OverviewDTO>(`/clients/${id}/overview`).then((r) => r.data),
  updateClient: (id: string, body: Partial<ClientDTO>) => api.patch(`/clients/${id}`, body).then((r) => r.data),
  archiveClient: (id: string) => api.post(`/clients/${id}/archive`).then((r) => r.data),
  sync: (id: string) => api.post(`/clients/${id}/sync`).then((r) => r.data),
  syncLogs: (id: string) => api.get<SyncLogDTO[]>(`/clients/${id}/sync-logs`).then((r) => r.data),
  testSheet: (id: string) => api.post(`/clients/${id}/test-sheet`).then((r) => r.data),
  testDrive: (id: string) => api.post(`/clients/${id}/test-drive`).then((r) => r.data),
  testEvolution: (id: string) => api.post(`/clients/${id}/test-evolution`).then((r) => r.data),
  oauthStart: (id: string) => api.get<{ url: string }>(`/clients/${id}/oauth/google/start`).then((r) => r.data),

  // formats / users / system
  formats: () => api.get<SocialFormatDTO[]>('/social-formats').then((r) => r.data),
  updateFormat: (formatId: string, body: Partial<SocialFormatDTO>) =>
    api.patch(`/social-formats/${formatId}`, body).then((r) => r.data),
  users: () => api.get<UserDTO[]>('/users').then((r) => r.data),
  health: () => api.get<{ status: string; checks: Record<string, string> }>('/health').then((r) => r.data),
  stats: () => api.get<{ queue: { generate: Record<string, number>; dispatch: Record<string, number> }; clientCount: number; ai?: { configured: boolean; model: string } }>('/stats').then((r) => r.data),

  // templates
  templates: (id: string) => api.get<TemplateDTO[]>(`/clients/${id}/templates`).then((r) => r.data),
  createTemplate: (id: string, body: unknown) => api.post(`/clients/${id}/templates`, body).then((r) => r.data),
  updateTemplate: (id: string, templateId: string, body: unknown) =>
    api.patch(`/clients/${id}/templates/${templateId}`, body).then((r) => r.data),

  // posters
  posters: (id: string, status = 'all') =>
    api.get<PosterSetDTO[]>(`/clients/${id}/posters`, { params: { status } }).then((r) => r.data),
  sendNow: (id: string, posterId: string) => api.post(`/clients/${id}/posters/${posterId}/send-now`).then((r) => r.data),
  deleteSet: (id: string, setId: string) => api.delete(`/clients/${id}/poster-sets/${setId}`).then((r) => r.data),
  updateSetSchedule: (id: string, setId: string, body: { scheduledFor?: string; frequency?: Frequency; recipientGroup?: string | null; caption?: string | null }) =>
    api.patch<PosterSetDTO>(`/clients/${id}/poster-sets/${setId}/schedule`, body).then((r) => r.data),
  bulkDownload: (id: string, body: { posterIds?: string[]; setIds?: string[] }) =>
    api.post(`/clients/${id}/posters/bulk-download`, body, { responseType: 'blob' }).then((r) => r.data as Blob),

  // generate
  preview: (id: string, body: { templateId: string; formatIds: string[] }) =>
    api.post<{ previews: PreviewItem[] }>(`/clients/${id}/generate/preview`, body).then((r) => r.data.previews),
  generate: (id: string, body: { templateId: string; formatIds: string[]; rows?: number[]; rowHashes?: string[]; caption?: string; frequency?: Frequency; waFormatId?: string; mode?: 'template' | 'ai'; prompt?: string }) =>
    api.post<{ jobId: string }>(`/clients/${id}/generate`, body).then((r) => r.data),
  aiGenerate: (id: string, body: { prompt: string; formatIds: string[]; caption?: string; scheduledFor?: string; frequency?: Frequency }) =>
    api.post<{ setId: string; posters: number }>(`/clients/${id}/generate/ai`, body).then((r) => r.data),
  getSet: (id: string, setId: string) =>
    api.get<PosterSetDTO>(`/clients/${id}/poster-sets/${setId}`).then((r) => r.data),
  inspirationGenerate: (id: string, body: { categoryId: string; prompt: string; formatIds: string[]; caption?: string; scheduledFor?: string; frequency?: Frequency }) =>
    api.post<{ setId: string; posters: number }>(`/clients/${id}/generate/inspiration`, body).then((r) => r.data),

  // inspiration library (global)
  inspirationCategories: () =>
    api.get<InspirationCategoryDTO[]>('/inspirations/categories').then((r) => r.data),
  inspirationCategory: (categoryId: string) =>
    api.get<InspirationCategoryDetailDTO>(`/inspirations/categories/${categoryId}`).then((r) => r.data),
  createInspirationCategory: (body: { name: string; description?: string; stylePrompt?: string }) =>
    api.post<InspirationCategoryDTO>('/inspirations/categories', body).then((r) => r.data),
  updateInspirationCategory: (categoryId: string, body: { name?: string; description?: string; stylePrompt?: string }) =>
    api.patch<InspirationCategoryDTO>(`/inspirations/categories/${categoryId}`, body).then((r) => r.data),
  deleteInspirationCategory: (categoryId: string) =>
    api.delete(`/inspirations/categories/${categoryId}`).then((r) => r.data),
  uploadInspirationImage: (categoryId: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post<InspirationImageDTO>(`/inspirations/categories/${categoryId}/images`, fd).then((r) => r.data);
  },
  deleteInspirationImage: (inspirationId: string) =>
    api.delete(`/inspirations/images/${inspirationId}`).then((r) => r.data),

  // recipients
  recipients: (id: string) => api.get<RecipientDTO[]>(`/clients/${id}/recipients`).then((r) => r.data),
  createRecipient: (id: string, body: { name: string; phone: string; groupTag?: string }) =>
    api.post(`/clients/${id}/recipients`, body).then((r) => r.data),
  bulkRecipients: (id: string, rows: { name: string; phone: string; groupTag?: string }[]) =>
    api.post(`/clients/${id}/recipients/bulk`, rows).then((r) => r.data),
  updateRecipient: (id: string, recipientId: string, body: Partial<RecipientDTO>) =>
    api.patch(`/clients/${id}/recipients/${recipientId}`, body).then((r) => r.data),
  deleteRecipient: (id: string, recipientId: string) => api.delete(`/clients/${id}/recipients/${recipientId}`).then((r) => r.data),

  // Drive assets (view + upload)
  assets: (id: string, sync = false) =>
    api.get<DriveAssetDTO[]>(`/clients/${id}/assets`, { params: sync ? { sync: 1 } : {} }).then((r) => r.data),
  syncAssets: (id: string) => api.post<DriveAssetDTO[]>(`/clients/${id}/assets/sync`).then((r) => r.data),
  uploadAsset: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post<DriveAssetDTO>(`/clients/${id}/assets/upload`, fd).then((r) => r.data);
  },
  deleteAsset: (id: string, assetId: string) => api.delete(`/clients/${id}/assets/${assetId}`).then((r) => r.data),

  // asset schedules (scheduled send)
  assetSchedules: (id: string) => api.get<AssetScheduleDTO[]>(`/clients/${id}/asset-schedules`).then((r) => r.data),
  createAssetSchedule: (id: string, body: { assetId: string; caption?: string; recipientGroup?: string; frequency: Frequency; scheduledFor: string }) =>
    api.post<AssetScheduleDTO>(`/clients/${id}/asset-schedules`, body).then((r) => r.data),
  deleteAssetSchedule: (id: string, scheduleId: string) =>
    api.delete(`/clients/${id}/asset-schedules/${scheduleId}`).then((r) => r.data),

  // sheet (read + write)
  sheetRows: (id: string) =>
    api.get<SheetSnapshotDTO>(`/clients/${id}/sheet/rows`).then((r) => r.data),
  updateSheet: (id: string, body: { header: string[]; rows: Record<string, string>[] }) =>
    api.put<{ written: number; header: string[]; rows: SheetEntryDTO[] }>(`/clients/${id}/sheet/rows`, body).then((r) => r.data),

  // schedule / logs
  getSchedule: (id: string) =>
    api.get<{ waFormatId: string | null; timezone: string; upcoming: PosterSetDTO[] }>(`/clients/${id}/schedule`).then((r) => r.data),
  updateSchedule: (id: string, body: { waFormatId?: string; timezone?: string }) =>
    api.patch(`/clients/${id}/schedule`, body).then((r) => r.data),
  logs: (id: string, status = 'all', page = 1) =>
    api.get<SendLogDTO[]>(`/clients/${id}/logs`, { params: { status, page } }).then((r) => r.data),
};

/** Direct download URLs (browser navigations / <img>). */
const origin = baseURL.startsWith('http') ? new URL(baseURL).origin : '';
export function posterDownloadUrl(clientId: string, posterId: string): string {
  return `${baseURL}/clients/${clientId}/posters/${posterId}/download?token=${encodeURIComponent(getToken() ?? '')}`;
}
export function setZipUrl(clientId: string, setId: string): string {
  return `${baseURL}/clients/${clientId}/poster-sets/${setId}/download?token=${encodeURIComponent(getToken() ?? '')}`;
}
/** Cache URL for <img> thumbnails. <img> can't send an Authorization header,
 *  so the session token rides along as a query param (same as downloads). */
export function cacheUrl(posterId: string): string {
  return `${origin}/cache/${posterId}.png?token=${encodeURIComponent(getToken() ?? '')}`;
}

/** Public Drive thumbnail for an asset (file is shared anyone-with-link). */
export function assetThumbUrl(driveFileId: string, size = 640): string {
  return `https://drive.google.com/thumbnail?id=${driveFileId}&sz=w${size}`;
}
/** Full-resolution Drive view link for an asset. */
export function assetViewUrl(a: { webViewLink: string | null; driveFileId: string }): string {
  return a.webViewLink ?? `https://drive.google.com/file/d/${a.driveFileId}/view`;
}

/** Trigger a browser download for a fetched blob. */
export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Subscribe to the generation SSE stream. Token in query (EventSource has no headers). */
export function subscribeProgress(clientId: string, onEvent: (e: unknown) => void): () => void {
  const token = getToken();
  const qs = token ? `?token=${encodeURIComponent(token)}` : '';
  const es = new EventSource(`${baseURL}/clients/${clientId}/generate/progress${qs}`);
  es.onmessage = (msg) => {
    try { onEvent(JSON.parse(msg.data)); } catch { /* keep-alive */ }
  };
  es.onerror = () => es.close();
  return () => es.close();
}

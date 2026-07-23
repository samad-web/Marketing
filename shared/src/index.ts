/* ============================================================
   Shared TypeScript types — used by both backend and frontend.
   ============================================================ */

export type Frequency = 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type SheetAuthMode = 'service_account' | 'oauth';
export type PosterSetStatus = 'pending' | 'queued' | 'sent' | 'failed' | 'skipped';
export type PosterStatus = 'pending' | 'queued' | 'sent' | 'failed' | 'skipped';
export type SendStatus = 'sent' | 'failed' | 'queued' | 'skipped';
export type SyncStatus = 'ok' | 'nochange' | 'error';
export type UserRole = 'Admin' | 'Editor' | 'Viewer';

/** Padding (in %) the adaptive engine must keep clear on every ratio. */
export interface SafeZone {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type LayerType = 'text' | 'image' | 'button';
export type LayerAnchor =
  | 'top-left' | 'top' | 'top-right'
  | 'left' | 'center' | 'right'
  | 'bottom-left' | 'bottom' | 'bottom-right';

/** A single composable layer. Positions are percentages so one template
 *  renders correctly across every ratio. Optional per-format overrides. */
export interface TemplateLayer {
  type: LayerType;
  /** position + size as percentage of the canvas (0–100) */
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  anchor: LayerAnchor;
  font?: string;
  size?: number;
  color?: string;
  /** field name in the row's data_json, or a literal */
  source?: string;
  /** ratio-specific position/size overrides keyed by SocialFormat slug */
  overrides?: Record<string, Partial<Pick<TemplateLayer, 'xPct' | 'yPct' | 'wPct' | 'hPct'>>>;
}

export interface SocialFormatDTO {
  id: string;
  name: string;
  platform: string;
  width: number;
  height: number;
  slug: string;
  isDefault: boolean;
  active: boolean;
}

export interface ClientDTO {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  driveFolderId: string | null;
  active: boolean;
  createdAt: string;
}

export interface PosterTemplateDTO {
  id: string;
  clientId: string;
  name: string;
  baseWidth: number;
  baseHeight: number;
  safeZone: SafeZone;
  layers: TemplateLayer[];
  defaultFormats: string[];
  createdAt: string;
}

export interface PosterDTO {
  id: string;
  setId: string;
  clientId: string;
  formatId: string;
  fileName: string;
  driveViewUrl: string | null;
  driveDownloadUrl: string | null;
  width: number;
  height: number;
  fileSizeBytes: number | null;
  status: PosterStatus;
  createdAt: string;
}

export interface PosterSetDTO {
  id: string;
  clientId: string;
  templateId: string;
  caption: string | null;
  scheduledFor: string | null;
  frequency: Frequency;
  recurrenceRule: string | null;
  status: PosterSetStatus;
  createdAt: string;
  posters: PosterDTO[];
}

export interface RecipientDTO {
  id: string;
  clientId: string;
  name: string;
  phone: string;
  groupTag: string | null;
  active: boolean;
  valid: boolean;
  lastSentAt: string | null;
}

/** Request body for POST /api/clients/:id/generate */
export interface GenerateRequest {
  templateId: string;
  formatIds: string[];
  rows?: number[];
  caption?: string;
  frequency?: Frequency;
  waFormatId?: string;
}

/** SSE event streamed during generation (GET .../generate/progress) */
export type GenerateProgressEvent =
  | { type: 'queued'; rows: number }
  | { type: 'set-start'; setSlug: string; formats: number }
  | { type: 'poster'; fileName: string; setSlug: string; formatSlug: string }
  | { type: 'progress'; done: number; total: number; sets: number; setsDone: number }
  | { type: 'done'; total: number; sets: number }
  | { type: 'cancelled'; sets: number; total: number }
  | { type: 'error'; message: string };

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

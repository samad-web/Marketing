import axios, {
  AxiosInstance,
  AxiosError,
  AxiosRequestConfig,
} from 'axios';

// Re-export shared types for convenience
export type {
  Frequency,
  SafeZone,
  LayerType,
  LayerAnchor,
  SocialFormatDTO,
  PosterDTO,
  AuthUser,
  LoginResponse,
  GenerateRequest,
  GenerateProgressEvent,
} from '@poster/shared';

// Import shared types that we'll extend or use
import type {
  ClientDTO as SharedClientDTO,
  PosterSetDTO as SharedPosterSetDTO,
  AuthUser,
  LoginResponse,
  SocialFormatDTO,
  PosterTemplateDTO as SharedPosterTemplateDTO,
  PosterDTO,
} from '@poster/shared';

interface ApiErrorResponse {
  error?: string;
  message?: string;
  status?: number;
}

class ApiClient {
  private client: AxiosInstance;
  baseURL: string;

  constructor() {
    this.baseURL = (typeof process !== 'undefined' && process.env.REACT_APP_API_URL) || 'http://localhost:3000/api';

    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: 120000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.client.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('auth_token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ApiErrorResponse>) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('auth_token');
          window.location.href = '/login';
        }

        const errorMessage = error.response?.data?.error ||
          error.response?.data?.message ||
          error.message ||
          'An error occurred';

        console.error('API Error:', {
          status: error.response?.status,
          message: errorMessage,
          url: error.config?.url,
        });

        return Promise.reject(new Error(errorMessage));
      }
    );
  }

  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.client.get<T>(url, config);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.client.post<T>(url, data, config);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.client.patch<T>(url, data, config);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.client.put<T>(url, data, config);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.client.delete<T>(url, config);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  setAuthToken(token: string): void {
    localStorage.setItem('auth_token', token);
    this.client.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }

  clearAuthToken(): void {
    localStorage.removeItem('auth_token');
    delete this.client.defaults.headers.common['Authorization'];
  }

  getAuthToken(): string | null {
    return localStorage.getItem('auth_token');
  }

  // API Methods - Auth
  async login(email: string, password: string): Promise<LoginResponse> {
    return this.post<LoginResponse>('/auth/login', { email, password });
  }

  async me(): Promise<AuthUser> {
    return this.get<AuthUser>('/auth/me');
  }

  // API Methods - Clients
  async clients(): Promise<ClientDTO[]> {
    return this.get<ClientDTO[]>('/clients');
  }

  async createClient(data: any): Promise<ClientDTO> {
    return this.post<ClientDTO>('/clients', data);
  }

  // API Methods - Formats
  async formats(): Promise<SocialFormatDTO[]> {
    return this.get<SocialFormatDTO[]>('/social-formats');
  }

  // API Methods - Templates
  async templates(clientId: string): Promise<PosterTemplateDTO[]> {
    return this.get<PosterTemplateDTO[]>(`/clients/${clientId}/templates`);
  }

  async getTemplate(clientId: string, templateId: string): Promise<PosterTemplateDTO> {
    return this.get<PosterTemplateDTO>(`/clients/${clientId}/templates/${templateId}`);
  }

  // API Methods - Generation
  async generate(clientId: string, data: any): Promise<any> {
    return this.post(`/clients/${clientId}/generate`, data);
  }

  async aiGenerate(clientId: string, data: any): Promise<any> {
    return this.post(`/clients/${clientId}/generate/ai`, data, { timeout: 180000 });
  }

  async preview(clientId: string, data: any): Promise<PreviewItem[]> {
    return this.post<PreviewItem[]>(`/clients/${clientId}/generate/preview`, data);
  }

  async inspirationGenerate(clientId: string, data: any): Promise<any> {
    return this.post(`/clients/${clientId}/generate/inspiration`, data);
  }

  async cancelGeneration(clientId: string, jobId: string): Promise<any> {
    return this.post(`/clients/${clientId}/generate/cancel`, { jobId });
  }

  // API Methods - Posters
  async getPosterSet(clientId: string, setId: string): Promise<PosterSetDTO> {
    return this.get<PosterSetDTO>(`/clients/${clientId}/poster-sets/${setId}`);
  }

  async getSet(clientId: string, setId: string): Promise<PosterSetDTO> {
    return this.getPosterSet(clientId, setId);
  }

  async sendNow(clientId: string, setId: string): Promise<any> {
    return this.post(`/clients/${clientId}/poster-sets/${setId}/send-now`);
  }

  async downloadSet(clientId: string, setId: string): Promise<Blob> {
    return this.get<Blob>(`/clients/${clientId}/poster-sets/${setId}/download`);
  }

  async resetSchedule(clientId: string, setId: string): Promise<PosterSetDTO> {
    return this.post<PosterSetDTO>(`/clients/${clientId}/poster-sets/${setId}/reset`);
  }

  // API Methods - Sheet
  async sheetRows(clientId: string, range?: string): Promise<any> {
    return this.get(`/clients/${clientId}/sheet/rows`, { params: { range } });
  }

  async updateSheet(clientId: string, data: any): Promise<any> {
    return this.put(`/clients/${clientId}/sheet/rows`, data);
  }

  // API Methods - System
  async health(): Promise<any> {
    return this.get('/health');
  }

  async stats(): Promise<any> {
    return this.get('/stats');
  }

  // API Methods - Inspiration
  async inspirationCategories(): Promise<any[]> {
    return this.get('/inspirations/categories');
  }

  // API Methods - Recipients
  async recipients(clientId: string): Promise<any[]> {
    return this.get(`/clients/${clientId}/recipients`);
  }

  async createRecipient(clientId: string, data: any): Promise<any> {
    return this.post(`/clients/${clientId}/recipients`, data);
  }

  async updateRecipient(clientId: string, recipientId: string, data: any): Promise<any> {
    return this.patch(`/clients/${clientId}/recipients/${recipientId}`, data);
  }

  async deleteRecipient(clientId: string, recipientId: string): Promise<any> {
    return this.delete(`/clients/${clientId}/recipients/${recipientId}`);
  }

  async bulkRecipients(clientId: string, rows: any[]): Promise<any> {
    const formData = new FormData();
    formData.append('rows', JSON.stringify(rows));
    return this.post(`/clients/${clientId}/recipients/bulk`, formData);
  }

  // API Methods - Posters/Sets
  async posters(clientId: string, status?: string): Promise<any[]> {
    const params: any = {};
    if (status) params.status = status;
    return this.get(`/clients/${clientId}/posters`, { params });
  }

  async bulkDownload(clientId: string, setIds: string[]): Promise<Blob> {
    return this.post<Blob>(`/clients/${clientId}/posters/bulk-download`, { setIds });
  }

  // API Methods - Templates
  async createTemplate(clientId: string, data: any): Promise<any> {
    return this.post(`/clients/${clientId}/templates`, data);
  }

  async updateTemplate(clientId: string, templateId: string, data: any): Promise<any> {
    return this.patch(`/clients/${clientId}/templates/${templateId}`, data);
  }

  // API Methods - Client Management
  async updateClient(clientId: string, data: any): Promise<ClientDTO> {
    return this.patch<ClientDTO>(`/clients/${clientId}`, data);
  }

  async archiveClient(clientId: string): Promise<any> {
    return this.post(`/clients/${clientId}/archive`);
  }

  // API Methods - System/Admin
  async logs(clientId: string, status?: string, page?: number): Promise<any[]> {
    const params: any = {};
    if (status) params.status = status;
    if (page) params.page = page;
    return this.get(`/clients/${clientId}/logs`, { params });
  }

  // API Methods - Client Dashboard
  async overview(clientId: string): Promise<any> {
    return this.get(`/clients/${clientId}/overview`);
  }

  async getSchedule(clientId: string): Promise<any> {
    return this.get(`/clients/${clientId}/schedule`);
  }

  async syncLogs(clientId: string): Promise<SyncLogDTO[]> {
    return this.get<SyncLogDTO[]>(`/clients/${clientId}/sync-logs`);
  }

  private handleError(error: any): Error {
    if (error instanceof AxiosError) {
      const message = error.response?.data?.error ||
        error.response?.data?.message ||
        error.message;
      return new Error(message);
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}

// Token management helpers
export function getToken(): string | null {
  return localStorage.getItem('auth_token');
}

export function setToken(token: string): void {
  localStorage.setItem('auth_token', token);
}

export function clearToken(): void {
  localStorage.removeItem('auth_token');
}

// Cache and API utilities
export const cacheUrl = (fileId: string) => `/files/${fileId}`;

// SSE progress subscription
export function subscribeProgress(clientId: string, handler: (event: any) => void): () => void {
  const eventSource = new EventSource(`${api.baseURL.replace('/api', '')}/clients/${clientId}/generate/progress`);

  eventSource.onmessage = (e) => {
    try {
      const event = JSON.parse(e.data);
      handler(event);
    } catch (err) {
      console.error('Failed to parse progress event', err);
    }
  };

  eventSource.onerror = () => {
    eventSource.close();
  };

  return () => eventSource.close();
}

// Extended DTOs with frontend-specific properties
export type ClientDTO = SharedClientDTO & {
  phone?: string;
  sheetId?: string;
  sheetRange?: string;
  sheetAuthMode?: string;
  googleOAuthRefreshToken?: string;
  driveFolderId?: string;
  waFormatId?: string;
  evolutionUrl?: string;
  evolutionApiKey?: string;
  evolutionInstance?: string;
};

export type PosterSetDTO = SharedPosterSetDTO & {
  dataJson?: Record<string, any>;
  posters?: Array<{ format: { slug: string } }>;
  nextFireAt?: string | Date;
  template?: any;
};

// DTO type aliases for backward compatibility
export type PosterTemplateDTO = SharedPosterTemplateDTO & {
  currentVersion?: {
    defaultFormats?: string[];
    layers?: TemplateLayer[];
    layersJson?: TemplateLayer[];
    svgMarkup?: string;
    safeZone?: { top: number; right: number; bottom: number; left: number };
    safeZoneJson?: { top: number; right: number; bottom: number; left: number };
  };
};
export type TemplateDTO = PosterTemplateDTO;
export type InspirationCategoryDTO = { id: string; name: string; slug: string; imageCount?: number; description?: string };
export type SendLogDTO = {
  id: string;
  status: string;
  createdAt: string;
  phone?: string;
  format?: string;
  source?: string;
};
export type SyncLogDTO = {
  id: string;
  status: string;
  createdAt: string;
  added?: number;
  updated?: number;
  skipped?: number;
  error?: string;
  errorMessage?: string;
};
export type PreviewItem = {
  id: string;
  fileName: string;
  width?: number;
  height?: number;
  formatId?: string;
  dataUrl?: string;
  slug?: string;
  poster?: { id: string; formatId: string };
};
export type SheetEntryDTO = Record<string, string>;
export type RecipientDTO = { id: string; name: string; phone: string; active?: boolean };
export type TemplateLayer = { type: string; xPct?: number; yPct?: number; wPct?: number; hPct?: number; [key: string]: any };

// Utility functions
export const posterDownloadUrl = (fileId: string) => `/files/${fileId}`;
export const setZipUrl = (clientId: string, setId: string) => `/clients/${clientId}/poster-sets/${setId}/download`;
export const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

// Export the API client class as Api for backward compatibility
export { ApiClient as Api };

export const api = new ApiClient();
export default ApiClient;

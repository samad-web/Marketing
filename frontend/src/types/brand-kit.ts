export interface BrandAsset {
  id: string;
  clientId: string;
  type: 'logo' | 'image' | 'icon';
  name: string;
  fileId: string;
  mimeType: string;
  fileSizeBytes: number;
  isPrimary: boolean;
  uploadedBy?: string;
  uploadedAt: string;
  updatedAt: string;
}

export interface ColorPalette {
  id: string;
  clientId: string;
  name: string;
  primary: string;
  secondary?: string;
  accent?: string;
  neutral?: string;
  background: string;
  text: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FontConfiguration {
  id: string;
  clientId: string;
  name: string;
  headingFont: string;
  bodyFont: string;
  accentFont?: string;
  h1Size: number;
  h2Size: number;
  h3Size: number;
  bodySize: number;
  captionSize: number;
  headingWeight: string;
  bodyWeight: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ToneOfVoice {
  id: string;
  clientId: string;
  personality: string;
  descriptors: string[];
  tone: string[];
  doList: string[];
  dontList: string[];
  examples: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CompanyInfo {
  id: string;
  clientId: string;
  companyName: string;
  bio?: string;
  website?: string;
  instagram?: string;
  linkedin?: string;
  twitter?: string;
  tiktok?: string;
  youtube?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BrandKit {
  assets?: { count: number; items: BrandAsset[] };
  colors?: { count: number; items: ColorPalette[] };
  fonts?: FontConfiguration[];
  tone?: ToneOfVoice | null;
  company?: CompanyInfo | null;
}

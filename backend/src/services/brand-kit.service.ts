import { prisma } from '../lib/prisma.js';
import type { BrandAsset, ColorPalette, FontConfiguration, ToneOfVoice, CompanyInfo } from '@prisma/client';
import { logger } from '../lib/logger.js';

// Brand Asset Management
export async function createBrandAsset(clientId: string, data: Partial<BrandAsset>): Promise<BrandAsset> {
  const asset = await prisma.brandAsset.create({
    data: {
      clientId,
      type: data.type || 'image',
      name: data.name || 'Untitled',
      fileId: data.fileId || '',
      mimeType: data.mimeType || 'image/png',
      fileSizeBytes: data.fileSizeBytes || 0,
      isPrimary: data.isPrimary || false,
      uploadedBy: data.uploadedBy,
    },
  });
  logger.info('Brand asset created', { clientId, assetId: asset.id, type: asset.type });
  return asset;
}

export async function getBrandAssets(clientId: string, type?: string): Promise<BrandAsset[]> {
  return prisma.brandAsset.findMany({
    where: { clientId, ...(type && { type }) },
    orderBy: [{ isPrimary: 'desc' }, { uploadedAt: 'desc' }],
  });
}

export async function updateBrandAsset(assetId: string, data: Partial<BrandAsset>): Promise<BrandAsset> {
  return prisma.brandAsset.update({
    where: { id: assetId },
    data: { ...data, updatedAt: new Date() },
  });
}

export async function deleteBrandAsset(assetId: string): Promise<void> {
  await prisma.brandAsset.delete({ where: { id: assetId } });
}

// Color Palette Management
export async function createColorPalette(clientId: string, data: Partial<ColorPalette>): Promise<ColorPalette> {
  return prisma.colorPalette.create({
    data: {
      clientId,
      name: data.name || 'Default Palette',
      primary: data.primary || '#000000',
      secondary: data.secondary,
      accent: data.accent,
      neutral: data.neutral,
      background: data.background || '#FFFFFF',
      text: data.text || '#000000',
      isActive: data.isActive !== false,
    },
  });
}

export async function getColorPalettes(clientId: string, activeOnly: boolean = false): Promise<ColorPalette[]> {
  return prisma.colorPalette.findMany({
    where: { clientId, ...(activeOnly && { isActive: true }) },
    orderBy: { createdAt: 'desc' },
  });
}

export async function updateColorPalette(paletteId: string, data: Partial<ColorPalette>): Promise<ColorPalette> {
  return prisma.colorPalette.update({
    where: { id: paletteId },
    data: { ...data, updatedAt: new Date() },
  });
}

// Font Configuration
export async function createFontConfiguration(clientId: string, data: Partial<FontConfiguration>): Promise<FontConfiguration> {
  return prisma.fontConfiguration.create({
    data: {
      clientId,
      name: data.name || 'Default Fonts',
      headingFont: data.headingFont || 'Arial',
      bodyFont: data.bodyFont || 'Arial',
      accentFont: data.accentFont,
      h1Size: data.h1Size || 48,
      h2Size: data.h2Size || 36,
      h3Size: data.h3Size || 28,
      bodySize: data.bodySize || 16,
      captionSize: data.captionSize || 12,
      headingWeight: data.headingWeight || '700',
      bodyWeight: data.bodyWeight || '400',
    },
  });
}

export async function getFontConfigurations(clientId: string): Promise<FontConfiguration[]> {
  return prisma.fontConfiguration.findMany({
    where: { clientId, isActive: true },
  });
}

export async function updateFontConfiguration(configId: string, data: Partial<FontConfiguration>): Promise<FontConfiguration> {
  return prisma.fontConfiguration.update({
    where: { id: configId },
    data: { ...data, updatedAt: new Date() },
  });
}

// Tone of Voice
export async function createToneOfVoice(clientId: string, data: Partial<ToneOfVoice>): Promise<ToneOfVoice> {
  return prisma.toneOfVoice.create({
    data: {
      clientId,
      personality: data.personality || 'professional',
      descriptors: data.descriptors || [],
      tone: data.tone || [],
      doList: data.doList || [],
      dontList: data.dontList || [],
      examples: data.examples || [],
    },
  });
}

export async function getToneOfVoice(clientId: string): Promise<ToneOfVoice | null> {
  return prisma.toneOfVoice.findUnique({
    where: { clientId },
  });
}

export async function updateToneOfVoice(clientId: string, data: Partial<ToneOfVoice>): Promise<ToneOfVoice> {
  return prisma.toneOfVoice.upsert({
    where: { clientId },
    create: {
      clientId,
      personality: data.personality || 'professional',
      descriptors: data.descriptors || [],
      tone: data.tone || [],
      doList: data.doList || [],
      dontList: data.dontList || [],
      examples: data.examples || [],
    },
    update: { ...data, updatedAt: new Date() },
  });
}

// Company Info
export async function createOrUpdateCompanyInfo(clientId: string, data: Partial<CompanyInfo>): Promise<CompanyInfo> {
  return prisma.companyInfo.upsert({
    where: { clientId },
    create: { clientId, companyName: data.companyName || '', ...data },
    update: { ...data, updatedAt: new Date() },
  });
}

export async function getCompanyInfo(clientId: string): Promise<CompanyInfo | null> {
  return prisma.companyInfo.findUnique({
    where: { clientId },
  });
}

// Bulk Brand Kit Retrieval
export async function getBrandKitSummary(clientId: string): Promise<any> {
  const [assets, palettes, fonts, tone, company] = await Promise.all([
    prisma.brandAsset.findMany({ where: { clientId }, take: 10 }),
    prisma.colorPalette.findMany({ where: { clientId, isActive: true } }),
    prisma.fontConfiguration.findMany({ where: { clientId, isActive: true }, take: 1 }),
    prisma.toneOfVoice.findUnique({ where: { clientId } }),
    prisma.companyInfo.findUnique({ where: { clientId } }),
  ]);

  return {
    assets: { count: assets.length, items: assets },
    colors: { count: palettes.length, items: palettes },
    fonts: fonts,
    tone: tone,
    company: company,
  };
}

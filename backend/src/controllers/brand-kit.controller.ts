import type { Request, Response } from 'express';
import * as BrandKitService from '../services/brand-kit.service.js';
import { logger } from '../lib/logger.js';

export async function getBrandKitSummary(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const summary = await BrandKitService.getBrandKitSummary(clientId);
    res.json({ success: true, data: summary });
  } catch (error: any) {
    logger.error('Error fetching brand kit summary', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

// Brand Assets
export async function createBrandAsset(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const { type, name, fileId, mimeType, fileSizeBytes, isPrimary } = req.body;

    const asset = await BrandKitService.createBrandAsset(clientId, {
      type,
      name,
      fileId,
      mimeType,
      fileSizeBytes,
      isPrimary,
    });

    res.json({ success: true, data: asset });
  } catch (error: any) {
    logger.error('Error creating brand asset', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getBrandAssets(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const type = req.query.type as string | undefined;
    const assets = await BrandKitService.getBrandAssets(clientId, type);
    res.json({ success: true, data: assets });
  } catch (error: any) {
    logger.error('Error fetching brand assets', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function updateBrandAsset(req: Request, res: Response) {
  try {
    const { assetId } = req.params;
    const asset = await BrandKitService.updateBrandAsset(assetId, req.body);
    res.json({ success: true, data: asset });
  } catch (error: any) {
    logger.error('Error updating brand asset', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function deleteBrandAsset(req: Request, res: Response) {
  try {
    const { assetId } = req.params;
    await BrandKitService.deleteBrandAsset(assetId);
    res.json({ success: true, message: 'Asset deleted' });
  } catch (error: any) {
    logger.error('Error deleting brand asset', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

// Color Palettes
export async function createColorPalette(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const palette = await BrandKitService.createColorPalette(clientId, req.body);
    res.json({ success: true, data: palette });
  } catch (error: any) {
    logger.error('Error creating color palette', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getColorPalettes(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const activeOnly = req.query.activeOnly === 'true';
    const palettes = await BrandKitService.getColorPalettes(clientId, activeOnly);
    res.json({ success: true, data: palettes });
  } catch (error: any) {
    logger.error('Error fetching color palettes', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function updateColorPalette(req: Request, res: Response) {
  try {
    const { paletteId } = req.params;
    const palette = await BrandKitService.updateColorPalette(paletteId, req.body);
    res.json({ success: true, data: palette });
  } catch (error: any) {
    logger.error('Error updating color palette', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

// Font Configurations
export async function createFontConfiguration(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const config = await BrandKitService.createFontConfiguration(clientId, req.body);
    res.json({ success: true, data: config });
  } catch (error: any) {
    logger.error('Error creating font configuration', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getFontConfigurations(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const configs = await BrandKitService.getFontConfigurations(clientId);
    res.json({ success: true, data: configs });
  } catch (error: any) {
    logger.error('Error fetching font configurations', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function updateFontConfiguration(req: Request, res: Response) {
  try {
    const { configId } = req.params;
    const config = await BrandKitService.updateFontConfiguration(configId, req.body);
    res.json({ success: true, data: config });
  } catch (error: any) {
    logger.error('Error updating font configuration', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

// Tone of Voice
export async function createToneOfVoice(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const tone = await BrandKitService.createToneOfVoice(clientId, req.body);
    res.json({ success: true, data: tone });
  } catch (error: any) {
    logger.error('Error creating tone of voice', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getToneOfVoice(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const tone = await BrandKitService.getToneOfVoice(clientId);
    if (!tone) {
      res.status(404).json({ error: 'Tone of voice not found' });
      return;
    }
    res.json({ success: true, data: tone });
  } catch (error: any) {
    logger.error('Error fetching tone of voice', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function updateToneOfVoice(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const tone = await BrandKitService.updateToneOfVoice(clientId, req.body);
    res.json({ success: true, data: tone });
  } catch (error: any) {
    logger.error('Error updating tone of voice', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

// Company Info
export async function createOrUpdateCompanyInfo(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const company = await BrandKitService.createOrUpdateCompanyInfo(clientId, req.body);
    res.json({ success: true, data: company });
  } catch (error: any) {
    logger.error('Error updating company info', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getCompanyInfo(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const company = await BrandKitService.getCompanyInfo(clientId);
    if (!company) {
      res.status(404).json({ error: 'Company info not found' });
      return;
    }
    res.json({ success: true, data: company });
  } catch (error: any) {
    logger.error('Error fetching company info', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

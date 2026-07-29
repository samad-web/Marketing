import sharp, { Sharp } from 'sharp';
import { z } from 'zod';
import { measureText } from '../text.service.js';

export const BrandElementsSchema = z.object({
  logoBuffer: z.instanceof(Buffer).optional(),
  logoPosition: z.enum(['top-left', 'top-right', 'bottom-left', 'bottom-right']).default('top-right'),
  logoWidth: z.number().min(20).max(300).default(80),
  logoOpacity: z.number().min(0).max(1).default(0.95),
  logoMargin: z.number().min(5).max(50).default(15),
  textElements: z.array(z.object({
    id: z.string(),
    content: z.string(),
    position: z.enum(['top', 'bottom', 'center', 'top-left', 'top-right', 'bottom-left', 'bottom-right']),
    fontSize: z.number().min(12).max(150).default(48),
    fontFamily: z.string().default('Arial'),
    color: z.string().regex(/^#[0-9A-F]{6}$/i).default('#FFFFFF'),
    backgroundColor: z.string().regex(/^#[0-9A-F]{6}$/i).optional(),
    opacity: z.number().min(0).max(1).default(0.95),
    padding: z.number().min(0).max(50).default(15),
    maxWidth: z.number().min(100).optional(),
  })).default([]),
  safeZone: z.object({
    top: z.number().min(0).max(100).default(15),
    bottom: z.number().min(0).max(100).default(15),
    left: z.number().min(0).max(100).default(15),
    right: z.number().min(0).max(100).default(15),
  }).default({ top: 15, bottom: 15, left: 15, right: 15 }),
});

export type BrandElements = z.infer<typeof BrandElementsSchema>;

export const BrandOverlayResultSchema = z.object({
  imageBuffer: z.instanceof(Buffer),
  width: z.number(),
  height: z.number(),
  elementsApplied: z.object({
    logoApplied: z.boolean(),
    textsApplied: z.number(),
    totalElements: z.number(),
  }),
  placementDetails: z.array(z.object({
    type: z.enum(['logo', 'text']),
    id: z.string(),
    position: z.object({
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    }),
  })),
  timestamp: z.date(),
});

export type BrandOverlayResult = z.infer<typeof BrandOverlayResultSchema>;

export class BrandOverlayService {
  async overlayBrandElements(
    imageBuffer: Buffer,
    width: number,
    height: number,
    brandElements: BrandElements,
  ): Promise<BrandOverlayResult> {
    try {
      BrandElementsSchema.parse(brandElements);

      let image = sharp(imageBuffer);
      const metadata = await image.metadata();

      if (!metadata.width || !metadata.height) {
        throw new Error('Invalid image: missing dimensions');
      }

      const actualWidth = metadata.width;
      const actualHeight = metadata.height;

      let svgOverlays: string[] = [];
      const placementDetails: BrandOverlayResult['placementDetails'] = [];
      let elementsApplied = 0;

      // Apply logo if provided
      if (brandElements.logoBuffer) {
        try {
          const logoPlacement = await this.placeLogo(
            brandElements.logoBuffer,
            actualWidth,
            actualHeight,
            brandElements,
          );

          if (logoPlacement.svg) {
            svgOverlays.push(logoPlacement.svg);
          }

          placementDetails.push({
            type: 'logo',
            id: 'brand-logo',
            position: logoPlacement.position,
          });

          elementsApplied++;
        } catch (error) {
          // Logo placement failed, continue without logo
          console.warn('Logo placement failed:', error);
        }
      }

      // Apply text overlays
      if (brandElements.textElements.length > 0) {
        for (const textElement of brandElements.textElements) {
          try {
            const textPlacement = await this.addTextOverlay(
              textElement,
              actualWidth,
              actualHeight,
              brandElements.safeZone,
            );

            if (textPlacement.svg) {
              svgOverlays.push(textPlacement.svg);
            }

            placementDetails.push({
              type: 'text',
              id: textElement.id,
              position: textPlacement.position,
            });

            elementsApplied++;
          } catch (error) {
            // Text placement failed, continue with next text
            console.warn(`Text placement failed for ${textElement.id}:`, error);
          }
        }
      }

      // Composite all overlays if any exist
      if (svgOverlays.length > 0) {
        for (const svg of svgOverlays) {
          image = image.composite([
            {
              input: Buffer.from(svg),
              blend: 'over',
            },
          ]);
        }
      }

      const finalBuffer = await image.png().toBuffer();

      return {
        imageBuffer: finalBuffer,
        width: actualWidth,
        height: actualHeight,
        elementsApplied: {
          logoApplied: elementsApplied > 0 && !!brandElements.logoBuffer,
          textsApplied: brandElements.textElements.length,
          totalElements: elementsApplied,
        },
        placementDetails,
        timestamp: new Date(),
      };
    } catch (error) {
      throw new Error(`Brand overlay failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async placeLogo(
    logoBuffer: Buffer,
    imageWidth: number,
    imageHeight: number,
    brandElements: BrandElements,
  ): Promise<{
    svg: string;
    position: { x: number; y: number; width: number; height: number };
  }> {
    const { logoPosition, logoWidth, logoOpacity, logoMargin } = brandElements;

    const logoMetadata = await sharp(logoBuffer).metadata();
    if (!logoMetadata.width || !logoMetadata.height) {
      throw new Error('Invalid logo: missing dimensions');
    }

    // Resize logo to target width
    const aspectRatio = logoMetadata.height / logoMetadata.width;
    const logoHeight = Math.round(logoWidth * aspectRatio);

    // Resize logo
    const resizedLogo = await sharp(logoBuffer)
      .resize(logoWidth, logoHeight, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .toBuffer();

    // Convert to base64
    const logoBase64 = resizedLogo.toString('base64');

    // Calculate position
    let x = logoMargin;
    let y = logoMargin;

    switch (logoPosition) {
      case 'top-right':
        x = imageWidth - logoWidth - logoMargin;
        break;
      case 'bottom-left':
        y = imageHeight - logoHeight - logoMargin;
        break;
      case 'bottom-right':
        x = imageWidth - logoWidth - logoMargin;
        y = imageHeight - logoHeight - logoMargin;
        break;
    }

    // Create SVG overlay
    const svg = `<svg width="${imageWidth}" height="${imageHeight}" xmlns="http://www.w3.org/2000/svg">
      <image x="${x}" y="${y}" width="${logoWidth}" height="${logoHeight}"
             href="data:image/png;base64,${logoBase64}"
             opacity="${logoOpacity}" />
    </svg>`;

    return {
      svg,
      position: { x, y, width: logoWidth, height: logoHeight },
    };
  }

  private async addTextOverlay(
    textElement: BrandElements['textElements'][0],
    imageWidth: number,
    imageHeight: number,
    safeZone: BrandElements['safeZone'],
  ): Promise<{
    svg: string;
    position: { x: number; y: number; width: number; height: number };
  }> {
    const {
      content,
      position,
      fontSize,
      fontFamily,
      color,
      backgroundColor,
      opacity,
      padding,
      maxWidth,
    } = textElement;

    // Calculate safe zone boundaries
    const safeLeft = Math.round((imageWidth * safeZone.left) / 100);
    const safeRight = imageWidth - Math.round((imageWidth * safeZone.right) / 100);
    const safeTop = Math.round((imageHeight * safeZone.top) / 100);
    const safeBottom = imageHeight - Math.round((imageHeight * safeZone.bottom) / 100);

    const availableWidth = safeRight - safeLeft - 2 * padding;
    const constrainedMaxWidth = maxWidth ? Math.min(maxWidth, availableWidth) : availableWidth;

    // Measure text using actual font metrics (replaces old 0.6 heuristic)
    // Font weight is assumed to be 400 (normal) for brand overlays
    const estimatedTextWidth = Math.min(constrainedMaxWidth, measureText(content, fontSize, fontFamily, 400));
    const textHeight = fontSize + padding * 2;

    // Calculate position
    let x = safeLeft;
    let y = safeTop;

    switch (position) {
      case 'center':
        x = (imageWidth - estimatedTextWidth) / 2;
        y = (imageHeight - textHeight) / 2;
        break;
      case 'top-right':
        x = safeRight - estimatedTextWidth - padding;
        y = safeTop + padding;
        break;
      case 'bottom-left':
        x = safeLeft + padding;
        y = safeBottom - textHeight - padding;
        break;
      case 'bottom-right':
        x = safeRight - estimatedTextWidth - padding;
        y = safeBottom - textHeight - padding;
        break;
      case 'top':
        x = (imageWidth - estimatedTextWidth) / 2;
        y = safeTop + padding;
        break;
      case 'bottom':
        x = (imageWidth - estimatedTextWidth) / 2;
        y = safeBottom - textHeight - padding;
        break;
      case 'top-left':
        x = safeLeft + padding;
        y = safeTop + padding;
        break;
    }

    // Ensure text stays within bounds
    x = Math.max(padding, Math.min(x, imageWidth - estimatedTextWidth - padding));
    y = Math.max(padding, Math.min(y, imageHeight - textHeight - padding));

    // Create SVG with text
    const bgRect = backgroundColor
      ? `<rect x="${x - padding}" y="${y - padding}" width="${estimatedTextWidth + padding * 2}" height="${textHeight}" fill="${backgroundColor}" opacity="${opacity * 0.8}" />`
      : '';

    const svg = `<svg width="${imageWidth}" height="${imageHeight}" xmlns="http://www.w3.org/2000/svg">
      ${bgRect}
      <text x="${x}" y="${y + fontSize * 0.75}"
            font-size="${fontSize}"
            font-family="${fontFamily}"
            fill="${color}"
            opacity="${opacity}"
            text-anchor="start"
            word-spacing="0"
            letter-spacing="0">${this.escapeXml(content)}</text>
    </svg>`;

    return {
      svg,
      position: {
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(estimatedTextWidth),
        height: Math.round(textHeight),
      },
    };
  }

  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  async validateBrandElements(brandElements: BrandElements): Promise<{
    isValid: boolean;
    issues: string[];
    warnings: string[];
  }> {
    const issues: string[] = [];
    const warnings: string[] = [];

    try {
      BrandElementsSchema.parse(brandElements);
    } catch (error) {
      if (error instanceof z.ZodError) {
        issues.push(...error.errors.map((e) => `${e.path.join('.')}: ${e.message}`));
      }
    }

    if (!brandElements.logoBuffer && brandElements.textElements.length === 0) {
      warnings.push('No brand elements provided (no logo or text)');
    }

    if (brandElements.logoBuffer) {
      try {
        const metadata = await sharp(brandElements.logoBuffer).metadata();
        if (!metadata.width || !metadata.height) {
          issues.push('Logo has invalid dimensions');
        } else if (metadata.width < 20 || metadata.height < 20) {
          warnings.push('Logo is very small, may appear pixelated');
        }
      } catch (error) {
        issues.push(`Logo validation failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    if (brandElements.textElements.length > 5) {
      warnings.push('Too many text elements; consider limiting to 5 or fewer for clarity');
    }

    return {
      isValid: issues.length === 0,
      issues,
      warnings,
    };
  }
}

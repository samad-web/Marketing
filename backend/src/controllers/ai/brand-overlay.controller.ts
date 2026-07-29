import { Request, Response } from 'express';
import { BrandOverlayService, BrandElementsSchema } from '../../services/ai/brand-overlay.service.js';
import { measureText } from '../../services/text.service.js';

const brandOverlay = new BrandOverlayService();

export const brandOverlayController = {
  async applyOverlay(req: Request, res: Response) {
    try {
      const {
        imageBuffer,
        width,
        height,
        logoBuffer,
        logoPosition,
        logoWidth,
        logoOpacity,
        logoMargin,
        textElements,
        safeZone,
      } = req.body;

      if (!imageBuffer) {
        res.status(400).json({ error: 'imageBuffer is required' });
        return;
      }

      if (!width || !height) {
        res.status(400).json({ error: 'width and height are required' });
        return;
      }

      // Convert base64 if provided
      let imageBufferConverted: Buffer;
      if (typeof imageBuffer === 'string') {
        imageBufferConverted = Buffer.from(imageBuffer, 'base64');
      } else if (Buffer.isBuffer(imageBuffer)) {
        imageBufferConverted = imageBuffer;
      } else {
        res.status(400).json({ error: 'imageBuffer must be a Buffer or base64-encoded string' });
        return;
      }

      let logoBufferConverted: Buffer | undefined;
      if (logoBuffer) {
        if (typeof logoBuffer === 'string') {
          logoBufferConverted = Buffer.from(logoBuffer, 'base64');
        } else if (Buffer.isBuffer(logoBuffer)) {
          logoBufferConverted = logoBuffer;
        }
      }

      const brandElements = {
        logoBuffer: logoBufferConverted,
        logoPosition: logoPosition || 'top-right',
        logoWidth: logoWidth || 80,
        logoOpacity: logoOpacity !== undefined ? logoOpacity : 0.95,
        logoMargin: logoMargin || 15,
        textElements: textElements || [],
        safeZone: safeZone || { top: 15, bottom: 15, left: 15, right: 15 },
      };

      // Validate brand elements
      const validation = await brandOverlay.validateBrandElements(brandElements);
      if (!validation.isValid) {
        res.status(400).json({
          error: 'Invalid brand elements',
          issues: validation.issues,
          warnings: validation.warnings,
        });
        return;
      }

      // Apply overlay
      const result = await brandOverlay.overlayBrandElements(
        imageBufferConverted,
        width,
        height,
        brandElements,
      );

      res.json({
        success: true,
        imageBuffer: result.imageBuffer.toString('base64'),
        width: result.width,
        height: result.height,
        elementsApplied: result.elementsApplied,
        placementDetails: result.placementDetails,
        timestamp: result.timestamp,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async validateElements(req: Request, res: Response) {
    try {
      const { logoBuffer, logoPosition, logoWidth, logoOpacity, logoMargin, textElements, safeZone } = req.body;

      let logoBufferConverted: Buffer | undefined;
      if (logoBuffer) {
        if (typeof logoBuffer === 'string') {
          logoBufferConverted = Buffer.from(logoBuffer, 'base64');
        } else if (Buffer.isBuffer(logoBuffer)) {
          logoBufferConverted = logoBuffer;
        }
      }

      const brandElements = {
        logoBuffer: logoBufferConverted,
        logoPosition: logoPosition || 'top-right',
        logoWidth: logoWidth || 80,
        logoOpacity: logoOpacity !== undefined ? logoOpacity : 0.95,
        logoMargin: logoMargin || 15,
        textElements: textElements || [],
        safeZone: safeZone || { top: 15, bottom: 15, left: 15, right: 15 },
      };

      const validation = await brandOverlay.validateBrandElements(brandElements);

      res.json({
        isValid: validation.isValid,
        issues: validation.issues,
        warnings: validation.warnings,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getOverlayPreview(req: Request, res: Response) {
    try {
      const {
        imageBuffer,
        width,
        height,
        logoPosition,
        logoWidth,
        logoMargin,
        textElements,
        safeZone,
      } = req.body;

      if (!width || !height) {
        res.status(400).json({ error: 'width and height are required' });
        return;
      }

      const brandElements = {
        logoBuffer: undefined,
        logoPosition: logoPosition || 'top-right',
        logoWidth: logoWidth || 80,
        logoOpacity: 0.95,
        logoMargin: logoMargin || 15,
        textElements: textElements || [],
        safeZone: safeZone || { top: 15, bottom: 15, left: 15, right: 15 },
      };

      // Calculate safe zone boundaries
      const safeLeft = Math.round((width * brandElements.safeZone.left) / 100);
      const safeRight = width - Math.round((width * brandElements.safeZone.right) / 100);
      const safeTop = Math.round((height * brandElements.safeZone.top) / 100);
      const safeBottom = height - Math.round((height * brandElements.safeZone.bottom) / 100);

      // Simulate text placements
      const placements = textElements.map((text: any, index: number) => {
        const fontSize = text.fontSize || 48;
        const fontFamily = text.fontFamily || 'Arial';
        // Measure text using actual font metrics (replaces old 0.6 heuristic)
        const estimatedTextWidth = Math.min(text.maxWidth || 400, measureText(text.content, fontSize, fontFamily, 400));
        const textHeight = fontSize + (text.padding || 15) * 2;

        let x = safeLeft;
        let y = safeTop + index * (textHeight + 20);

        switch (text.position) {
          case 'center':
            x = (width - estimatedTextWidth) / 2;
            y = (height - textHeight) / 2;
            break;
          case 'bottom':
            x = (width - estimatedTextWidth) / 2;
            y = safeBottom - textHeight - (text.padding || 15);
            break;
          case 'top':
            x = (width - estimatedTextWidth) / 2;
            y = safeTop + (text.padding || 15);
            break;
        }

        return {
          id: text.id || `text-${index}`,
          content: text.content,
          position: { x: Math.round(x), y: Math.round(y), width: Math.round(estimatedTextWidth), height: Math.round(textHeight) },
        };
      });

      res.json({
        safeZone: {
          left: safeLeft,
          right: safeRight,
          top: safeTop,
          bottom: safeBottom,
          width: safeRight - safeLeft,
          height: safeBottom - safeTop,
        },
        textPlacements: placements,
        totalWidth: width,
        totalHeight: height,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};

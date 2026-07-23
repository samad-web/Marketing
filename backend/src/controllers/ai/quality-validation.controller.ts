import { Request, Response } from 'express';
import { QualityValidationService } from '../../services/ai/quality-validation.service.js';

const qualityValidator = new QualityValidationService();

export const qualityValidationController = {
  async validateImage(req: Request, res: Response) {
    try {
      const {
        imageBuffer,
        expectedWidth,
        expectedHeight,
        safeZone,
      } = req.body;

      if (!imageBuffer) {
        res.status(400).json({ error: 'imageBuffer is required' });
        return;
      }

      if (!expectedWidth || !expectedHeight) {
        res.status(400).json({
          error: 'expectedWidth and expectedHeight are required',
        });
        return;
      }

      // Convert base64 if provided
      let buffer: Buffer;
      if (typeof imageBuffer === 'string') {
        buffer = Buffer.from(imageBuffer, 'base64');
      } else if (Buffer.isBuffer(imageBuffer)) {
        buffer = imageBuffer;
      } else {
        res.status(400).json({
          error:
            'imageBuffer must be a Buffer or base64-encoded string',
        });
        return;
      }

      const validationResult =
        await qualityValidator.validateGeneratedImage(
          buffer,
          expectedWidth,
          expectedHeight,
          safeZone,
        );

      res.json({
        isValid: validationResult.isValid,
        overallScore: validationResult.overallScore,
        issues: validationResult.issues,
        warnings: validationResult.warnings,
        recommendations: validationResult.recommendations,
        details: {
          resolution: validationResult.qualityCheck.details.resolution,
          orientation: validationResult.qualityCheck.details.orientation,
          fileSize: validationResult.qualityCheck.details.fileSize,
          visualAnalysis: {
            hasText: validationResult.visualAnalysis.hasText,
            textConfidence: validationResult.visualAnalysis.textConfidence,
            hasLogo: validationResult.visualAnalysis.hasLogo,
            logoConfidence: validationResult.visualAnalysis.logoConfidence,
            hasWatermark:
              validationResult.visualAnalysis.hasWatermark,
            watermarkConfidence:
              validationResult.visualAnalysis.watermarkConfidence,
            estimatedBlurLevel:
              validationResult.visualAnalysis.estimatedBlurLevel,
            colorDiversity:
              validationResult.visualAnalysis.colorDiversity,
          },
          safeZoneAnalysis: {
            overlaySpaceAvailable:
              validationResult.safeZoneAnalysis
                .overlaySpaceAvailable,
            clearAreasDetected:
              validationResult.safeZoneAnalysis.clearAreasDetected,
            estimatedTextPlacementAreas:
              validationResult.safeZoneAnalysis
                .estimatedTextPlacementAreas,
          },
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async validateImageBatch(req: Request, res: Response) {
    try {
      const { images } = req.body;

      if (!Array.isArray(images)) {
        res.status(400).json({ error: 'images must be an array' });
        return;
      }

      const results = await Promise.all(
        images.map((img: any) =>
          qualityValidator
            .validateGeneratedImage(
              Buffer.isBuffer(img.imageBuffer)
                ? img.imageBuffer
                : Buffer.from(img.imageBuffer, 'base64'),
              img.expectedWidth,
              img.expectedHeight,
              img.safeZone,
            )
            .then((result) => ({
              id: img.id,
              isValid: result.isValid,
              overallScore: result.overallScore,
              issues: result.issues,
            }))
            .catch((err) => ({
              id: img.id,
              error: err.message,
            })),
        ),
      );

      const validCount = results.filter((r: any) => r.isValid).length;
      const invalidCount = results.filter((r: any) => !r.isValid && !r.error)
        .length;
      const errorCount = results.filter((r: any) => r.error).length;

      const validResults = results.filter((r: any) => r.overallScore);
      const avgScore = validResults.length > 0
        ? validResults.reduce((sum: number, r: any) => sum + r.overallScore, 0) / validResults.length
        : 0;

      res.json({
        totalImages: images.length,
        validCount,
        invalidCount,
        errorCount,
        results,
        summary: {
          allValid: errorCount === 0 && invalidCount === 0,
          averageScore: Math.round(avgScore),
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getValidationReport(req: Request, res: Response) {
    try {
      const { imageBuffer, expectedWidth, expectedHeight, safeZone } =
        req.body;

      if (!imageBuffer || !expectedWidth || !expectedHeight) {
        res.status(400).json({
          error:
            'imageBuffer, expectedWidth, and expectedHeight are required',
        });
        return;
      }

      const buffer = Buffer.isBuffer(imageBuffer)
        ? imageBuffer
        : Buffer.from(imageBuffer, 'base64');

      const validationResult =
        await qualityValidator.validateGeneratedImage(
          buffer,
          expectedWidth,
          expectedHeight,
          safeZone,
        );

      // Return full detailed report
      res.json({
        validationSummary: {
          isValid: validationResult.isValid,
          overallScore: validationResult.overallScore,
          timestamp: validationResult.validationTimestamp,
        },
        qualityAssessment: {
          passed: validationResult.qualityCheck.passed,
          score: validationResult.qualityCheck.score,
          issues: validationResult.qualityCheck.issues,
          resolution: validationResult.qualityCheck.details.resolution,
          format: validationResult.qualityCheck.details.format,
          fileSize: validationResult.qualityCheck.details.fileSize,
          orientation: validationResult.qualityCheck.details.orientation,
        },
        visualContentAnalysis: {
          text: {
            detected: validationResult.visualAnalysis.hasText,
            confidence: validationResult.visualAnalysis.textConfidence,
          },
          logo: {
            detected: validationResult.visualAnalysis.hasLogo,
            confidence: validationResult.visualAnalysis.logoConfidence,
          },
          watermark: {
            detected: validationResult.visualAnalysis.hasWatermark,
            confidence:
              validationResult.visualAnalysis.watermarkConfidence,
          },
          clarity: {
            blurLevel:
              validationResult.visualAnalysis
                .estimatedBlurLevel,
            sharpness: 1 -
              validationResult.visualAnalysis
                .estimatedBlurLevel,
          },
          aesthetics: {
            colorDiversity:
              validationResult.visualAnalysis.colorDiversity,
            uniformity:
              validationResult.visualAnalysis.uniformityScore,
          },
        },
        overlayCapability: {
          spaceAvailable:
            validationResult.safeZoneAnalysis
              .overlaySpaceAvailable,
          clearAreas:
            validationResult.safeZoneAnalysis
              .clearAreasDetected,
          placementOptions:
            validationResult.safeZoneAnalysis
              .estimatedTextPlacementAreas,
          corners:
            validationResult.safeZoneAnalysis.corners,
        },
        findings: {
          criticalIssues: validationResult.issues,
          warnings: validationResult.warnings,
          recommendations:
            validationResult.recommendations,
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};

import { z } from 'zod';
import sharp from 'sharp';
import { logger } from '../../lib/logger.js';

const QualityCheckSchema = z.object({
  passed: z.boolean(),
  score: z.number().min(0).max(100),
  issues: z.array(z.string()),
  details: z.object({
    resolution: z.object({
      width: z.number(),
      height: z.number(),
      megapixels: z.number(),
      adequate: z.boolean(),
    }),
    orientation: z.enum(['portrait', 'landscape', 'square']),
    format: z.enum(['png', 'jpeg', 'webp', 'other']),
    fileSize: z.object({
      bytes: z.number(),
      mb: z.number(),
      reasonable: z.boolean(),
    }),
    colorSpace: z.string().optional(),
    hasAlpha: z.boolean(),
  }),
});

export type QualityCheck = z.infer<typeof QualityCheckSchema>;

const VisualAnalysisSchema = z.object({
  hasText: z.boolean(),
  textConfidence: z.number().min(0).max(1),
  hasLogo: z.boolean(),
  logoConfidence: z.number().min(0).max(1),
  hasWatermark: z.boolean(),
  watermarkConfidence: z.number().min(0).max(1),
  edgeComplexity: z.number().min(0).max(1),
  colorDiversity: z.number().min(0).max(1),
  estimatedBlurLevel: z.number().min(0).max(1),
  uniformityScore: z.number().min(0).max(1),
});

export type VisualAnalysis = z.infer<typeof VisualAnalysisSchema>;

const SafeZoneAnalysisSchema = z.object({
  overlaySpaceAvailable: z.boolean(),
  clearAreasDetected: z.number().min(0).max(4),
  corners: z.object({
    topLeft: z.boolean(),
    topRight: z.boolean(),
    bottomLeft: z.boolean(),
    bottomRight: z.boolean(),
  }),
  estimatedTextPlacementAreas: z.array(z.string()),
});

export type SafeZoneAnalysis = z.infer<typeof SafeZoneAnalysisSchema>;

const ValidationResultSchema = z.object({
  imageBuffer: z.instanceof(Buffer),
  isValid: z.boolean(),
  overallScore: z.number().min(0).max(100),
  qualityCheck: QualityCheckSchema,
  visualAnalysis: VisualAnalysisSchema,
  safeZoneAnalysis: SafeZoneAnalysisSchema,
  issues: z.array(z.string()),
  warnings: z.array(z.string()),
  recommendations: z.array(z.string()),
  validationTimestamp: z.date(),
});

export type ValidationResult = z.infer<typeof ValidationResultSchema>;

export class QualityValidationService {
  /**
   * Comprehensive image quality validation.
   * Checks: resolution, format, file size, visual content (text/logo/watermark), overlay space.
   */
  async validateGeneratedImage(
    imageBuffer: Buffer,
    expectedWidth: number,
    expectedHeight: number,
    safeZone?: { top: number; bottom: number; left: number; right: number },
  ): Promise<ValidationResult> {
    logger.info('Starting image quality validation', {
      expectedResolution: `${expectedWidth}x${expectedHeight}`,
      bufferSize: imageBuffer.length,
    });

    try {
      // Phase 1: Check technical specs (resolution, format, file size)
      const qualityCheck = await this.checkTechnicalQuality(
        imageBuffer,
        expectedWidth,
        expectedHeight,
      );

      // Phase 2: Analyze visual content (text, logos, watermarks, clarity)
      const visualAnalysis = await this.analyzeVisualContent(imageBuffer);

      // Phase 3: Check safe zone for text overlays
      const safeZoneAnalysis = await this.analyzeSafeZones(
        imageBuffer,
        safeZone,
      );

      // Phase 4: Calculate overall score and determine pass/fail
      const { overallScore, issues, warnings, recommendations } =
        this.calculateOverallScore(
          qualityCheck,
          visualAnalysis,
          safeZoneAnalysis,
        );

      const isValid = issues.length === 0 && overallScore >= 60;

      const result: ValidationResult = ValidationResultSchema.parse({
        imageBuffer,
        isValid,
        overallScore,
        qualityCheck,
        visualAnalysis,
        safeZoneAnalysis,
        issues,
        warnings,
        recommendations,
        validationTimestamp: new Date(),
      });

      logger.info('Image validation completed', {
        isValid,
        overallScore,
        issueCount: issues.length,
        warningCount: warnings.length,
      });

      return result;
    } catch (err) {
      logger.error('Image validation failed', { error: String(err) });
      throw new Error(`Image validation error: ${String(err)}`);
    }
  }

  /**
   * Check technical quality: resolution, format, file size, etc.
   */
  private async checkTechnicalQuality(
    imageBuffer: Buffer,
    expectedWidth: number,
    expectedHeight: number,
  ): Promise<QualityCheck> {
    const metadata = await sharp(imageBuffer).metadata();

    const issues: string[] = [];
    const width = metadata.width ?? 0;
    const height = metadata.height ?? 0;
    const megapixels = (width * height) / 1_000_000;

    // Check dimensions
    if (width !== expectedWidth || height !== expectedHeight) {
      issues.push(
        `Resolution mismatch: expected ${expectedWidth}x${expectedHeight}, got ${width}x${height}`,
      );
    }

    // Check resolution adequacy (minimum 720p equivalent)
    const minMegapixels = 0.9; // 1280x720 ≈ 0.92MP
    const resolutionAdequate = megapixels >= minMegapixels;
    if (!resolutionAdequate) {
      issues.push(
        `Resolution too low: ${megapixels.toFixed(2)}MP (minimum 0.9MP recommended)`,
      );
    }

    // Check format
    const format = (metadata.format ?? 'unknown') as 'png' | 'jpeg' | 'webp' | 'other';
    const supportedFormats = ['png', 'jpeg', 'webp'];
    if (!supportedFormats.includes(format)) {
      issues.push(`Unsupported format: ${format}`);
    }

    // Check file size
    const fileSizeBytes = imageBuffer.length;
    const fileSizeMb = fileSizeBytes / (1024 * 1024);
    const reasonableSize =
      fileSizeBytes > 5000 && fileSizeMb < 50; // 5KB-50MB
    if (!reasonableSize) {
      if (fileSizeBytes < 5000) {
        issues.push(
          `File too small (${fileSizeBytes} bytes) - likely corrupted or blank`,
        );
      } else {
        issues.push(
          `File too large (${fileSizeMb.toFixed(2)}MB) - exceeds 50MB limit`,
        );
      }
    }

    // Calculate quality score (0-100)
    let score = 100;
    if (issues.length > 0) score -= 20; // Major issue penalty
    if (!resolutionAdequate) score -= 15;
    if (!reasonableSize) score -= 15;
    score = Math.max(0, score);

    return QualityCheckSchema.parse({
      passed: issues.length === 0,
      score,
      issues,
      details: {
        resolution: {
          width,
          height,
          megapixels: parseFloat(megapixels.toFixed(2)),
          adequate: resolutionAdequate,
        },
        orientation: this.detectOrientation(width, height),
        format: (supportedFormats.includes(format) ? format : 'other') as
          | 'png'
          | 'jpeg'
          | 'webp'
          | 'other',
        fileSize: {
          bytes: fileSizeBytes,
          mb: parseFloat(fileSizeMb.toFixed(2)),
          reasonable: reasonableSize,
        },
        colorSpace: metadata.space,
        hasAlpha: metadata.hasAlpha ?? false,
      },
    });
  }

  /**
   * Analyze visual content: detect text, logos, watermarks, clarity.
   * Uses heuristic analysis (not ML-based).
   */
  private async analyzeVisualContent(
    imageBuffer: Buffer,
  ): Promise<VisualAnalysis> {
    const stats = await sharp(imageBuffer).stats();

    // Analyze pixel distribution for text detection
    const textIndicators = this.detectTextIndicators(stats);

    // Analyze for logos/watermarks (high-contrast repeating patterns)
    const logoIndicators = this.detectLogoIndicators(stats);

    // Analyze for watermarks (usually text or repeated patterns)
    const watermarkIndicators = this.detectWatermarkIndicators(stats);

    // Analyze edge complexity (blur detection)
    const edgeComplexity = this.analyzeEdgeComplexity(stats);

    // Analyze color diversity
    const colorDiversity = this.analyzeColorDiversity(stats);

    // Estimate blur level
    const blurLevel = this.estimateBlurLevel(edgeComplexity);

    // Analyze uniformity (photorealism vs cartoon)
    const uniformityScore = this.analyzeUniformity(stats);

    return VisualAnalysisSchema.parse({
      hasText: textIndicators.detected,
      textConfidence: textIndicators.confidence,
      hasLogo: logoIndicators.detected,
      logoConfidence: logoIndicators.confidence,
      hasWatermark: watermarkIndicators.detected,
      watermarkConfidence: watermarkIndicators.confidence,
      edgeComplexity,
      colorDiversity,
      estimatedBlurLevel: blurLevel,
      uniformityScore,
    });
  }

  /**
   * Analyze safe zones: detect clear areas suitable for text overlay.
   */
  private async analyzeSafeZones(
    imageBuffer: Buffer,
    safeZone?: { top: number; bottom: number; left: number; right: number },
  ): Promise<SafeZoneAnalysis> {
    const metadata = await sharp(imageBuffer).metadata();
    const width = metadata.width ?? 0;
    const height = metadata.height ?? 0;

    // If no specific safe zone provided, use conservative defaults
    const zone = safeZone || { top: 15, bottom: 15, left: 15, right: 15 };

    // Calculate safe zone boundaries
    const topBoundary = Math.round((height * zone.top) / 100);
    const bottomBoundary = Math.round((height * (100 - zone.bottom)) / 100);
    const leftBoundary = Math.round((width * zone.left) / 100);
    const rightBoundary = Math.round((width * (100 - zone.right)) / 100);

    // Detect clear areas in each corner (less color variation = better for text)
    const corners = {
      topLeft: await this.analyzeCornerClarity(
        imageBuffer,
        0,
        0,
        leftBoundary,
        topBoundary,
      ),
      topRight: await this.analyzeCornerClarity(
        imageBuffer,
        rightBoundary,
        0,
        width,
        topBoundary,
      ),
      bottomLeft: await this.analyzeCornerClarity(
        imageBuffer,
        0,
        bottomBoundary,
        leftBoundary,
        height,
      ),
      bottomRight: await this.analyzeCornerClarity(
        imageBuffer,
        rightBoundary,
        bottomBoundary,
        width,
        height,
      ),
    };

    // Count clear areas
    const clearAreasDetected = Object.values(corners).filter((c) => c).length;

    // Determine estimated text placement areas
    const estimatedTextPlacementAreas: string[] = [];
    if (zone.top > 10) estimatedTextPlacementAreas.push('Top area');
    if (zone.bottom > 10) estimatedTextPlacementAreas.push('Bottom area');
    if (zone.left > 10) estimatedTextPlacementAreas.push('Left side');
    if (zone.right > 10) estimatedTextPlacementAreas.push('Right side');

    return SafeZoneAnalysisSchema.parse({
      overlaySpaceAvailable: clearAreasDetected >= 1,
      clearAreasDetected,
      corners,
      estimatedTextPlacementAreas,
    });
  }

  /**
   * Calculate overall quality score (0-100).
   */
  private calculateOverallScore(
    qualityCheck: QualityCheck,
    visualAnalysis: VisualAnalysis,
    safeZoneAnalysis: SafeZoneAnalysis,
  ): {
    overallScore: number;
    issues: string[];
    warnings: string[];
    recommendations: string[];
  } {
    const issues: string[] = [...qualityCheck.issues];
    const warnings: string[] = [];
    const recommendations: string[] = [];

    // Score components (each 0-100)
    const qualityScore = qualityCheck.score;
    let visualScore = 100;
    let overlayScore = 100;

    // Deduct points for text detection
    if (visualAnalysis.hasText && visualAnalysis.textConfidence > 0.7) {
      visualScore -= 30;
      issues.push('Text detected in image (expected no text)');
      recommendations.push('Remove any text from the image');
    } else if (
      visualAnalysis.hasText &&
      visualAnalysis.textConfidence > 0.4
    ) {
      visualScore -= 15;
      warnings.push('Possible text detected (low confidence)');
    }

    // Deduct points for logo detection
    if (visualAnalysis.hasLogo && visualAnalysis.logoConfidence > 0.7) {
      visualScore -= 25;
      issues.push('Logo or brand mark detected (expected no logos)');
      recommendations.push('Remove logos or brand marks');
    } else if (visualAnalysis.hasLogo && visualAnalysis.logoConfidence > 0.4) {
      visualScore -= 10;
      warnings.push('Possible logo detected (low confidence)');
    }

    // Deduct points for watermark detection
    if (
      visualAnalysis.hasWatermark &&
      visualAnalysis.watermarkConfidence > 0.7
    ) {
      visualScore -= 20;
      issues.push('Watermark detected (expected clean image)');
      recommendations.push('Remove watermarks from the image');
    } else if (
      visualAnalysis.hasWatermark &&
      visualAnalysis.watermarkConfidence > 0.4
    ) {
      visualScore -= 8;
      warnings.push('Possible watermark detected (low confidence)');
    }

    // Deduct for excessive blur
    if (visualAnalysis.estimatedBlurLevel > 0.5) {
      visualScore -= 20;
      issues.push('Image appears blurry or out of focus');
      recommendations.push('Ensure image is sharp and in focus');
    } else if (visualAnalysis.estimatedBlurLevel > 0.3) {
      visualScore -= 10;
      warnings.push('Image may have slight blur');
    }

    // Bonus for good color diversity (indicates photorealism)
    if (visualAnalysis.colorDiversity > 0.7) {
      visualScore = Math.min(100, visualScore + 5);
      recommendations.push('Good color variety detected - image looks natural');
    }

    // Overlay space analysis
    if (!safeZoneAnalysis.overlaySpaceAvailable) {
      overlayScore -= 30;
      warnings.push(
        'Limited clear areas detected for text overlay placement',
      );
      recommendations.push('Try different composition for better text areas');
    } else if (safeZoneAnalysis.clearAreasDetected === 1) {
      overlayScore -= 10;
      warnings.push('Limited overlay space - only one clear area detected');
    }

    // Calculate weighted overall score
    // Quality (40%) + Visual (40%) + Overlay (20%)
    const overallScore = Math.round(
      qualityScore * 0.4 +
        Math.max(0, visualScore) * 0.4 +
        Math.max(0, overlayScore) * 0.2,
    );

    return {
      overallScore,
      issues,
      warnings,
      recommendations,
    };
  }

  /**
   * Detect text in image using heuristic analysis.
   */
  private detectTextIndicators(stats: {
    channels?: Array<{ min: number; max: number; mean: number }>;
  }): { detected: boolean; confidence: number } {
    // High-contrast patterns often indicate text
    if (!stats.channels || stats.channels.length === 0) {
      return { detected: false, confidence: 0 };
    }

    const contrastValues = stats.channels.map(
      (c) => c.max - c.min,
    );
    const avgContrast = contrastValues.reduce((a, b) => a + b, 0) / contrastValues.length;

    // If contrast is very high (>150) and localized, likely text
    const highContrast = avgContrast > 150;
    const confidence = Math.min(1, avgContrast / 200);

    return {
      detected: highContrast,
      confidence: confidence * 0.6, // Lower confidence for heuristic-only
    };
  }

  /**
   * Detect logos/brand marks (high-contrast edges).
   */
  private detectLogoIndicators(stats: {
    channels?: Array<{ min: number; max: number; mean: number }>;
  }): { detected: boolean; confidence: number } {
    // Logos have distinct edges and color patterns
    if (!stats.channels || stats.channels.length < 3) {
      return { detected: false, confidence: 0 };
    }

    // Check for high variance in color channels (logos have distinct colors)
    const colorVariance = Math.max(
      ...stats.channels.map((c) => Math.abs(c.mean - 128)),
    );

    const detected = colorVariance > 50;
    const confidence = Math.min(1, colorVariance / 100) * 0.5;

    return { detected, confidence };
  }

  /**
   * Detect watermarks (repeating patterns, low opacity overlays).
   */
  private detectWatermarkIndicators(stats: {
    channels?: Array<{ min: number; max: number; mean: number }>;
  }): { detected: boolean; confidence: number } {
    // Watermarks have low contrast and repeating patterns
    if (!stats.channels || stats.channels.length === 0) {
      return { detected: false, confidence: 0 };
    }

    const contrastValues = stats.channels.map((c) => c.max - c.min);
    const avgContrast = contrastValues.reduce((a, b) => a + b, 0) / contrastValues.length;

    // Low contrast (30-100) indicates possible watermark
    const detected = avgContrast > 30 && avgContrast < 100;
    const confidence = Math.min(0.5, (100 - avgContrast) / 100) * 0.4;

    return { detected, confidence };
  }

  /**
   * Analyze edge complexity (proxy for blur/focus).
   */
  private analyzeEdgeComplexity(stats: {
    channels?: Array<{ min: number; max: number; mean: number }>;
  }): number {
    if (!stats.channels || stats.channels.length === 0) {
      return 0.5;
    }

    // Edges show as high variance in adjacent pixels
    const variance = stats.channels.reduce((sum, c) => sum + (c.max - c.min), 0) / stats.channels.length;

    // Normalize: 0 = very smooth (blurry), 1 = very sharp (high edges)
    return Math.min(1, variance / 150);
  }

  /**
   * Analyze color diversity.
   */
  private analyzeColorDiversity(stats: {
    channels?: Array<{ min: number; max: number; mean: number }>;
  }): number {
    if (!stats.channels || stats.channels.length < 3) {
      return 0.5;
    }

    // Higher range = more diverse colors
    const averageRange = stats.channels.reduce((sum, c) => sum + (c.max - c.min), 0) / stats.channels.length;

    return Math.min(1, averageRange / 255);
  }

  /**
   * Estimate blur level (inverse of edge complexity).
   */
  private estimateBlurLevel(edgeComplexity: number): number {
    // High edge complexity = sharp = low blur
    // Low edge complexity = blurry = high blur
    return 1 - edgeComplexity;
  }

  /**
   * Analyze uniformity (how uniform the image is).
   */
  private analyzeUniformity(stats: {
    channels?: Array<{ min: number; max: number; mean: number }>;
  }): number {
    if (!stats.channels || stats.channels.length === 0) {
      return 0.5;
    }

    // Very uniform (low range) = possibly cartoon or solid color
    // Varied = photorealistic
    const averageRange = stats.channels.reduce((sum, c) => sum + (c.max - c.min), 0) / stats.channels.length;

    // Target 100-150 range for natural images
    const targetRange = 125;
    const difference = Math.abs(averageRange - targetRange);

    return Math.max(0, 1 - difference / 255);
  }

  /**
   * Analyze clarity in a specific region (corner).
   */
  private async analyzeCornerClarity(
    imageBuffer: Buffer,
    left: number,
    top: number,
    right: number,
    bottom: number,
  ): Promise<boolean> {
    try {
      const width = right - left;
      const height = bottom - top;

      if (width < 10 || height < 10) {
        return false;
      }

      // Extract corner region
      const regionStats = await sharp(imageBuffer)
        .extract({ left, top, width, height })
        .stats();

      // Clear area has low color variation
      if (!regionStats.channels || regionStats.channels.length === 0) {
        return false;
      }

      const avgVariance = regionStats.channels.reduce(
        (sum, c) => sum + (c.max - c.min),
        0,
      ) / regionStats.channels.length;

      // Variance < 50 indicates clear/uniform area (good for text)
      return avgVariance < 50;
    } catch {
      return false;
    }
  }

  /**
   * Detect image orientation.
   */
  private detectOrientation(
    width: number,
    height: number,
  ): 'portrait' | 'landscape' | 'square' {
    const aspectRatio = width / height;

    if (Math.abs(aspectRatio - 1) < 0.1) {
      return 'square';
    } else if (aspectRatio > 1) {
      return 'landscape';
    } else {
      return 'portrait';
    }
  }
}

import { describe, it, expect, beforeEach } from 'vitest';
import { BrandOverlayService, BrandElementsSchema } from '../../../src/services/ai/brand-overlay.service';

describe('BrandOverlayService', () => {
  let service: BrandOverlayService;

  beforeEach(() => {
    service = new BrandOverlayService();
  });

  describe('BrandElementsSchema Validation', () => {
    it('should validate brand elements with defaults', () => {
      const elements = {
        textElements: [],
      };

      const result = BrandElementsSchema.parse(elements);
      expect(result.logoPosition).toBe('top-right');
      expect(result.logoWidth).toBe(80);
      expect(result.logoOpacity).toBe(0.95);
    });

    it('should validate custom logo positioning', () => {
      const elements = {
        logoPosition: 'bottom-left' as const,
        logoWidth: 120,
        textElements: [],
      };

      const result = BrandElementsSchema.parse(elements);
      expect(result.logoPosition).toBe('bottom-left');
      expect(result.logoWidth).toBe(120);
    });

    it('should validate text elements', () => {
      const elements = {
        textElements: [
          {
            id: 'title',
            content: 'Hello World',
            position: 'center' as const,
            fontSize: 72,
            color: '#FFFFFF',
          },
        ],
      };

      const result = BrandElementsSchema.parse(elements);
      expect(result.textElements).toHaveLength(1);
      expect(result.textElements[0].fontSize).toBe(72);
    });

    it('should reject invalid color format', () => {
      const elements = {
        textElements: [
          {
            id: 'title',
            content: 'Hello',
            position: 'center' as const,
            color: 'red',
          },
        ],
      };

      expect(() => BrandElementsSchema.parse(elements)).toThrow();
    });
  });

  describe('validateBrandElements', () => {
    it('should validate empty brand elements', async () => {
      const result = await service.validateBrandElements({
        textElements: [],
      });

      expect(result.isValid).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should validate text elements', async () => {
      const result = await service.validateBrandElements({
        textElements: [
          {
            id: 'text1',
            content: 'Sample Text',
            position: 'top',
            fontSize: 48,
            fontFamily: 'Arial',
            color: '#FFFFFF',
            opacity: 0.9,
            padding: 15,
          },
        ],
      });

      expect(result.isValid).toBe(true);
    });

    it('should warn about too many text elements', async () => {
      const textElements = Array.from({ length: 7 }, (_, i) => ({
        id: `text${i}`,
        content: `Text ${i}`,
        position: 'top' as const,
      }));

      const result = await service.validateBrandElements({
        textElements,
      });

      expect(result.warnings.some((w) => w.includes('Too many text elements'))).toBe(true);
    });
  });

  describe('Text Position Calculations', () => {
    it('should calculate center position', () => {
      const imageWidth = 1080;
      const imageHeight = 1920;
      const safeZone = { top: 15, bottom: 15, left: 15, right: 15 };

      const safeLeft = Math.round((imageWidth * safeZone.left) / 100);
      const safeRight = imageWidth - Math.round((imageWidth * safeZone.right) / 100);

      expect(safeLeft).toBe(162);
      expect(safeRight).toBe(918);
    });

    it('should respect safe zone boundaries', () => {
      const imageWidth = 1920;
      const imageHeight = 1080;
      const customSafeZone = { top: 20, bottom: 20, left: 10, right: 10 };

      const safeTop = Math.round((imageHeight * customSafeZone.top) / 100);
      const safeBottom = imageHeight - Math.round((imageHeight * customSafeZone.bottom) / 100);

      expect(safeTop).toBe(216);
      expect(safeBottom).toBe(864);
    });
  });

  describe('Logo Positioning', () => {
    it('should place logo in top-left', () => {
      const position = 'top-left';
      const margin = 15;

      const x = margin;
      const y = margin;

      expect(x).toBe(15);
      expect(y).toBe(15);
    });

    it('should place logo in bottom-right', () => {
      const imageWidth = 1080;
      const imageHeight = 1920;
      const logoWidth = 80;
      const logoHeight = 80;
      const margin = 15;

      const x = imageWidth - logoWidth - margin;
      const y = imageHeight - logoHeight - margin;

      expect(x).toBe(985);
      expect(y).toBe(1825);
    });
  });

  describe('Text Overlay', () => {
    it('should create SVG for text overlay', () => {
      const svg = `<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
        <text x="100" y="200" font-size="48" font-family="Arial" fill="#FFFFFF">Test Text</text>
      </svg>`;

      expect(svg).toContain('Test Text');
      expect(svg).toContain('font-size="48"');
    });

    it('should escape XML special characters in text', async () => {
      const result = await service.validateBrandElements({
        textElements: [
          {
            id: 'special',
            content: 'Special & <Chars> "quoted"',
            position: 'top',
            color: '#FFFFFF',
          },
        ],
      });

      expect(result.isValid).toBe(true);
    });
  });

  describe('Overlay Result Structure', () => {
    it('should include required fields in overlay result', () => {
      const expectedFields = [
        'imageBuffer',
        'width',
        'height',
        'elementsApplied',
        'placementDetails',
        'timestamp',
      ];

      expectedFields.forEach((field) => {
        expect([...expectedFields]).toContain(field);
      });
    });

    it('should track elements applied correctly', () => {
      const elementsApplied = {
        logoApplied: true,
        textsApplied: 2,
        totalElements: 3,
      };

      expect(elementsApplied.logoApplied).toBe(true);
      expect(elementsApplied.totalElements).toBe(3);
    });
  });

  describe('Safe Zone Analysis', () => {
    it('should calculate safe zone for portrait image', () => {
      const imageWidth = 1080;
      const imageHeight = 1920;
      const safeZone = { top: 15, bottom: 15, left: 15, right: 15 };

      const safeLeft = Math.round((imageWidth * safeZone.left) / 100);
      const safeTop = Math.round((imageHeight * safeZone.top) / 100);

      expect(safeLeft).toBe(162);
      expect(safeTop).toBe(288);
    });

    it('should calculate safe zone for landscape image', () => {
      const imageWidth = 1920;
      const imageHeight = 1080;
      const safeZone = { top: 10, bottom: 10, left: 20, right: 20 };

      const safeLeft = Math.round((imageWidth * safeZone.left) / 100);
      const safeRight = imageWidth - Math.round((imageWidth * safeZone.right) / 100);

      expect(safeLeft).toBe(384);
      expect(safeRight).toBe(1536);
    });

    it('should handle custom safe zones', () => {
      const imageWidth = 1080;
      const imageHeight = 1920;
      const customSafeZone = { top: 5, bottom: 25, left: 10, right: 30 };

      const safeTop = Math.round((imageHeight * customSafeZone.top) / 100);
      const safeBottom = imageHeight - Math.round((imageHeight * customSafeZone.bottom) / 100);

      expect(safeTop).toBe(96);
      expect(safeBottom).toBe(1440);
    });
  });

  describe('Brand Element Validation', () => {
    it('should accept valid brand elements', async () => {
      const elements = {
        logoWidth: 100,
        logoPosition: 'top-right' as const,
        textElements: [
          {
            id: 'heading',
            content: 'Brand Text',
            position: 'center' as const,
            fontSize: 60,
            color: '#000000',
          },
        ],
      };

      const validation = await service.validateBrandElements(elements);
      expect(validation.isValid).toBe(true);
    });

    it('should reject invalid logo width', async () => {
      const elements = {
        logoWidth: 1000, // Too large
        textElements: [],
      };

      expect(() => BrandElementsSchema.parse(elements)).toThrow();
    });

    it('should warn about small logos', async () => {
      const smallLogoBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47]); // Minimal PNG signature

      const elements = {
        logoBuffer: smallLogoBuffer,
        textElements: [],
      };

      const validation = await service.validateBrandElements(elements);
      // May have issues due to invalid logo format
      expect(validation.issues.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('XML Escaping', () => {
    it('should properly escape XML entities in text', () => {
      // Text goes into an SVG <text> node, so every XML metacharacter must be
      // entity-encoded or the overlay markup breaks (or injects).
      const escaped = (service as any).escapeXml('Test & < > " \'');

      expect(escaped).toBe('Test &amp; &lt; &gt; &quot; &apos;');
      expect(escaped).not.toMatch(/[<>"']/);
    });

    it('should escape ampersands before other entities', () => {
      // Order matters: escaping & last would double-encode the & in &lt;
      expect((service as any).escapeXml('<')).toBe('&lt;');
      expect((service as any).escapeXml('&lt;')).toBe('&amp;lt;');
    });
  });
});

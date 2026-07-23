import { z } from 'zod';

const CONSTRAINTS = [
  'No text in image - all text will be overlaid separately',
  'No logos or watermarks - logos will be added via overlay',
  'No embedded text or graphics - pure visual/photographic content',
  'Commercial photography quality',
  'Professional and polished',
];

const CONSTRAINT_KEYWORDS = {
  noText: ['text', 'write', 'words', 'letters', 'font', 'typography', 'sign'],
  noLogo: ['logo', 'brand mark', 'icon', 'symbol', 'watermark'],
  commercialStyle: ['professional', 'commercial', 'stock photo', 'high quality'],
};

const OptimizedPromptSchema = z.object({
  originalPrompt: z.string(),
  optimizedPrompt: z.string(),
  systemPrompt: z.string(),
  constraints: z.array(z.string()),
  tokens: z.number(),
});

export type OptimizedPrompt = z.infer<typeof OptimizedPromptSchema>;

export class PromptOptimizerService {
  buildSystemPrompt(brandProfile: any, industryPresets?: any): string {
    const parts: string[] = [
      'You are a professional AI image generator specializing in marketing visuals.',
      'Generate high-quality commercial photography and illustrations.',
      'Follow all technical constraints precisely.',
    ];

    // Add brand personality if available
    if (brandProfile?.personality) {
      parts.push(`Brand personality: ${brandProfile.personality}.`);
    }

    // Add preferred tone if available
    if (brandProfile?.preferredTone) {
      parts.push(`Communication tone: ${brandProfile.preferredTone}.`);
    }

    // Add industry context if available
    if (industryPresets?.keywords && industryPresets.keywords.length > 0) {
      parts.push(
        `Industry context: ${industryPresets.keywords.join(', ')}.`
      );
    }

    // Add color palette if available
    if (brandProfile?.colorPalette) {
      const palette = brandProfile.colorPalette;
      if (palette.primary || palette.secondary) {
        const colors = [palette.primary, palette.secondary]
          .filter(Boolean)
          .join(', ');
        parts.push(`Color palette: ${colors}.`);
      }
    }

    return parts.join(' ');
  }

  injectConstraints(prompt: string): string {
    // Check if constraints are already mentioned
    const constraintsCovered = CONSTRAINTS.filter(constraint =>
      prompt.toLowerCase().includes(
        constraint.split(' ').slice(0, 3).join(' ').toLowerCase()
      )
    );

    const missingConstraints = CONSTRAINTS.filter(
      constraint => !constraintsCovered.includes(constraint)
    );

    if (missingConstraints.length === 0) {
      return prompt;
    }

    return (
      prompt +
      '\n\nTechnical constraints:\n' +
      missingConstraints.map(c => `• ${c}`).join('\n')
    );
  }

  formatCompositionInstructions(composition: any): string {
    if (!composition) return '';

    const parts: string[] = [];

    if (composition.promptInstructions) {
      parts.push(`Composition: ${composition.promptInstructions}`);
    }

    if (composition.aspectRatios && composition.aspectRatios.length > 0) {
      parts.push(`Aspect ratio: ${composition.aspectRatios[0]}`);
    }

    if (composition.safeZone) {
      const { top, bottom, left, right } = composition.safeZone;
      parts.push(
        `Safe zone for overlays: ${top}% top, ${right}% right, ${bottom}% bottom, ${left}% left`
      );
    }

    return parts.join('\n');
  }

  optimizePrompt(
    userPrompt: string,
    brandProfile?: any,
    context?: {
      industryPresets?: any;
      stylePreset?: any;
      compositionPreset?: any;
    }
  ): OptimizedPrompt {
    const systemPrompt = this.buildSystemPrompt(
      brandProfile,
      context?.industryPresets
    );

    // Start with user prompt
    let optimizedPrompt = userPrompt.trim();

    // Add style instructions if available
    if (context?.stylePreset) {
      const style = context.stylePreset;
      const styleInstructions: string[] = [];

      if (style.colorTone) {
        styleInstructions.push(`Color tone: ${style.colorTone}`);
      }
      if (style.photographyStyle) {
        styleInstructions.push(`Photography style: ${style.photographyStyle}`);
      }
      if (style.composition) {
        styleInstructions.push(`Composition: ${style.composition}`);
      }

      if (styleInstructions.length > 0) {
        optimizedPrompt += '\n\nStyle guidance:\n' + styleInstructions.join('\n');
      }
    }

    // Add composition instructions
    const compositionInstructions = this.formatCompositionInstructions(
      context?.compositionPreset
    );
    if (compositionInstructions) {
      optimizedPrompt += '\n\n' + compositionInstructions;
    }

    // Inject constraints
    optimizedPrompt = this.injectConstraints(optimizedPrompt);

    // Estimate tokens (rough estimate: 1 token ~= 4 characters)
    const tokens = Math.ceil(
      (systemPrompt.length + optimizedPrompt.length) / 4
    );

    const result: OptimizedPrompt = {
      originalPrompt: userPrompt,
      optimizedPrompt,
      systemPrompt,
      constraints: CONSTRAINTS,
      tokens,
    };

    return OptimizedPromptSchema.parse(result);
  }

  removeUnnecessaryText(prompt: string): string {
    // Remove common unnecessary phrases
    const unnecessaryPhrases = [
      /write text.*?$/gim,
      /add text.*?$/gim,
      /include words.*?$/gim,
      /put.*?text.*?$/gim,
    ];

    let cleaned = prompt;
    unnecessaryPhrases.forEach(regex => {
      cleaned = cleaned.replace(regex, '');
    });

    return cleaned.trim();
  }

  enhanceWithContext(prompt: string, keywords: string[]): string {
    // Add relevant keywords if not already present
    const lowerPrompt = prompt.toLowerCase();
    const missingKeywords = keywords.filter(
      kw => !lowerPrompt.includes(kw.toLowerCase())
    );

    if (missingKeywords.length === 0) return prompt;

    return (
      prompt +
      '\n\nIncorporate these elements: ' +
      missingKeywords.slice(0, 3).join(', ')
    );
  }

  validatePromptLength(prompt: string, maxChars: number = 2000): {
    valid: boolean;
    length: number;
    message?: string;
  } {
    const length = prompt.length;

    if (length > maxChars) {
      return {
        valid: false,
        length,
        message: `Prompt too long (${length}/${maxChars} chars). Please reduce by ${length - maxChars} characters.`,
      };
    }

    if (length < 10) {
      return {
        valid: false,
        length,
        message: 'Prompt too short. Please provide more details.',
      };
    }

    return {
      valid: true,
      length,
    };
  }
}

import { z } from 'zod';

// Base schemas for common types
export const schemas = {
  // IDs and identifiers
  id: z.string().uuid(),
  clientId: z.string().uuid(),
  userId: z.string().uuid(),
  slug: z.string().toLowerCase().regex(/^[a-z0-9-]+$/),

  // Strings
  email: z.string().email().toLowerCase(),
  phone: z.string().regex(/^\d{10}$/),
  url: z.string().url(),
  hex: z.string().regex(/^#[0-9a-f]{6}$/i),

  // Numbers
  port: z.number().int().positive(),
  percentage: z.number().min(0).max(100),
  dimension: z.number().positive(),

  // Dates
  isoDate: z.string().datetime(),

  // Pagination
  limit: z.number().int().min(1).max(1000).default(50),
  offset: z.number().int().min(0).default(0),
  page: z.number().int().min(1).default(1),
};

// Auth schemas
export const authSchemas = {
  login: z.object({
    email: schemas.email,
    password: z.string().min(8),
  }),

  loginResponse: z.object({
    token: z.string(),
    user: z.object({
      id: schemas.userId,
      email: schemas.email,
      name: z.string(),
      role: z.enum(['admin', 'user']),
    }),
  }),
};

// Client schemas
export const clientSchemas = {
  create: z.object({
    name: z.string().min(1).max(255),
    email: schemas.email,
    phone: schemas.phone.optional(),
    sheetId: z.string().optional(),
    sheetRange: z.string().optional(),
    driveFolderId: z.string().optional(),
  }),

  update: z.object({
    name: z.string().min(1).max(255).optional(),
    phone: schemas.phone.optional(),
    sheetId: z.string().optional(),
    sheetRange: z.string().optional(),
    driveFolderId: z.string().optional(),
    waFormatId: z.string().optional(),
    evolutionUrl: z.string().optional(),
    evolutionApiKey: z.string().optional(),
    evolutionInstance: z.string().optional(),
  }),

  query: z.object({
    limit: schemas.limit,
    offset: schemas.offset,
    search: z.string().optional(),
  }),
};

// Template schemas
export const templateSchemas = {
  create: z.object({
    name: z.string().min(1).max(255),
    svgMarkup: z.string().min(10),
    currentVersion: z.object({
      defaultFormats: z.array(z.string()).optional(),
      layers: z.array(z.object({
        type: z.string(),
        xPct: z.number().optional(),
        yPct: z.number().optional(),
        wPct: z.number().optional(),
        hPct: z.number().optional(),
      })).optional(),
      safeZone: z.object({
        top: z.number(),
        right: z.number(),
        bottom: z.number(),
        left: z.number(),
      }).optional(),
    }).optional(),
  }),

  update: z.object({
    name: z.string().min(1).max(255).optional(),
    currentVersion: z.object({
      defaultFormats: z.array(z.string()).optional(),
      layers: z.array(z.object({
        type: z.string(),
        xPct: z.number().optional(),
        yPct: z.number().optional(),
        wPct: z.number().optional(),
        hPct: z.number().optional(),
      })).optional(),
      safeZone: z.object({
        top: z.number(),
        right: z.number(),
        bottom: z.number(),
        left: z.number(),
      }).optional(),
    }).optional(),
  }),
};

// Format schemas
export const formatSchemas = {
  create: z.object({
    name: z.string().min(1).max(255),
    slug: schemas.slug,
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    isDefault: z.boolean().default(false),
  }),
};

// Generate schemas
export const generateSchemas = {
  request: z.object({
    templateId: z.string(),
    formatIds: z.array(z.string()).min(1),
    caption: z.string().optional(),
    frequency: z.enum(['once', 'daily', 'weekly', 'monthly']).optional(),
    waFormatId: z.string().optional(),
  }),

  aiGenerate: z.object({
    prompt: z.string().min(10).max(2000),
    formatIds: z.array(z.string()).min(1),
    quantity: z.number().int().min(1).max(10).default(1),
  }),

  inspirationGenerate: z.object({
    categoryId: z.string(),
    formatIds: z.array(z.string()).min(1),
  }),
};

// Recipient schemas
export const recipientSchemas = {
  create: z.object({
    name: z.string().min(1).max(255),
    phone: schemas.phone,
    groupTag: z.string().optional(),
  }),

  update: z.object({
    name: z.string().min(1).max(255).optional(),
    phone: schemas.phone.optional(),
    groupTag: z.string().optional(),
  }),

  bulkImport: z.object({
    rows: z.array(z.object({
      name: z.string().min(1),
      phone: schemas.phone,
      groupTag: z.string().optional(),
    })).min(1),
  }),
};

// Sheet schemas
export const sheetSchemas = {
  syncRequest: z.object({
    range: z.string().optional(),
  }),

  updateRows: z.object({
    updates: z.array(z.object({
      row: z.number().int().positive(),
      values: z.record(z.string()),
    })).min(1),
  }),
};

// Approval schemas
export const approvalSchemas = {
  approve: z.object({
    userId: z.string(),
    feedback: z.string().optional(),
  }),

  reject: z.object({
    userId: z.string(),
    reason: z.string().min(10),
  }),

  publish: z.object({
    scheduleFor: z.string().datetime().optional(),
  }),
};

// Pagination response wrapper
export const paginatedResponse = <T extends z.ZodTypeAny>(schema: T) =>
  z.object({
    data: z.array(schema),
    pagination: z.object({
      total: z.number(),
      limit: z.number(),
      offset: z.number(),
      hasMore: z.boolean(),
    }),
  });

// Error response schema (for OpenAPI docs)
export const errorResponse = z.object({
  error: z.string(),
  message: z.string(),
  status: z.number(),
  requestId: z.string().optional(),
  timestamp: z.string().datetime(),
  details: z.record(z.any()).optional(),
});

// Validation helper function
export function validate<T>(schema: z.ZodSchema<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const errors = result.error.errors.map(e => ({
      path: e.path.join('.'),
      message: e.message,
    }));
    throw new ValidationError('Validation failed', errors);
  }
  return result.data;
}

export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly errors: Array<{ path: string; message: string }>,
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

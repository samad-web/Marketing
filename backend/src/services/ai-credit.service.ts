import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import type { Client } from '@prisma/client';

const CREDIT_COST_PER_IMAGE = 10; // Fixed cost per image (can vary by model)
const USD_COST_PER_CREDIT = 0.01; // $0.01 per credit (adjust based on pricing model)

/**
 * AI Credit Service: Check, deduct, and record AI generation usage.
 * Supports future billing/quota systems.
 */

/**
 * Check if a client has sufficient credits for a generation.
 * Returns true if sufficient, false otherwise.
 */
export async function checkCredits(clientId: string, imageCount: number = 1): Promise<boolean> {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
  });

  if (!client) {
    logger.error('Client not found for credit check', { clientId });
    return false;
  }

  // For now, assume unlimited credits per client (future: store credits in DB)
  // This can be extended to support per-client credit limits
  logger.debug('Credit check', { clientId, imageCount, hasLimit: false });
  return true;
}

/**
 * Estimate the cost of generating a set of images.
 * Returns estimated credits and USD cost.
 */
export function estimateCost(imageCount: number = 1): { credits: number; costUSD: number } {
  const credits = imageCount * CREDIT_COST_PER_IMAGE;
  const costUSD = credits * USD_COST_PER_CREDIT;
  return { credits, costUSD };
}

/**
 * Record AI usage after successful generation.
 * Deducts credits from client account (if implemented).
 */
export async function recordUsage(
  clientId: string,
  posterSetId: string | undefined,
  prompt: string,
  model: string,
  imageCount: number = 1,
): Promise<string> {
  const { credits, costUSD } = estimateCost(imageCount);

  try {
    const usage = await prisma.aiUsage.create({
      data: {
        clientId,
        posterSetId: posterSetId || null,
        prompt,
        model,
        imageCount,
        creditsUsed: credits,
        estimatedCostUSD: costUSD,
        status: 'success',
      },
    });

    logger.info('AI usage recorded', {
      clientId,
      usageId: usage.id,
      imageCount,
      creditsUsed: credits,
      costUSD,
    });

    return usage.id;
  } catch (err) {
    logger.error('Failed to record AI usage', { clientId, error: String(err) });
    throw err;
  }
}

/**
 * Record a failed AI generation attempt.
 * Does NOT deduct credits on failure.
 */
export async function recordFailedUsage(
  clientId: string,
  posterSetId: string | undefined,
  prompt: string,
  model: string,
  error: string,
  imageCount: number = 1,
): Promise<string> {
  try {
    const usage = await prisma.aiUsage.create({
      data: {
        clientId,
        posterSetId: posterSetId || null,
        prompt,
        model,
        imageCount,
        creditsUsed: 0, // No deduction on failure
        estimatedCostUSD: 0,
        status: 'failed',
        error,
      },
    });

    logger.info('Failed AI usage recorded', {
      clientId,
      usageId: usage.id,
      error,
    });

    return usage.id;
  } catch (err) {
    logger.error('Failed to record failed AI usage', { clientId, error: String(err) });
    throw err;
  }
}

/**
 * Get usage summary for a client.
 * Useful for dashboards and billing reports.
 */
export async function getUsageSummary(clientId: string, days: number = 30) {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const usages = await prisma.aiUsage.findMany({
    where: {
      clientId,
      createdAt: { gte: since },
    },
    orderBy: { createdAt: 'desc' },
  });

  const summary = {
    totalUsages: usages.length,
    successfulGenerations: usages.filter((u) => u.status === 'success').length,
    failedGenerations: usages.filter((u) => u.status === 'failed').length,
    totalImagesGenerated: usages.reduce((sum: number, u) => sum + u.imageCount, 0),
    totalCreditsUsed: usages.reduce((sum: number, u) => sum + Number(u.creditsUsed), 0),
    totalCostUSD: usages.reduce((sum: number, u) => sum + Number(u.estimatedCostUSD), 0),
  };

  return { summary, usages };
}

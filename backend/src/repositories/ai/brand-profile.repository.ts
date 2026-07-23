import { prisma } from '../../lib/prisma.js';
import type { ClientBrandProfile, Prisma } from '@prisma/client';

export class BrandProfileRepository {
  async create(clientId: string, data: Prisma.ClientBrandProfileCreateInput & { clientId: string }): Promise<ClientBrandProfile> {
    return prisma.clientBrandProfile.create({
      data: data as any,
    });
  }

  async findByClientId(clientId: string): Promise<ClientBrandProfile | null> {
    return prisma.clientBrandProfile.findUnique({
      where: { clientId },
    });
  }

  async findById(id: string): Promise<ClientBrandProfile | null> {
    return prisma.clientBrandProfile.findUnique({
      where: { id },
    });
  }

  async update(clientId: string, data: Prisma.ClientBrandProfileUpdateInput): Promise<ClientBrandProfile> {
    return prisma.clientBrandProfile.update({
      where: { clientId },
      data: {
        ...data,
        updatedAt: new Date(),
      },
    });
  }

  async delete(clientId: string): Promise<ClientBrandProfile> {
    return prisma.clientBrandProfile.delete({
      where: { clientId },
    });
  }

  async incrementGenerationCount(clientId: string): Promise<ClientBrandProfile> {
    return prisma.clientBrandProfile.update({
      where: { clientId },
      data: {
        generationCount: {
          increment: 1,
        },
      },
    });
  }
}

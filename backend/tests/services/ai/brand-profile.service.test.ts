import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrandProfileService } from '../../../src/services/ai/brand-profile.service';
import { BrandProfileRepository } from '../../../src/repositories/ai/brand-profile.repository';

vi.mock('../../../src/repositories/ai/brand-profile.repository');

describe('BrandProfileService', () => {
  let service: BrandProfileService;
  let mockRepository: any;

  beforeEach(() => {
    mockRepository = {
      create: vi.fn(),
      findByClientId: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      incrementGenerationCount: vi.fn(),
    };
    // Must be a `function`, not an arrow — the service calls `new BrandProfileRepository()`
    // and arrows aren't constructible. Returning an object from a constructor wins over `this`.
    vi.mocked(BrandProfileRepository).mockImplementation(function () {
      return mockRepository;
    } as any);
    service = new BrandProfileService();
  });

  describe('createBrandProfile', () => {
    it('should create a new brand profile', async () => {
      const clientId = 'test-client-id';
      const data = {
        businessName: 'Test Business',
        industry: 'Technology',
      };

      mockRepository.findByClientId.mockResolvedValue(null);
      mockRepository.create.mockResolvedValue({ id: 'profile-id', clientId, ...data });

      const result = await service.createBrandProfile(clientId, data);

      // The service folds clientId into the create payload as well as passing it positionally.
      expect(mockRepository.create).toHaveBeenCalledWith(clientId, { clientId, ...data });
      expect(result.businessName).toBe('Test Business');
    });

    it('should update existing brand profile if it exists', async () => {
      const clientId = 'test-client-id';
      const data = {
        businessName: 'Updated Business',
        industry: 'Healthcare',
      };

      mockRepository.findByClientId.mockResolvedValue({ id: 'profile-id', clientId });
      mockRepository.update.mockResolvedValue({ id: 'profile-id', clientId, ...data });

      const result = await service.createBrandProfile(clientId, data);

      expect(mockRepository.update).toHaveBeenCalledWith(clientId, data);
      expect(result.businessName).toBe('Updated Business');
    });
  });

  describe('getBrandProfile', () => {
    it('should return a brand profile by clientId', async () => {
      const clientId = 'test-client-id';
      const profile = {
        id: 'profile-id',
        clientId,
        businessName: 'Test Business',
        industry: 'Technology',
      };

      mockRepository.findByClientId.mockResolvedValue(profile);

      const result = await service.getBrandProfile(clientId);

      expect(mockRepository.findByClientId).toHaveBeenCalledWith(clientId);
      expect(result).toEqual(profile);
    });

    it('should return null if profile does not exist', async () => {
      const clientId = 'test-client-id';

      mockRepository.findByClientId.mockResolvedValue(null);

      const result = await service.getBrandProfile(clientId);

      expect(result).toBeNull();
    });
  });

  describe('validateBrandProfile', () => {
    it('should validate valid brand profile data', async () => {
      const data = {
        businessName: 'Test Business',
        industry: 'Technology',
      };

      const result = await service.validateBrandProfile(data);

      expect(result).toBe(true);
    });

    it('should reject invalid brand profile data', async () => {
      const data = {
        businessName: '',
        industry: 'Technology',
      };

      const result = await service.validateBrandProfile(data);

      expect(result).toBe(false);
    });
  });
});

import { describe, it, expect, beforeEach, vi, type Mock } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { sync, testSheet } from './clients.controller.js';
import * as clientsService from '../services/sheet.service.js';
import { clientRepo, syncLogRepo, posterSetRepo } from '../repositories/index.js';

vi.mock('../repositories/index.js');
vi.mock('../services/sheet.service.js');

describe('Clients Controller - Sheet Error Handling', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: Mock<NextFunction>;

  beforeEach(() => {
    mockReq = {
      params: { id: 'client-123' },
    };

    mockRes = {
      json: vi.fn().mockReturnThis(),
      status: vi.fn().mockReturnThis(),
    };

    mockNext = vi.fn<NextFunction>();

    vi.clearAllMocks();
  });

  describe('testSheet Endpoint', () => {
    it('should return 401 when authentication fails', async () => {
      const error = new Error('Invalid Credentials');
      (error as any).status = 401;
      (error as any).code = 'UNAUTHENTICATED';

      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockRejectedValue(error);

      await testSheet(mockReq as Request, mockRes as Response);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Authentication failed',
        message: 'Your Google Sheet authentication expired. Please reconnect Google Sheets.',
        action: 'reconnect_google_sheets',
      });
    });

    it('should return 403 when permission is denied', async () => {
      const error = new Error('Permission Denied');
      (error as any).status = 403;
      (error as any).code = 'PERMISSION_DENIED';

      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockRejectedValue(error);

      await testSheet(mockReq as Request, mockRes as Response);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Permission denied',
        message: 'You don\'t have permission to access this Google Sheet.',
        action: 'check_sheet_permissions',
      });
    });

    it('should return 404 when sheet is not found', async () => {
      const error = new Error('Spreadsheet not found');
      (error as any).status = 404;

      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockRejectedValue(error);

      await testSheet(mockReq as Request, mockRes as Response);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Sheet not found',
        message: 'The Google Sheet ID is invalid or the sheet has been deleted.',
        action: 'verify_sheet_id',
      });
    });

    it('should return 200 with row count when sheet is valid', async () => {
      const mockRows = [
        { hash: 'row1', date: '2026-07-29', cells: { headline: 'Test' } },
        { hash: 'row2', date: '2026-07-30', cells: { headline: 'Test 2' } },
      ];

      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockResolvedValue(mockRows as any);

      await testSheet(mockReq as Request, mockRes as Response);

      expect(mockRes.json).toHaveBeenCalledWith({
        ok: true,
        rows: 2,
        message: 'Sheet loaded with 2 rows.',
      });
    });

    it('should return 200 with empty message when sheet has no rows', async () => {
      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockResolvedValue([]);

      await testSheet(mockReq as Request, mockRes as Response);

      expect(mockRes.json).toHaveBeenCalledWith({
        ok: true,
        rows: 0,
        message: 'Sheet is empty. Add data rows to the sheet.',
      });
    });

    it('should not call status() for successful responses', async () => {
      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockResolvedValue([]);

      await testSheet(mockReq as Request, mockRes as Response);

      expect(mockRes.status).not.toHaveBeenCalled();
    });
  });

  describe('sync Endpoint', () => {
    it('should return 401 when authentication fails', async () => {
      const error = new Error('Invalid Credentials');
      (error as any).status = 401;

      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockRejectedValue(error);

      vi.mocked(syncLogRepo.create).mockResolvedValue({} as any);

      await sync(mockReq as Request, mockRes as Response);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Authentication failed',
        message: 'Your Google Sheet authentication expired. Please reconnect Google Sheets.',
        action: 'reconnect_google_sheets',
      });

      // Verify error was logged
      expect(syncLogRepo.create).toHaveBeenCalledWith({
        client: { connect: { id: 'client-123' } },
        status: 'error',
        durationMs: expect.any(Number),
        error: 'Invalid Credentials',
      });
    });

    it('should return 403 when permission is denied', async () => {
      const error = new Error('Permission Denied');
      (error as any).status = 403;

      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockRejectedValue(error);

      vi.mocked(syncLogRepo.create).mockResolvedValue({} as any);

      await sync(mockReq as Request, mockRes as Response);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Permission denied',
        message: 'You don\'t have permission to access this Google Sheet.',
        action: 'check_sheet_permissions',
      });
    });

    it('should return 404 when sheet is not found', async () => {
      const error = new Error('Spreadsheet not found');
      (error as any).status = 404;

      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockRejectedValue(error);

      vi.mocked(syncLogRepo.create).mockResolvedValue({} as any);

      await sync(mockReq as Request, mockRes as Response);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Sheet not found',
        message: 'The Google Sheet ID is invalid or the sheet has been deleted.',
        action: 'verify_sheet_id',
      });
    });

    it('should sync successfully with fresh rows', async () => {
      const mockRows = [
        { hash: 'row1', date: '2026-07-29', cells: {} },
        { hash: 'row2', date: '2026-07-30', cells: {} },
      ];

      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockResolvedValue(mockRows as any);

      vi.mocked(posterSetRepo.existingHashes).mockResolvedValue(new Set());

      vi.mocked(clientsService.diffRows).mockReturnValue({
        fresh: mockRows as any,
        skipped: 0,
      });

      vi.mocked(syncLogRepo.create).mockResolvedValue({
        id: 'log-1',
        added: 2,
      } as any);

      await sync(mockReq as Request, mockRes as Response);

      expect(mockRes.json).toHaveBeenCalledWith({
        added: 2,
        skipped: 0,
        log: expect.any(Object),
      });

      // Verify success log was created
      expect(syncLogRepo.create).toHaveBeenCalledWith({
        client: { connect: { id: 'client-123' } },
        added: 2,
        updated: 0,
        skipped: 0,
        status: 'ok',
        durationMs: expect.any(Number),
      });
    });

    it('should handle empty sheet gracefully', async () => {
      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockResolvedValue([]);

      vi.mocked(syncLogRepo.create).mockResolvedValue({
        id: 'log-1',
        status: 'nochange',
      } as any);

      await sync(mockReq as Request, mockRes as Response);

      expect(mockRes.json).toHaveBeenCalledWith({
        added: 0,
        skipped: 0,
        log: expect.any(Object),
        message: 'Sheet is empty. Add data rows to the sheet.',
      });

      // Verify nochange log was created
      expect(syncLogRepo.create).toHaveBeenCalledWith({
        client: { connect: { id: 'client-123' } },
        added: 0,
        updated: 0,
        skipped: 0,
        status: 'nochange',
        durationMs: expect.any(Number),
      });
    });

    it('should not regenerate existing rows', async () => {
      const mockRows = [
        { hash: 'row1', date: '2026-07-29', cells: {} },
        { hash: 'row2', date: '2026-07-30', cells: {} },
      ];

      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockResolvedValue(mockRows as any);

      // Both rows already exist
      vi.mocked(posterSetRepo.existingHashes).mockResolvedValue(
        new Set(['row1', 'row2'])
      );

      vi.mocked(clientsService.diffRows).mockReturnValue({
        fresh: [],
        skipped: 2,
      });

      vi.mocked(syncLogRepo.create).mockResolvedValue({
        id: 'log-1',
        status: 'nochange',
      } as any);

      await sync(mockReq as Request, mockRes as Response);

      expect(mockRes.json).toHaveBeenCalledWith({
        added: 0,
        skipped: 2,
        log: expect.any(Object),
      });

      // Verify nochange log was created
      expect(syncLogRepo.create).toHaveBeenLastCalledWith({
        client: { connect: { id: 'client-123' } },
        added: 0,
        updated: 0,
        skipped: 2,
        status: 'nochange',
        durationMs: expect.any(Number),
      });
    });

    it('should record error to sync log on fetch failure', async () => {
      const error = new Error('Network timeout');

      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockRejectedValue(error);

      vi.mocked(syncLogRepo.create).mockResolvedValue({
        id: 'log-1',
        status: 'error',
      } as any);

      await sync(mockReq as Request, mockRes as Response);

      // First call: record the error
      expect(syncLogRepo.create).toHaveBeenCalledWith({
        client: { connect: { id: 'client-123' } },
        status: 'error',
        durationMs: expect.any(Number),
        error: 'Network timeout',
      });
    });
  });

  describe('Error Differentiation', () => {
    it('should distinguish empty sheet from fetch error', async () => {
      // Empty sheet = valid response with 0 rows
      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockResolvedValue([]);

      await testSheet(mockReq as Request, mockRes as Response);

      // Empty sheet should return 200
      expect(mockRes.status).not.toHaveBeenCalledWith(400);
      expect(mockRes.status).not.toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        ok: true,
        rows: 0,
        message: expect.any(String),
      });
    });

    it('should distinguish auth error from empty sheet', async () => {
      // Auth error = error response with 401
      const error = new Error('Invalid Credentials');
      (error as any).status = 401;

      vi.mocked(clientRepo.byId).mockResolvedValue({
        id: 'client-123',
        sheetId: 'sheet-123',
      } as any);

      vi.mocked(clientsService.fetchRows).mockRejectedValue(error);

      await testSheet(mockReq as Request, mockRes as Response);

      // Auth error should return 401
      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'reconnect_google_sheets' })
      );
    });
  });
});

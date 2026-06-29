export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (m: string, code?: string) => new AppError(400, m, code);
export const unauthorized = (m = 'Unauthorized') => new AppError(401, m, 'UNAUTHORIZED');
export const forbidden = (m = 'Forbidden') => new AppError(403, m, 'FORBIDDEN');
export const notFound = (m = 'Not found') => new AppError(404, m, 'NOT_FOUND');
export const conflict = (m: string) => new AppError(409, m, 'CONFLICT');
export const serviceUnavailable = (m: string, code?: string) => new AppError(503, m, code ?? 'SERVICE_UNAVAILABLE');

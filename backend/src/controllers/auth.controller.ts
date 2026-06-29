import type { Request, Response } from 'express';
import { z } from 'zod';
import { userRepo } from '../repositories/index.js';
import { verifyPassword, signToken } from '../lib/auth.js';
import { badRequest, unauthorized } from '../lib/errors.js';
import type { AuthUser, LoginResponse } from '@poster/shared';

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) throw badRequest('Invalid email or password');
  const user = await userRepo.byEmail(parsed.data.email.toLowerCase());
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    throw unauthorized('Invalid credentials');
  }
  await userRepo.touch(user.id);
  const authUser: AuthUser = { id: user.id, email: user.email, name: user.name, role: user.role };
  const body: LoginResponse = { token: signToken(authUser), user: authUser };
  res.json(body);
}

export async function me(req: Request, res: Response) {
  res.json({ user: req.user });
}

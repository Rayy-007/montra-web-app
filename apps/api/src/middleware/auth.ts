import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@prisma/client';
import prisma from '../prisma';
import { SESSION_COOKIE_NAME, verifySessionToken } from '../lib/session';
import { isDbUnreachableError, sendApiError } from '../lib/errors';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: UserRole;
    tokenVersion: number;
  };
}

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  return null;
}

export const authenticateJwt = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = extractToken(req);
  if (!token) {
    return sendApiError(res, 401, 'Please sign in to continue.', 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = verifySessionToken(token);
  } catch {
    return sendApiError(res, 401, 'Your session has expired. Please sign in again.', 'UNAUTHORIZED');
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, email: true, role: true, tokenVersion: true },
    });

    if (!user) {
      return sendApiError(res, 401, 'Your session is no longer valid. Please sign in again.', 'UNAUTHORIZED');
    }

    const tokenTv = typeof decoded.tv === 'number' ? decoded.tv : 0;
    if (user.tokenVersion !== tokenTv) {
      return sendApiError(
        res,
        401,
        'Your password was updated. Please sign in again.',
        'UNAUTHORIZED'
      );
    }

    req.user = user;
    next();
  } catch (err) {
    if (isDbUnreachableError(err)) {
      return sendApiError(
        res,
        503,
        "We couldn't connect to our server right now. Please wait a moment and try again.",
        'DB_UNREACHABLE'
      );
    }
    return sendApiError(res, 500, 'Authentication check failed. Please try again.', 'INTERNAL_ERROR');
  }
};

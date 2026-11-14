import { Request, Response, NextFunction } from 'express';
import { ObjectId } from 'mongodb';
import { COOKIE_NAME, ROLES, UserRole } from '../config/constants.js';
import { verifySessionToken, SessionPayload } from '../lib/session.js';
import { connectToDatabase } from '../lib/mongodb.js';

export interface AuthenticatedUser extends SessionPayload {
  _id: ObjectId;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    let token = req.cookies?.[COOKIE_NAME];

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
      return;
    }

    let payload: SessionPayload;
    try {
      payload = verifySessionToken(token);
    } catch {
      res.status(401).json({
        success: false,
        error: { code: 'INVALID_TOKEN', message: 'Invalid or expired session' },
      });
      return;
    }

    const { db } = await connectToDatabase();
    const user = await db.collection('users').findOne({ _id: new ObjectId(payload.userId) });

    if (!user || !user.isActive) {
      res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_DEACTIVATED', message: 'User account is inactive or not found' },
      });
      return;
    }

    // If department user, verify parent department is active
    if (user.role === ROLES.DEPARTMENT_USER && user.departmentId) {
      const dept = await db.collection('departments').findOne({ _id: user.departmentId });
      if (!dept || !dept.isActive) {
        res.status(403).json({
          success: false,
          error: { code: 'DEPARTMENT_DEACTIVATED', message: 'Department is inactive' },
        });
        return;
      }
    }

    req.user = {
      ...payload,
      _id: user._id,
      departmentId: user.departmentId ? user.departmentId.toString() : null,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Insufficient administrative privileges' },
      });
      return;
    }
    next();
  };
}


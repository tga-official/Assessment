import jwt from 'jsonwebtoken';
import { NextApiRequest, NextApiResponse } from 'next';

const JWT_SECRET = process.env.JWT_SECRET!;

export interface JWTPayload {
    id: string;
    username: string;
    role: 'admin' | 'student';
}

export function signToken(payload: JWTPayload): string {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
}

export function verifyToken(token: string): JWTPayload | null {
    try {
        return jwt.verify(token, JWT_SECRET) as JWTPayload;
    } catch {
        return null;
    }
}

export function getTokenFromRequest(req: NextApiRequest): string | null {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
        return authHeader.substring(7);
    }
    return null;
}

export function withAuth(
    handler: (req: NextApiRequest, res: NextApiResponse, user: JWTPayload) => Promise<void>,
    requiredRole?: 'admin' | 'student'
) {
    return async (req: NextApiRequest, res: NextApiResponse) => {
        const token = getTokenFromRequest(req);
        if (!token) return res.status(401).json({ message: 'Unauthorized' });

        const user = verifyToken(token);
        if (!user) return res.status(401).json({ message: 'Invalid or expired token' });

        if (requiredRole && user.role !== requiredRole) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        return handler(req, res, user);
    };
}

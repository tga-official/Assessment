import type { NextApiRequest, NextApiResponse } from 'next';
import dbConnect from '@/lib/dbConnect';
import Result from '@/models/Result';
import { withAuth, JWTPayload } from '@/lib/jwt';

async function handler(req: NextApiRequest, res: NextApiResponse, user: JWTPayload) {
    await dbConnect();

    if (req.method === 'GET') {
        if (user.role === 'admin') {
            const results = await Result.find({}).sort({ submittedAt: -1 });
            return res.status(200).json({ results });
        }

        // Student fetches their own result
        const result = await Result.findOne({ studentId: user.id });
        if (!result) return res.status(404).json({ message: 'No result found' });
        return res.status(200).json({ result });
    }

    // Admin resets all results
    if (req.method === 'DELETE' && user.role === 'admin') {
        await Result.deleteMany({});
        return res.status(200).json({ message: 'All results reset successfully' });
    }

    return res.status(405).json({ message: 'Method not allowed' });
}

export default withAuth(handler);

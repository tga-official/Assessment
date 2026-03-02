import type { NextApiRequest, NextApiResponse } from 'next';
import dbConnect from '@/lib/dbConnect';
import Question from '@/models/Question';
import { withAuth, JWTPayload } from '@/lib/jwt';

async function handler(req: NextApiRequest, res: NextApiResponse, user: JWTPayload) {
    await dbConnect();

    if (req.method === 'GET') {
        const questions = await Question.find({}).sort({ createdAt: -1 });

        // For students, strip the correctAnswer field
        if (user.role === 'student') {
            const safe = questions.map((q) => ({
                _id: q._id,
                question: q.question,
                options: q.options,
            }));
            return res.status(200).json({ questions: safe });
        }

        return res.status(200).json({ questions });
    }

    if (req.method === 'DELETE' && user.role === 'admin') {
        const { id } = req.query;
        if (!id) return res.status(400).json({ message: 'Question ID required' });
        await Question.findByIdAndDelete(id);
        return res.status(200).json({ message: 'Question deleted' });
    }

    return res.status(405).json({ message: 'Method not allowed' });
}

export default withAuth(handler);

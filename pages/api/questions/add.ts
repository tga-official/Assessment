import type { NextApiRequest, NextApiResponse } from 'next';
import dbConnect from '@/lib/dbConnect';
import Question from '@/models/Question';
import { withAuth } from '@/lib/jwt';

async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') return res.status(405).json({ message: 'Method not allowed' });

    await dbConnect();

    const { questions } = req.body;

    if (!Array.isArray(questions) || questions.length === 0) {
        return res.status(400).json({ message: 'Provide an array of questions' });
    }

    // Validate each question before inserting
    const errors: string[] = [];
    for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (!q.question || String(q.question).trim() === '') {
            errors.push(`Q${i + 1}: "question" field is missing or empty`);
        }
        if (!Array.isArray(q.options) || q.options.length !== 4) {
            errors.push(`Q${i + 1}: "options" must be an array of exactly 4 items`);
        } else if (q.options.some((o: string) => !o || String(o).trim() === '')) {
            errors.push(`Q${i + 1}: All 4 options must be non-empty strings`);
        }
        if (typeof q.correctAnswer !== 'number' || q.correctAnswer < 0 || q.correctAnswer > 3) {
            errors.push(`Q${i + 1}: "correctAnswer" must be a number 0–3`);
        }
    }

    if (errors.length > 0) {
        return res.status(400).json({
            message: `Validation failed for ${errors.length} question(s)`,
            errors,
        });
    }

    try {
        // Use create() instead of insertMany() so validators always run
        const sanitized = questions.map((q) => ({
            question: String(q.question).trim(),
            options: q.options.map((o: string) => String(o).trim()),
            correctAnswer: Number(q.correctAnswer),
        }));

        const created = await Question.create(sanitized);
        const count = Array.isArray(created) ? created.length : 1;
        return res.status(201).json({ message: `${count} question(s) added successfully` });
    } catch (err: any) {
        // surface Mongoose validation errors clearly
        if (err.name === 'ValidationError') {
            const msgs = Object.values(err.errors).map((e: any) => e.message);
            return res.status(400).json({ message: 'Validation error', errors: msgs });
        }
        console.error('Add questions error:', err);
        return res.status(500).json({ message: 'Server error while saving questions' });
    }
}

export default withAuth(handler, 'admin');

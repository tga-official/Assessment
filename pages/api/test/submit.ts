import type { NextApiRequest, NextApiResponse } from 'next';
import dbConnect from '@/lib/dbConnect';
import Question from '@/models/Question';
import Result from '@/models/Result';
import { withAuth, JWTPayload } from '@/lib/jwt';

async function handler(req: NextApiRequest, res: NextApiResponse, user: JWTPayload) {
    if (req.method !== 'POST') return res.status(405).json({ message: 'Method not allowed' });
    if (user.role !== 'student') return res.status(403).json({ message: 'Only students can submit tests' });

    await dbConnect();

    // One-time attempt check
    const existing = await Result.findOne({ studentId: user.id });
    if (existing) return res.status(409).json({ message: 'You have already submitted this test' });

    const { answers, timeTaken } = req.body as {
        answers: { questionId: string; selectedOption: number }[];
        timeTaken: number;
    };

    if (!Array.isArray(answers)) return res.status(400).json({ message: 'Invalid submission' });

    // Fetch all questions
    const questions = await Question.find({});
    const questionMap = new Map(questions.map((q) => [q._id.toString(), q]));

    let correct = 0;
    let wrong = 0;

    const processedAnswers = answers.map((a) => {
        const q = questionMap.get(a.questionId);
        if (!q) return { questionId: a.questionId, selectedOption: a.selectedOption, isCorrect: false };

        const isCorrect = a.selectedOption === q.correctAnswer;
        if (a.selectedOption === -1) {
            // Unanswered — neither correct nor wrong
        } else if (isCorrect) {
            correct++;
        } else {
            wrong++;
        }
        return { questionId: a.questionId, selectedOption: a.selectedOption, isCorrect };
    });

    const total = questions.length;
    const score = total > 0 ? Math.round((correct / total) * 100) : 0;

    const result = new Result({
        studentId: user.id,
        studentName: user.username,
        answers: processedAnswers,
        totalQuestions: total,
        correctAnswers: correct,
        wrongAnswers: wrong,
        score,
        timeTaken: timeTaken || 0,
        submittedAt: new Date(),
    });

    await result.save();

    return res.status(200).json({
        message: 'Test submitted successfully',
        score,
        totalQuestions: total,
        correctAnswers: correct,
        wrongAnswers: wrong,
        timeTaken,
    });
}

export default withAuth(handler, 'student');

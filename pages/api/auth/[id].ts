import type { NextApiRequest, NextApiResponse } from 'next';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import Result from '@/models/Result';
import { withAuth } from '@/lib/jwt';

async function handler(req: NextApiRequest, res: NextApiResponse) {
    await dbConnect();
    const { id } = req.query;

    if (req.method === 'PUT') {
        const { username, password } = req.body;
        const update: Record<string, string> = {};
        if (username) update.username = username.toLowerCase().trim();

        const user = await User.findById(id);
        if (!user || user.role !== 'student') return res.status(404).json({ message: 'Student not found' });

        if (username) user.username = username.toLowerCase().trim();
        if (password) user.password = password; // will be hashed by pre-save hook
        await user.save();
        return res.status(200).json({ message: 'Student updated' });
    }

    if (req.method === 'DELETE') {
        const user = await User.findById(id);
        if (!user || user.role !== 'student') return res.status(404).json({ message: 'Student not found' });
        await User.findByIdAndDelete(id);
        // Also delete their result
        await Result.findOneAndDelete({ studentId: id });
        return res.status(200).json({ message: 'Student deleted' });
    }

    return res.status(405).json({ message: 'Method not allowed' });
}

export default withAuth(handler, 'admin');

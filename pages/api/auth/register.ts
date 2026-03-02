import type { NextApiRequest, NextApiResponse } from 'next';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import { withAuth } from '@/lib/jwt';

async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method === 'POST') {
        await dbConnect();
        const { username, password } = req.body;
        if (!username || !password)
            return res.status(400).json({ message: 'Username and password are required' });

        const existing = await User.findOne({ username: username.toLowerCase().trim() });
        if (existing) return res.status(409).json({ message: 'Username already exists' });

        const user = new User({ username: username.toLowerCase().trim(), password, role: 'student' });
        await user.save();
        return res.status(201).json({ message: 'Student created successfully', username: user.username });
    }

    if (req.method === 'GET') {
        await dbConnect();
        const students = await User.find({ role: 'student' }).select('-password').sort({ createdAt: -1 });
        return res.status(200).json({ students });
    }

    return res.status(405).json({ message: 'Method not allowed' });
}

export default withAuth(handler, 'admin');

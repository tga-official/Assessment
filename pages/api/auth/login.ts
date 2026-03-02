import type { NextApiRequest, NextApiResponse } from 'next';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import { signToken } from '@/lib/jwt';
import bcrypt from 'bcryptjs';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') return res.status(405).json({ message: 'Method not allowed' });

    try {
        await dbConnect();
    } catch (err: any) {
        console.error('MongoDB connection error:', err.message);
        return res.status(503).json({
            message: 'Cannot connect to database. Please check MongoDB Atlas IP access (allow 0.0.0.0/0).',
            detail: err.message,
        });
    }

    const { username, password } = req.body;
    if (!username || !password)
        return res.status(400).json({ message: 'Username and password are required' });

    try {
        // Check if admin credentials match env vars
        const adminUser = process.env.ADMIN_USERNAME;
        const adminPass = process.env.ADMIN_PASSWORD;

        if (username === adminUser && password === adminPass) {
            // Ensure admin exists in DB
            let admin = await User.findOne({ username, role: 'admin' });
            if (!admin) {
                admin = new User({ username, password, role: 'admin' });
                await admin.save();
            }
            const token = signToken({ id: admin._id.toString(), username: admin.username, role: 'admin' });
            return res.status(200).json({ token, role: 'admin', username: admin.username });
        }

        // Student login
        const user = await User.findOne({ username: username.toLowerCase().trim(), role: 'student' });
        if (!user) return res.status(401).json({ message: 'Invalid credentials' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

        const token = signToken({ id: user._id.toString(), username: user.username, role: 'student' });
        return res.status(200).json({ token, role: 'student', username: user.username });
    } catch (err: any) {
        console.error('Login error:', err.message);
        return res.status(500).json({ message: 'Server error during login', detail: err.message });
    }
}

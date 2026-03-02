import Head from 'next/head';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '@/components/AuthProvider';
import Navbar from '@/components/Navbar';

interface Result {
    score: number;
    totalQuestions: number;
    correctAnswers: number;
    wrongAnswers: number;
    timeTaken: number;
    submittedAt: string;
}

export default function ResultPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [result, setResult] = useState<Result | null>(null);
    const [fetching, setFetching] = useState(true);

    useEffect(() => {
        if (!loading && !user) router.replace('/login');
    }, [user, loading, router]);

    useEffect(() => {
        if (!user) return;
        (async () => {
            const res = await fetch('/api/results/get', {
                headers: { Authorization: `Bearer ${user.token}` },
            });
            if (res.ok) {
                const d = await res.json();
                setResult(user.role === 'admin' ? null : d.result);
            }
            setFetching(false);
        })();
    }, [user]);

    if (loading || fetching) {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
                <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!result) {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
                <Navbar />
                <div className="max-w-lg mx-auto px-4 py-16 text-center">
                    <div className="card">
                        <div className="text-4xl mb-4">📋</div>
                        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No Result Found</h2>
                        <p className="text-gray-500 mb-6">You haven't taken the test yet.</p>
                        <button onClick={() => router.push('/student')} className="btn-primary">
                            Go to Test
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const passed = result.score >= 50;
    const unanswered = result.totalQuestions - result.correctAnswers - result.wrongAnswers;
    const timeMins = Math.floor(result.timeTaken / 60);
    const timeSecs = result.timeTaken % 60;

    const circumference = 2 * Math.PI * 54; // r=54
    const strokeDash = (result.score / 100) * circumference;

    return (
        <>
            <Head><title>Your Results — TGA Assessment Portal</title></Head>
            <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
                <Navbar />
                <div className="max-w-2xl mx-auto px-4 py-10">
                    <div className="animate-slide-up space-y-6">
                        {/* Result card */}
                        <div className={`card text-center border-2 ${passed ? 'border-green-300 dark:border-green-700' : 'border-red-300 dark:border-red-700'}`}>
                            <div className="text-4xl mb-2">{passed ? '🎉' : '😔'}</div>
                            <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
                                {passed ? 'Congratulations!' : 'Better Luck Next Time'}
                            </h1>
                            <p className={`text-sm font-semibold mb-6 ${passed ? 'text-green-500' : 'text-red-500'}`}>
                                {passed ? 'You passed the assessment!' : 'You did not pass this time.'}
                            </p>

                            {/* Circular progress */}
                            <div className="flex justify-center mb-6">
                                <div className="relative inline-flex items-center justify-center">
                                    <svg width="130" height="130" className="transform -rotate-90">
                                        <circle cx="65" cy="65" r="54" fill="none" stroke="currentColor"
                                            className="text-gray-200 dark:text-gray-700" strokeWidth="10" />
                                        <circle cx="65" cy="65" r="54" fill="none"
                                            stroke={passed ? '#22c55e' : '#ef4444'} strokeWidth="10"
                                            strokeDasharray={circumference}
                                            strokeDashoffset={circumference - strokeDash}
                                            strokeLinecap="round"
                                            style={{ transition: 'stroke-dashoffset 1s ease' }}
                                        />
                                    </svg>
                                    <div className="absolute text-center">
                                        <p className={`text-3xl font-extrabold ${passed ? 'text-green-500' : 'text-red-500'}`}>
                                            {result.score}%
                                        </p>
                                        <p className="text-xs text-gray-400">Score</p>
                                    </div>
                                </div>
                            </div>

                            {/* Stats grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {[
                                    { label: 'Total', value: result.totalQuestions, color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-900/20' },
                                    { label: 'Correct', value: result.correctAnswers, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-900/20' },
                                    { label: 'Wrong', value: result.wrongAnswers, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/20' },
                                    { label: 'Skipped', value: unanswered, color: 'text-orange-500', bg: 'bg-orange-50 dark:bg-orange-900/20' },
                                ].map((s) => (
                                    <div key={s.label} className={`${s.bg} rounded-xl p-3`}>
                                        <p className={`text-2xl font-extrabold ${s.color}`}>{s.value}</p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{s.label}</p>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700 text-sm text-gray-500 dark:text-gray-400">
                                <p>⏱ Time taken: <span className="font-semibold text-gray-700 dark:text-gray-300">{timeMins}m {timeSecs}s</span></p>
                                <p className="mt-1">📅 Submitted: <span className="font-semibold text-gray-700 dark:text-gray-300">{new Date(result.submittedAt).toLocaleString()}</span></p>
                            </div>
                        </div>

                        <button onClick={() => router.push('/')} className="btn-secondary w-full">
                            ← Back to Home
                        </button>
                    </div>
                </div>
            </div>
        </>
    );
}

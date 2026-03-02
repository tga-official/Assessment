import Head from 'next/head';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '@/components/AuthProvider';
import Navbar from '@/components/Navbar';

const TEST_DURATION = 30 * 60; // 30 minutes in seconds

interface Question { _id: string; question: string; options: string[]; }

function shuffle<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

export default function StudentPage() {
    const { user, loading } = useAuth();
    const router = useRouter();

    const [phase, setPhase] = useState<'loading' | 'already-attempted' | 'instructions' | 'test' | 'submitting' | 'done'>('loading');
    const [questions, setQuestions] = useState<Question[]>([]);
    const [answers, setAnswers] = useState<Record<string, number>>({});
    const [current, setCurrent] = useState(0);
    const [timeLeft, setTimeLeft] = useState(TEST_DURATION);
    const [tabWarnings, setTabWarnings] = useState(0);
    const [result, setResult] = useState<{ score: number; correct: number; wrong: number; total: number } | null>(null);
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const submittingRef = useRef(false);

    // ── Auth guard ──────────────────────────────────────────────────────────────
    useEffect(() => {
        if (!loading && (!user || user.role !== 'student')) router.replace('/login');
    }, [user, loading, router]);

    // ── Check existing result & load questions ──────────────────────────────────
    useEffect(() => {
        if (!user || user.role !== 'student') return;

        (async () => {
            // Check if already attempted
            const resCheck = await fetch('/api/results/get', {
                headers: { Authorization: `Bearer ${user.token}` },
            });
            if (resCheck.ok) {
                const d = await resCheck.json();
                if (d.result) {
                    setResult({ score: d.result.score, correct: d.result.correctAnswers, wrong: d.result.wrongAnswers, total: d.result.totalQuestions });
                    setPhase('already-attempted');
                    return;
                }
            }

            // Load questions
            const qRes = await fetch('/api/questions/get', {
                headers: { Authorization: `Bearer ${user.token}` },
            });
            if (qRes.ok) {
                const d = await qRes.json();
                setQuestions(shuffle(d.questions));
                setPhase('instructions');
            }
        })();
    }, [user]);

    // ── Tab-visibility detection ────────────────────────────────────────────────
    useEffect(() => {
        if (phase !== 'test') return;
        const handler = () => {
            if (document.hidden) {
                setTabWarnings((w) => w + 1);
            }
        };
        document.addEventListener('visibilitychange', handler);
        return () => document.removeEventListener('visibilitychange', handler);
    }, [phase]);

    // ── Timer ──────────────────────────────────────────────────────────────────
    const submitTest = useCallback(async () => {
        if (submittingRef.current || !user) return;
        submittingRef.current = true;
        setPhase('submitting');
        if (timerRef.current) clearInterval(timerRef.current);

        const payload = questions.map((q) => ({
            questionId: q._id,
            selectedOption: answers[q._id] ?? -1,
        }));

        const timeTaken = TEST_DURATION - timeLeft;

        const res = await fetch('/api/test/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
            body: JSON.stringify({ answers: payload, timeTaken }),
        });

        const d = await res.json();
        if (res.ok) {
            setResult({ score: d.score, correct: d.correctAnswers, wrong: d.wrongAnswers, total: d.totalQuestions });
            setPhase('done');
            router.push('/result');
        } else {
            submittingRef.current = false;
            setPhase('test');
            alert(d.message);
        }
    }, [user, questions, answers, timeLeft, router]);

    useEffect(() => {
        if (phase !== 'test') return;
        timerRef.current = setInterval(() => {
            setTimeLeft((t) => {
                if (t <= 1) { clearInterval(timerRef.current!); submitTest(); return 0; }
                return t - 1;
            });
        }, 1000);
        return () => clearInterval(timerRef.current!);
    }, [phase, submitTest]);

    const startTest = () => setPhase('test');

    const selectAnswer = (qId: string, optIdx: number) => {
        setAnswers((prev) => ({ ...prev, [qId]: optIdx }));
    };

    const answered = Object.keys(answers).length;
    const mins = String(Math.floor(timeLeft / 60)).padStart(2, '0');
    const secs = String(timeLeft % 60).padStart(2, '0');
    const isLow = timeLeft <= 300; // ≤ 5 min

    if (loading || !user) return null;

    // ── Already attempted ───────────────────────────────────────────────────────
    if (phase === 'already-attempted' && result) {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
                <Navbar />
                <div className="max-w-lg mx-auto px-4 py-16 text-center">
                    <div className="card animate-slide-up">
                        <div className="text-5xl mb-4">🔒</div>
                        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Already Submitted</h2>
                        <p className="text-gray-500 mb-6">You have already completed this assessment.</p>
                        <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 mb-6">
                            <p className="text-3xl font-extrabold text-blue-600 dark:text-blue-400">{result.score}%</p>
                            <p className="text-sm text-gray-500 mt-1">{result.correct} correct / {result.wrong} wrong out of {result.total}</p>
                        </div>
                        <button onClick={() => router.push('/result')} className="btn-primary w-full">View Detailed Results</button>
                    </div>
                </div>
            </div>
        );
    }

    // ── Instructions ────────────────────────────────────────────────────────────
    if (phase === 'instructions') {
        return (
            <>
                <Head><title>Assessment — TGA Portal</title></Head>
                <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
                    <Navbar />
                    <div className="max-w-2xl mx-auto px-4 py-10">
                        <div className="card animate-slide-up">
                            <div className="text-center mb-6">
                                <div className="text-5xl mb-3">📝</div>
                                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">TGA Assessment</h1>
                                <p className="text-gray-500 dark:text-gray-400 mt-1">Read the instructions carefully before starting</p>
                            </div>
                            <div className="space-y-3 mb-8">
                                {[
                                    `📌 ${questions.length} multiple-choice questions`,
                                    '⏱ 30-minute time limit — auto-submits when time ends',
                                    '🎲 Questions are randomized for each attempt',
                                    '🔒 One attempt only — you cannot retake the test',
                                    '⚠️ Switching tabs will be detected and logged',
                                    '✅ Unanswered questions count as wrong — attempt all!',
                                ].map((rule) => (
                                    <div key={rule} className="flex items-start gap-2 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl text-sm text-gray-700 dark:text-gray-300">
                                        {rule}
                                    </div>
                                ))}
                            </div>
                            <button onClick={startTest} className="btn-primary w-full text-base py-3">
                                🚀 Start Assessment
                            </button>
                        </div>
                    </div>
                </div>
            </>
        );
    }

    // ── Loading ─────────────────────────────────────────────────────────────────
    if (phase === 'loading') {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-gray-500">Loading assessment…</p>
                </div>
            </div>
        );
    }

    // ── Test ────────────────────────────────────────────────────────────────────
    if (phase === 'test' && questions.length > 0) {
        const q = questions[current];
        const progress = ((current + 1) / questions.length) * 100;

        return (
            <>
                <Head><title>Test in Progress — TGA Portal</title></Head>
                <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
                    {/* Tab warning banner */}
                    {tabWarnings > 0 && (
                        <div className="bg-orange-500 text-white text-center py-2 px-4 text-sm font-medium animate-fade-in">
                            ⚠️ Tab switch detected! ({tabWarnings} warning{tabWarnings > 1 ? 's' : ''}) — This is being recorded.
                        </div>
                    )}

                    {/* Fixed top bar */}
                    <div className="sticky top-0 z-40 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 shadow-sm">
                        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                                    Q {current + 1} of {questions.length}
                                </span>
                                <span className="badge-blue">{answered} answered</span>
                            </div>
                            <div className={`flex items-center gap-2 font-mono font-bold text-lg px-4 py-1.5 rounded-xl border-2 ${isLow ? 'border-red-500 text-red-500 animate-pulse-slow' : 'border-blue-500 text-blue-600 dark:text-blue-400'
                                }`}>
                                ⏱ {mins}:{secs}
                            </div>
                        </div>
                        {/* Progress bar */}
                        <div className="h-1 bg-gray-100 dark:bg-gray-700">
                            <div
                                className="h-1 bg-blue-600 transition-all duration-300"
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                    </div>

                    <div className="max-w-3xl mx-auto px-4 py-6">
                        {/* Question card */}
                        <div className="card mb-4 animate-fade-in">
                            <p className="text-xs text-blue-500 font-semibold mb-2 uppercase tracking-wide">Question {current + 1}</p>
                            <p className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white leading-relaxed">
                                {q.question}
                            </p>
                        </div>

                        {/* Options */}
                        <div className="space-y-3 mb-6">
                            {q.options.map((opt, i) => {
                                const isSelected = answers[q._id] === i;
                                return (
                                    <button
                                        key={i}
                                        onClick={() => selectAnswer(q._id, i)}
                                        className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-150 flex items-center gap-3 ${isSelected
                                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-md'
                                                : 'border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 hover:border-blue-300 hover:bg-blue-50/30 dark:hover:border-blue-700'
                                            }`}
                                    >
                                        <span className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-colors ${isSelected ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300'
                                            }`}>
                                            {['A', 'B', 'C', 'D'][i]}
                                        </span>
                                        <span className={`text-sm sm:text-base ${isSelected ? 'text-blue-700 dark:text-blue-300 font-semibold' : 'text-gray-800 dark:text-gray-200'}`}>
                                            {opt}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Navigation */}
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setCurrent((c) => Math.max(0, c - 1))}
                                disabled={current === 0}
                                className="btn-secondary flex-1 flex items-center justify-center gap-2 disabled:opacity-40"
                            >
                                ← Previous
                            </button>

                            {current < questions.length - 1 ? (
                                <button
                                    onClick={() => setCurrent((c) => c + 1)}
                                    className="btn-primary flex-1 flex items-center justify-center gap-2"
                                >
                                    Next →
                                </button>
                            ) : (
                                <button
                                    onClick={() => {
                                        if (confirm(`Submit test now? You have answered ${answered} of ${questions.length} questions.`))
                                            submitTest();
                                    }}
                                    className="btn-success flex-1"
                                >
                                    ✅ Submit Test
                                </button>
                            )}
                        </div>

                        {/* Question navigator */}
                        <div className="mt-6 card">
                            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-3 uppercase tracking-wide">Question Navigator</p>
                            <div className="flex flex-wrap gap-2">
                                {questions.map((q2, i) => (
                                    <button
                                        key={q2._id}
                                        onClick={() => setCurrent(i)}
                                        className={`h-9 w-9 rounded-lg text-sm font-semibold transition-all ${i === current
                                                ? 'bg-blue-600 text-white shadow-md scale-110'
                                                : answers[q2._id] !== undefined
                                                    ? 'bg-green-500 text-white'
                                                    : 'bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-500'
                                            }`}
                                    >
                                        {i + 1}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </>
        );
    }

    // ── Submitting ──────────────────────────────────────────────────────────────
    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
            <div className="text-center animate-slide-up">
                <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-xl font-bold text-gray-900 dark:text-white mb-2">Submitting your test…</p>
                <p className="text-gray-500">Please wait, do not close this tab.</p>
            </div>
        </div>
    );
}

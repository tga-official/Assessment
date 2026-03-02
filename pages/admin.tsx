import Head from 'next/head';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '@/components/AuthProvider';
import Navbar from '@/components/Navbar';

// ─── Types ──────────────────────────────────────────────────────────────────
interface Student { _id: string; username: string; createdAt: string; }
interface Question { _id: string; question: string; options: string[]; correctAnswer: number; createdAt: string; }
interface Result {
    _id: string;
    studentName: string;
    score: number;
    totalQuestions: number;
    correctAnswers: number;
    wrongAnswers: number;
    timeTaken: number;
    submittedAt: string;
}

// ─── Tab type ────────────────────────────────────────────────────────────────
type Tab = 'overview' | 'students' | 'questions' | 'results';

// ─── Helper ──────────────────────────────────────────────────────────────────
function authHeaders(token: string) {
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

function formatTime(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
}

function downloadCSV(results: Result[]) {
    const header = ['Student Name', 'Score (%)', 'Correct', 'Wrong', 'Total', 'Time Taken', 'Submitted At'];
    const rows = results.map((r) => [
        r.studentName,
        r.score,
        r.correctAnswers,
        r.wrongAnswers,
        r.totalQuestions,
        formatTime(r.timeTaken),
        new Date(r.submittedAt).toLocaleString(),
    ]);
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tga-results-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AdminPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<Tab>('overview');

    // Students
    const [students, setStudents] = useState<Student[]>([]);
    const [newUsername, setNewUsername] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [editStudent, setEditStudent] = useState<Student | null>(null);
    const [editUsername, setEditUsername] = useState('');
    const [editPassword, setEditPassword] = useState('');

    // Questions
    const [questions, setQuestions] = useState<Question[]>([]);
    const [qForm, setQForm] = useState({ question: '', options: ['', '', '', ''], correctAnswer: 0 });
    const [bulkJson, setBulkJson] = useState('');
    const [bulkMode, setBulkMode] = useState<'single' | 'json' | 'csv'>('single');
    const [uploadErrors, setUploadErrors] = useState<string[]>([]);

    // Results
    const [results, setResults] = useState<Result[]>([]);

    // UI state
    const [msg, setMsg] = useState('');
    const [err, setErr] = useState('');
    const [actionLoading, setActionLoading] = useState(false);

    // ── Auth guard ──────────────────────────────────────────────────────────────
    useEffect(() => {
        if (!loading && (!user || user.role !== 'admin')) router.replace('/login');
    }, [user, loading, router]);

    // ── Fetch data ──────────────────────────────────────────────────────────────
    const fetchStudents = useCallback(async () => {
        if (!user) return;
        const res = await fetch('/api/auth/register', { headers: authHeaders(user.token) });
        if (res.ok) { const d = await res.json(); setStudents(d.students); }
    }, [user]);

    const fetchQuestions = useCallback(async () => {
        if (!user) return;
        const res = await fetch('/api/questions/get', { headers: authHeaders(user.token) });
        if (res.ok) { const d = await res.json(); setQuestions(d.questions); }
    }, [user]);

    const fetchResults = useCallback(async () => {
        if (!user) return;
        const res = await fetch('/api/results/get', { headers: authHeaders(user.token) });
        if (res.ok) { const d = await res.json(); setResults(d.results); }
    }, [user]);

    useEffect(() => {
        if (user?.role === 'admin') { fetchStudents(); fetchQuestions(); fetchResults(); }
    }, [user, fetchStudents, fetchQuestions, fetchResults]);

    if (loading || !user || user.role !== 'admin') return null;

    // ── Student actions ─────────────────────────────────────────────────────────
    const createStudent = async (e: React.FormEvent) => {
        e.preventDefault(); setMsg(''); setErr(''); setActionLoading(true);
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: authHeaders(user.token),
            body: JSON.stringify({ username: newUsername, password: newPassword }),
        });
        const d = await res.json();
        if (res.ok) { setMsg('Student created!'); setNewUsername(''); setNewPassword(''); fetchStudents(); }
        else setErr(d.message);
        setActionLoading(false);
    };

    const updateStudent = async (e: React.FormEvent) => {
        e.preventDefault(); if (!editStudent) return;
        setMsg(''); setErr(''); setActionLoading(true);
        const body: Record<string, string> = {};
        if (editUsername) body.username = editUsername;
        if (editPassword) body.password = editPassword;
        const res = await fetch(`/api/auth/${editStudent._id}`, {
            method: 'PUT', headers: authHeaders(user.token), body: JSON.stringify(body),
        });
        const d = await res.json();
        if (res.ok) { setMsg('Student updated!'); setEditStudent(null); fetchStudents(); }
        else setErr(d.message);
        setActionLoading(false);
    };

    const deleteStudent = async (id: string) => {
        if (!confirm('Delete this student and all their data?')) return;
        const res = await fetch(`/api/auth/${id}`, { method: 'DELETE', headers: authHeaders(user.token) });
        if (res.ok) { setMsg('Student deleted.'); fetchStudents(); fetchResults(); }
    };

    // ── Question actions ────────────────────────────────────────────────────────
    const addQuestion = async (e: React.FormEvent) => {
        e.preventDefault();
        setMsg(''); setErr(''); setUploadErrors([]); setActionLoading(true);

        // Client-side validation first
        if (!qForm.question.trim()) { setErr('Question text cannot be empty'); setActionLoading(false); return; }
        if (qForm.options.some(o => !o.trim())) { setErr('All 4 options must be filled in'); setActionLoading(false); return; }

        const res = await fetch('/api/questions/add', {
            method: 'POST',
            headers: authHeaders(user.token),
            body: JSON.stringify({
                questions: [{
                    question: qForm.question.trim(),
                    options: qForm.options.map(o => o.trim()),
                    correctAnswer: qForm.correctAnswer,
                }]
            }),
        });
        const d = await res.json();
        if (res.ok) {
            setMsg('✅ Question added successfully!');
            setQForm({ question: '', options: ['', '', '', ''], correctAnswer: 0 });
            fetchQuestions();
        } else {
            setErr(d.message || 'Failed to add question');
            if (d.errors) setUploadErrors(d.errors);
        }
        setActionLoading(false);
    };

    const addBulkQuestions = async (questionsPayload: any[]) => {
        setMsg(''); setErr(''); setUploadErrors([]); setActionLoading(true);
        const res = await fetch('/api/questions/add', {
            method: 'POST',
            headers: authHeaders(user.token),
            body: JSON.stringify({ questions: questionsPayload }),
        });
        const d = await res.json();
        if (res.ok) {
            setMsg(`✅ ${d.message}`);
            setBulkJson('');
            fetchQuestions();
        } else {
            setErr(d.message || 'Upload failed');
            if (d.errors) setUploadErrors(d.errors);
        }
        setActionLoading(false);
    };

    const handleJsonUpload = () => {
        setUploadErrors([]);
        let parsed: any;
        try {
            parsed = JSON.parse(bulkJson);
        } catch {
            setErr('❌ Invalid JSON — check the format and try again');
            return;
        }
        const qs = Array.isArray(parsed) ? parsed : [parsed];
        addBulkQuestions(qs);
    };

    const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            const text = evt.target?.result as string;
            const lines = text.split('\n').map(l => l.trim()).filter(l => l);
            // Skip header row if present
            const dataLines = lines[0]?.toLowerCase().includes('question') ? lines.slice(1) : lines;
            const qs: any[] = [];
            const parseErrors: string[] = [];
            dataLines.forEach((line, idx) => {
                // Expected format: question,optionA,optionB,optionC,optionD,correctIndex(0-3)
                const parts = line.split(',').map(p => p.trim().replace(/^"|"$/g, ''));
                if (parts.length < 6) {
                    parseErrors.push(`Row ${idx + 2}: Expected 6 columns (question, A, B, C, D, correctIndex)`);
                    return;
                }
                const correctAnswer = parseInt(parts[5]);
                if (isNaN(correctAnswer) || correctAnswer < 0 || correctAnswer > 3) {
                    parseErrors.push(`Row ${idx + 2}: correctIndex must be 0, 1, 2, or 3 (got "${parts[5]}")`);
                    return;
                }
                qs.push({
                    question: parts[0],
                    options: [parts[1], parts[2], parts[3], parts[4]],
                    correctAnswer,
                });
            });
            if (parseErrors.length > 0) {
                setErr(`CSV parse errors in ${parseErrors.length} row(s)`);
                setUploadErrors(parseErrors);
                return;
            }
            if (qs.length === 0) { setErr('No valid questions found in CSV'); return; }
            addBulkQuestions(qs);
        };
        reader.readAsText(file);
        // Reset input
        e.target.value = '';
    };

    const deleteQuestion = async (id: string) => {
        if (!confirm('Delete this question?')) return;
        const res = await fetch(`/api/questions/get?id=${id}`, { method: 'DELETE', headers: authHeaders(user.token) });
        if (res.ok) { setMsg('Question deleted.'); fetchQuestions(); }
        else { const d = await res.json(); setErr(d.message || 'Delete failed'); }
    };

    // ── Results actions ─────────────────────────────────────────────────────────
    const resetResults = async () => {
        if (!confirm('This will delete ALL test results. Are you sure?')) return;
        const res = await fetch('/api/results/get', { method: 'DELETE', headers: authHeaders(user.token) });
        if (res.ok) { setMsg('All results reset.'); fetchResults(); }
    };

    // ── Stats ───────────────────────────────────────────────────────────────────
    const avgScore = results.length > 0
        ? Math.round(results.reduce((a, b) => a + b.score, 0) / results.length)
        : 0;

    const tabs: { id: Tab; label: string; icon: string }[] = [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'students', label: 'Students', icon: '👥' },
        { id: 'questions', label: 'Questions', icon: '❓' },
        { id: 'results', label: 'Results', icon: '📋' },
    ];

    return (
        <>
            <Head><title>Admin Dashboard — TGA Assessment Portal</title></Head>
            <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
                <Navbar />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                    {/* Header */}
                    <div className="mb-6">
                        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Manage students, questions, and view results</p>
                    </div>

                    {/* Flash messages */}
                    {msg && (
                        <div className="mb-4 flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl text-green-700 dark:text-green-400 text-sm animate-fade-in">
                            <span>✅</span> {msg}
                            <button className="ml-auto text-green-500" onClick={() => setMsg('')}>✕</button>
                        </div>
                    )}
                    {err && (
                        <div className="mb-4 flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-400 text-sm animate-fade-in">
                            <span>❌</span> {err}
                            <button className="ml-auto text-red-500" onClick={() => setErr('')}>✕</button>
                        </div>
                    )}

                    {/* Tabs */}
                    <div className="flex overflow-x-auto gap-1 mb-6 bg-white dark:bg-gray-800 rounded-2xl p-1.5 shadow-sm border border-gray-100 dark:border-gray-700">
                        {tabs.map((t) => (
                            <button
                                key={t.id}
                                onClick={() => { setActiveTab(t.id); setMsg(''); setErr(''); }}
                                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all flex-1 justify-center ${activeTab === t.id
                                    ? 'bg-blue-600 text-white shadow-md'
                                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                                    }`}
                            >
                                <span>{t.icon}</span>
                                <span className="hidden sm:inline">{t.label}</span>
                            </button>
                        ))}
                    </div>

                    {/* ── OVERVIEW ─────────────────────────────────────────────────────── */}
                    {activeTab === 'overview' && (
                        <div className="animate-fade-in">
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                                {[
                                    { label: 'Total Students', value: students.length, color: 'blue', icon: '👥' },
                                    { label: 'Total Questions', value: questions.length, color: 'purple', icon: '❓' },
                                    { label: 'Tests Submitted', value: results.length, color: 'green', icon: '📋' },
                                    { label: 'Average Score', value: `${avgScore}%`, color: 'orange', icon: '📊' },
                                ].map((s) => (
                                    <div key={s.label} className="card">
                                        <div className="text-2xl mb-2">{s.icon}</div>
                                        <div className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">{s.value}</div>
                                        <div className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">{s.label}</div>
                                    </div>
                                ))}
                            </div>

                            <div className="card">
                                <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Recent Submissions</h2>
                                {results.length === 0 ? (
                                    <p className="text-gray-400 text-sm text-center py-8">No test submissions yet</p>
                                ) : (
                                    <div className="space-y-3">
                                        {results.slice(0, 5).map((r) => (
                                            <div key={r._id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl">
                                                <div>
                                                    <p className="font-medium text-sm text-gray-900 dark:text-white">{r.studentName}</p>
                                                    <p className="text-xs text-gray-500">{new Date(r.submittedAt).toLocaleString()}</p>
                                                </div>
                                                <span className={`font-bold text-lg ${r.score >= 50 ? 'text-green-500' : 'text-red-500'}`}>
                                                    {r.score}%
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ── STUDENTS ─────────────────────────────────────────────────────── */}
                    {activeTab === 'students' && (
                        <div className="animate-fade-in space-y-6">
                            {/* Create student */}
                            <div className="card">
                                <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Create Student Account</h2>
                                <form onSubmit={createStudent} className="grid sm:grid-cols-2 gap-4">
                                    <input
                                        required
                                        placeholder="Username"
                                        value={newUsername}
                                        onChange={(e) => setNewUsername(e.target.value)}
                                        className="input-field"
                                    />
                                    <input
                                        required
                                        type="password"
                                        placeholder="Password"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        className="input-field"
                                    />
                                    <div className="sm:col-span-2">
                                        <button type="submit" disabled={actionLoading} className="btn-primary w-full sm:w-auto">
                                            {actionLoading ? 'Creating…' : '+ Create Student'}
                                        </button>
                                    </div>
                                </form>
                            </div>

                            {/* Edit student modal */}
                            {editStudent && (
                                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
                                    <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-2xl animate-slide-up">
                                        <h3 className="font-bold text-lg mb-4 text-gray-900 dark:text-white">Edit Student</h3>
                                        <form onSubmit={updateStudent} className="space-y-4">
                                            <input
                                                placeholder={`New username (current: ${editStudent.username})`}
                                                value={editUsername}
                                                onChange={(e) => setEditUsername(e.target.value)}
                                                className="input-field"
                                            />
                                            <input
                                                type="password"
                                                placeholder="New password (leave blank to keep)"
                                                value={editPassword}
                                                onChange={(e) => setEditPassword(e.target.value)}
                                                className="input-field"
                                            />
                                            <div className="flex gap-3">
                                                <button type="submit" disabled={actionLoading} className="btn-primary flex-1">
                                                    {actionLoading ? 'Saving…' : 'Save Changes'}
                                                </button>
                                                <button type="button" onClick={() => setEditStudent(null)} className="btn-secondary flex-1">
                                                    Cancel
                                                </button>
                                            </div>
                                        </form>
                                    </div>
                                </div>
                            )}

                            {/* Student list */}
                            <div className="card">
                                <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
                                    All Students ({students.length})
                                </h2>
                                {students.length === 0 ? (
                                    <p className="text-gray-400 text-sm text-center py-8">No students yet</p>
                                ) : (
                                    <div className="space-y-2">
                                        {students.map((s) => {
                                            const hasResult = results.some((r) => r.studentName === s.username);
                                            return (
                                                <div key={s._id} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl">
                                                    <div className="h-9 w-9 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center flex-shrink-0">
                                                        <span className="text-blue-700 dark:text-blue-400 font-bold text-sm uppercase">{s.username[0]}</span>
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-medium text-sm text-gray-900 dark:text-white truncate">{s.username}</p>
                                                        <p className="text-xs text-gray-500">{new Date(s.createdAt).toLocaleDateString()}</p>
                                                    </div>
                                                    {hasResult && <span className="badge-success hidden sm:flex">Attempted</span>}
                                                    <div className="flex gap-2 flex-shrink-0">
                                                        <button
                                                            onClick={() => { setEditStudent(s); setEditUsername(''); setEditPassword(''); }}
                                                            className="p-2 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 text-blue-600 transition-colors"
                                                            title="Edit"
                                                        >
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                            </svg>
                                                        </button>
                                                        <button
                                                            onClick={() => deleteStudent(s._id)}
                                                            className="p-2 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 transition-colors"
                                                            title="Delete"
                                                        >
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                            </svg>
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ── QUESTIONS ────────────────────────────────────────────────────── */}
                    {activeTab === 'questions' && (
                        <div className="animate-fade-in space-y-6">
                            {/* Validation Error List */}
                            {uploadErrors.length > 0 && (
                                <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl animate-fade-in">
                                    <p className="font-semibold text-red-700 dark:text-red-400 text-sm mb-2">⚠️ {uploadErrors.length} issue(s) found:</p>
                                    <ul className="space-y-1">
                                        {uploadErrors.map((e, i) => (
                                            <li key={i} className="text-xs text-red-600 dark:text-red-400 flex items-start gap-1.5">
                                                <span className="mt-0.5">•</span>{e}
                                            </li>
                                        ))}
                                    </ul>
                                    <button onClick={() => setUploadErrors([])} className="mt-2 text-xs text-red-500 underline">Dismiss</button>
                                </div>
                            )}

                            {/* Mode toggle */}
                            <div className="card">
                                <div className="flex flex-wrap gap-2 mb-5">
                                    {(['single', 'json', 'csv'] as const).map((mode) => (
                                        <button
                                            key={mode}
                                            onClick={() => { setBulkMode(mode); setUploadErrors([]); setErr(''); setMsg(''); }}
                                            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${bulkMode === mode ? 'bg-blue-600 text-white' : 'btn-secondary'
                                                }`}
                                        >
                                            {mode === 'single' ? '✏️ Single Question' : mode === 'json' ? '📄 Bulk JSON' : '📊 CSV Upload'}
                                        </button>
                                    ))}
                                </div>

                                {/* ── Single question form ── */}
                                {bulkMode === 'single' && (
                                    <form onSubmit={addQuestion} className="space-y-5">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Question Text *</label>
                                            <textarea
                                                rows={3}
                                                placeholder="Type your question here…"
                                                value={qForm.question}
                                                onChange={(e) => setQForm({ ...qForm, question: e.target.value })}
                                                className="input-field resize-none"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                                Answer Options * <span className="text-xs text-gray-400 font-normal">(click the option letter to mark as correct)</span>
                                            </label>
                                            <div className="space-y-2">
                                                {qForm.options.map((opt, i) => (
                                                    <div key={i} className={`flex items-center gap-3 p-2.5 rounded-xl border-2 transition-all cursor-pointer ${qForm.correctAnswer === i
                                                            ? 'border-green-400 bg-green-50 dark:bg-green-900/20'
                                                            : 'border-gray-200 dark:border-gray-600'
                                                        }`}
                                                        onClick={() => setQForm({ ...qForm, correctAnswer: i })}
                                                    >
                                                        <span className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 transition-colors ${qForm.correctAnswer === i
                                                                ? 'bg-green-500 text-white'
                                                                : 'bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300'
                                                            }`}>
                                                            {['A', 'B', 'C', 'D'][i]}
                                                        </span>
                                                        <input
                                                            placeholder={`Option ${['A', 'B', 'C', 'D'][i]}`}
                                                            value={opt}
                                                            onChange={(e) => {
                                                                e.stopPropagation();
                                                                const newOpts = [...qForm.options];
                                                                newOpts[i] = e.target.value;
                                                                setQForm({ ...qForm, options: newOpts });
                                                            }}
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="flex-1 bg-transparent text-sm text-gray-800 dark:text-gray-100 placeholder-gray-400 outline-none"
                                                        />
                                                        {qForm.correctAnswer === i && (
                                                            <span className="text-green-500 text-sm font-bold flex-shrink-0">✓ Correct</span>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                            <p className="text-xs text-gray-400 mt-2">👆 Click a row to mark it as the correct answer</p>
                                        </div>

                                        <button type="submit" disabled={actionLoading} className="btn-primary w-full sm:w-auto">
                                            {actionLoading ? (
                                                <span className="flex items-center gap-2"><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>Adding…</span>
                                            ) : '+ Add Question'}
                                        </button>
                                    </form>
                                )}

                                {/* ── Bulk JSON ── */}
                                {bulkMode === 'json' && (
                                    <div className="space-y-4">
                                        <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-sm text-blue-700 dark:text-blue-300">
                                            <p className="font-semibold mb-1">JSON Format:</p>
                                            <pre className="text-xs overflow-auto">{`[
  {
    "question": "What is 2 + 2?",
    "options": ["3", "4", "5", "6"],
    "correctAnswer": 1
  }
]`}</pre>
                                            <p className="text-xs mt-2 text-blue-600 dark:text-blue-400"><strong>correctAnswer</strong>: 0=A, 1=B, 2=C, 3=D</p>
                                        </div>
                                        <textarea
                                            rows={10}
                                            placeholder="Paste your JSON array here…"
                                            value={bulkJson}
                                            onChange={(e) => { setBulkJson(e.target.value); setUploadErrors([]); }}
                                            className="input-field resize-y font-mono text-sm"
                                            spellCheck={false}
                                        />
                                        <button
                                            onClick={handleJsonUpload}
                                            disabled={actionLoading || !bulkJson.trim()}
                                            className="btn-primary w-full sm:w-auto"
                                        >
                                            {actionLoading ? (
                                                <span className="flex items-center gap-2"><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>Uploading…</span>
                                            ) : '⬆ Upload JSON'}
                                        </button>
                                    </div>
                                )}

                                {/* ── CSV Upload ── */}
                                {bulkMode === 'csv' && (
                                    <div className="space-y-4">
                                        <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-sm text-blue-700 dark:text-blue-300">
                                            <p className="font-semibold mb-1">CSV Format (6 columns):</p>
                                            <pre className="text-xs overflow-auto">{`question,optionA,optionB,optionC,optionD,correctIndex
"What is 2+2?","3","4","5","6",1
"Capital of France?","Berlin","Paris","Rome","Madrid",1`}</pre>
                                            <p className="text-xs mt-2 text-blue-600 dark:text-blue-400"><strong>correctIndex</strong>: 0=A, 1=B, 2=C, 3=D</p>
                                        </div>
                                        <label className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-8 cursor-pointer transition-colors ${actionLoading ? 'opacity-50 cursor-not-allowed' : 'border-gray-300 dark:border-gray-600 hover:border-blue-400 hover:bg-blue-50/30 dark:hover:bg-blue-900/10'
                                            }`}>
                                            <svg className="w-10 h-10 text-blue-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Click to upload CSV file</p>
                                            <p className="text-xs text-gray-400 mt-1">.csv files only</p>
                                            <input
                                                type="file"
                                                accept=".csv"
                                                disabled={actionLoading}
                                                onChange={handleCsvUpload}
                                                className="hidden"
                                            />
                                        </label>
                                    </div>
                                )}
                            </div>

                            {/* Question list */}
                            <div className="card">
                                <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
                                    All Questions ({questions.length})
                                </h2>
                                {questions.length === 0 ? (
                                    <p className="text-gray-400 text-sm text-center py-8">No questions yet</p>
                                ) : (
                                    <div className="space-y-3">
                                        {questions.map((q, idx) => (
                                            <div key={q._id} className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-xl">
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-medium text-sm text-gray-900 dark:text-white mb-2">
                                                            <span className="text-blue-500 font-bold">Q{idx + 1}.</span> {q.question}
                                                        </p>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                                                            {q.options.map((opt, i) => (
                                                                <span key={i} className={`text-xs px-2.5 py-1 rounded-full ${i === q.correctAnswer
                                                                    ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 font-semibold'
                                                                    : 'bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300'
                                                                    }`}>
                                                                    {['A', 'B', 'C', 'D'][i]}. {opt}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => deleteQuestion(q._id)}
                                                        className="p-2 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 transition-colors flex-shrink-0"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ── RESULTS ──────────────────────────────────────────────────────── */}
                    {activeTab === 'results' && (
                        <div className="animate-fade-in space-y-6">
                            <div className="flex flex-wrap gap-3">
                                <button onClick={() => downloadCSV(results)} disabled={results.length === 0} className="btn-success">
                                    ⬇ Export CSV
                                </button>
                                <button onClick={resetResults} className="btn-danger">
                                    🗑 Reset All Results
                                </button>
                            </div>

                            <div className="card overflow-x-auto">
                                <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
                                    Test Results ({results.length})
                                </h2>
                                {results.length === 0 ? (
                                    <p className="text-gray-400 text-sm text-center py-8">No results yet</p>
                                ) : (
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="text-left text-xs text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-600">
                                                <th className="pb-3 font-semibold">Student</th>
                                                <th className="pb-3 font-semibold text-center">Score</th>
                                                <th className="pb-3 font-semibold text-center hidden sm:table-cell">Correct</th>
                                                <th className="pb-3 font-semibold text-center hidden sm:table-cell">Wrong</th>
                                                <th className="pb-3 font-semibold text-center hidden md:table-cell">Time</th>
                                                <th className="pb-3 font-semibold hidden lg:table-cell">Submitted</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                                            {results.map((r) => (
                                                <tr key={r._id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                                                    <td className="py-3 font-medium text-gray-900 dark:text-white">{r.studentName}</td>
                                                    <td className="py-3 text-center">
                                                        <span className={`font-bold text-base ${r.score >= 50 ? 'text-green-500' : 'text-red-500'}`}>
                                                            {r.score}%
                                                        </span>
                                                    </td>
                                                    <td className="py-3 text-center hidden sm:table-cell">
                                                        <span className="badge-success">{r.correctAnswers}</span>
                                                    </td>
                                                    <td className="py-3 text-center hidden sm:table-cell">
                                                        <span className="badge-danger">{r.wrongAnswers}</span>
                                                    </td>
                                                    <td className="py-3 text-center hidden md:table-cell text-gray-500">{formatTime(r.timeTaken)}</td>
                                                    <td className="py-3 text-gray-500 hidden lg:table-cell text-xs">{new Date(r.submittedAt).toLocaleString()}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}

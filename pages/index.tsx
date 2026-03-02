import Head from 'next/head';
import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '@/components/AuthProvider';
import Image from 'next/image';

export default function Home() {
    const { user, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && user) {
            router.replace(user.role === 'admin' ? '/admin' : '/student');
        }
    }, [user, loading, router]);

    if (loading) return null;

    return (
        <>
            <Head>
                <title>TGA Assessment Portal — Tetra Guide Avenza</title>
            </Head>
            <div
                className="min-h-screen flex flex-col items-center justify-center px-4"
                style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 50%, #2563eb 100%)' }}
            >
                {/* Decorative blobs */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    <div className="absolute -top-40 -right-40 w-80 h-80 bg-white/5 rounded-full blur-3xl" />
                    <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-white/5 rounded-full blur-3xl" />
                </div>

                <div className="relative z-10 text-center animate-slide-up">
                    <div className="flex justify-center mb-6">
                        <div className="relative h-24 w-24 rounded-2xl overflow-hidden shadow-2xl border-4 border-white/20">
                            <Image src="/logo.jpg" alt="TGA Logo" fill className="object-cover" />
                        </div>
                    </div>
                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white mb-3">
                        TGA Assessment Portal
                    </h1>
                    <p className="text-blue-100 text-base sm:text-lg mb-10 max-w-md mx-auto">
                        Tetra Guide Avenza — Online Examination System
                    </p>

                    <div className="flex flex-col sm:flex-row gap-4 justify-center">
                        <button
                            onClick={() => router.push('/login')}
                            className="bg-white text-blue-700 hover:bg-blue-50 font-bold px-8 py-3 rounded-xl shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl text-base"
                        >
                            Get Started
                        </button>
                    </div>

                    <div className="mt-12 grid grid-cols-3 gap-6 max-w-sm mx-auto text-center">
                        {[
                            { label: 'Secure', icon: '🔒' },
                            { label: 'Randomized', icon: '🎲' },
                            { label: 'Instant Results', icon: '⚡' },
                        ].map((f) => (
                            <div key={f.label} className="bg-white/10 rounded-xl p-3">
                                <div className="text-2xl mb-1">{f.icon}</div>
                                <div className="text-xs text-blue-100 font-medium">{f.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </>
    );
}

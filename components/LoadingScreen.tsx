import React, { useEffect, useState } from 'react';
import { Cpu, Activity, Wifi, Database } from 'lucide-react';

interface LoadingScreenProps {
    onComplete: () => void;
}

const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
    const [progress, setProgress] = useState(0);
    const [statusText, setStatusText] = useState("INITIALIZING SYSTEM...");

    const statusMessages = [
        "LOADING CORE MODULES...",
        "CONNECTING TO NEURAL NET...",
        "CALIBRATING SENSORS...",
        "ESTABLISHING SECURE LINK...",
        "SYNCING MEMORY BANKS...",
        "SYSTEM READY."
    ];

    useEffect(() => {
        const totalDuration = 2500; // 2.5 seconds total load time
        const intervalTime = 50;
        const steps = totalDuration / intervalTime;
        let currentStep = 0;

        const timer = setInterval(() => {
            currentStep++;
            const newProgress = Math.min(100, (currentStep / steps) * 100);
            setProgress(newProgress);

            // Update status text based on progress
            const messageIndex = Math.min(
                statusMessages.length - 1,
                Math.floor((newProgress / 100) * statusMessages.length)
            );
            setStatusText(statusMessages[messageIndex]);

            if (currentStep >= steps) {
                clearInterval(timer);
                setTimeout(onComplete, 500); // Small delay at 100% before unmounting
            }
        }, intervalTime);

        return () => clearInterval(timer);
    }, [onComplete]);

    return (
        <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center text-cyan-400 font-mono">
            {/* Background Grid/Effects */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(6,182,212,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(6,182,212,0.05)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />
            <div className="absolute inset-0 bg-radial-gradient(circle_at_center,transparent_0%,rgba(2,6,23,0.8)_100%) pointer-events-none" />

            {/* Main Content */}
            <div className="relative z-10 w-full max-w-md p-8 flex flex-col gap-8">

                {/* Logo / Header */}
                <div className="flex flex-col items-center gap-4 animate-pulse">
                    <div className="relative">
                        <div className="absolute inset-0 bg-cyan-500 blur-xl opacity-20 rounded-full" />
                        <Cpu size={64} strokeWidth={1} className="relative z-10" />
                    </div>
                    <h1 className="text-4xl font-bold tracking-[0.3em] text-white">OMEGA</h1>
                    <div className="h-px w-32 bg-gradient-to-r from-transparent via-cyan-500 to-transparent" />
                </div>

                {/* Progress Section */}
                <div className="flex flex-col gap-2">
                    <div className="flex justify-between text-xs tracking-widest text-cyan-500/70">
                        <span>{statusText}</span>
                        <span>{Math.round(progress)}%</span>
                    </div>

                    {/* Progress Bar Container */}
                    <div className="h-1 w-full bg-slate-900 rounded-full overflow-hidden border border-white/10">
                        {/* Progress Bar Fill */}
                        <div
                            className="h-full bg-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.8)] transition-all duration-75 ease-out relative"
                            style={{ width: `${progress}%` }}
                        >
                            <div className="absolute right-0 top-0 bottom-0 w-2 bg-white/50 blur-[2px]" />
                        </div>
                    </div>
                </div>

                {/* System Stats Grid */}
                <div className="grid grid-cols-3 gap-4 text-[10px] text-slate-500 tracking-wider opacity-60">
                    <div className="flex flex-col items-center gap-1">
                        <Activity size={14} />
                        <span>CPU: OK</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                        <Database size={14} />
                        <span>MEM: OK</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                        <Wifi size={14} />
                        <span>NET: OK</span>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default LoadingScreen;

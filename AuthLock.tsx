import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Lock, Unlock, Fingerprint, ScanFace, Activity, ShieldAlert, Cpu, Network, Eye } from 'lucide-react';

// ============================================================================
// TITANIUM CORE: AUDITORY SYNTHESIS ENGINE
// Generates dynamic sine/square waves for UI feedback. No external MP3s required.
// ============================================================================
class VFSynth {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    playTone(freq, type, duration, vol) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }
    triggerScan() { this.playTone(800, 'sine', 0.1, 0.05); }
    triggerDeny() { this.playTone(150, 'sawtooth', 0.5, 0.1); }
    triggerUnlock() {
        this.playTone(880, 'sine', 0.2, 0.1);
        setTimeout(() => this.playTone(1760, 'sine', 0.4, 0.1), 150);
    }
}

// ============================================================================
// TITANIUM CORE: NEURAL MESH KINEMATICS (CANVAS ENGINE)
// Calculates proximity-based line rendering for background HUD effects.
// ============================================================================
const NeuralMesh = ({ isUnlocking, themeColors }) => {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        let width = canvas.width = canvas.offsetWidth;
        let height = canvas.height = canvas.offsetHeight;
        let particles = [];
        const particleCount = 45;

        class Particle {
            constructor() {
                this.x = Math.random() * width;
                this.y = Math.random() * height;
                this.vx = (Math.random() - 0.5) * 0.5;
                this.vy = (Math.random() - 0.5) * 0.5;
                this.radius = Math.random() * 2;
            }
            update() {
                this.x += this.vx;
                this.y += this.vy;
                if (this.x < 0 || this.x > width) this.vx = -this.vx;
                if (this.y < 0 || this.y > height) this.vy = -this.vy;
            }
            draw() {
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
                ctx.fillStyle = themeColors.node;
                ctx.fill();
            }
        }

        for (let i = 0; i < particleCount; i++) particles.push(new Particle());

        let animationFrameId;
        const render = () => {
            ctx.clearRect(0, 0, width, height);
            for (let i = 0; i < particleCount; i++) {
                particles[i].update();
                particles[i].draw();
                for (let j = i; j < particleCount; j++) {
                    const dx = particles[i].x - particles[j].x;
                    const dy = particles[i].y - particles[j].y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < 80) {
                        ctx.beginPath();
                        ctx.strokeStyle = themeColors.line + Math.floor((1 - dist / 80) * 255).toString(16).padStart(2, '0');
                        ctx.lineWidth = 0.5;
                        ctx.moveTo(particles[i].x, particles[i].y);
                        ctx.lineTo(particles[j].x, particles[j].y);
                        ctx.stroke();
                    }
                }
            }
            if (isUnlocking) {
                ctx.fillStyle = themeColors.successOverlay;
                ctx.fillRect(0, 0, width, height);
            }
            animationFrameId = requestAnimationFrame(render);
        };
        render();

        const handleResize = () => {
            width = canvas.width = canvas.offsetWidth;
            height = canvas.height = canvas.offsetHeight;
        };
        window.addEventListener('resize', handleResize);
        return () => {
            window.removeEventListener('resize', handleResize);
            cancelAnimationFrame(animationFrameId);
        };
    }, [isUnlocking, themeColors]);

    return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-30 pointer-events-none" />;
};

// ============================================================================
// TITANIUM CORE: HEXADECIMAL MEMORY DUMPER
// Simulates low-level memory registry reading during calibration.
// ============================================================================
const HexStream = ({ isCalibrating, colorClass }) => {
    const [hexLines, setHexLines] = useState([]);
    
    useEffect(() => {
        if (!isCalibrating) return;
        const generateHex = () => Array.from({length: 8}, () => Math.floor(Math.random() * 16).toString(16).toUpperCase()).join('');
        const interval = setInterval(() => {
            setHexLines(prev => {
                const newLines = [...prev, `0x${generateHex()} : ${generateHex()} ${generateHex()}`];
                return newLines.slice(-6); // Keep last 6 lines
            });
        }, 150);
        return () => clearInterval(interval);
    }, [isCalibrating]);

    if (!isCalibrating) return null;
    return (
        <div className={`absolute top-2 left-2 text-[8px] font-mono leading-tight opacity-50 ${colorClass} pointer-events-none`}>
            {hexLines.map((line, i) => <div key={i}>{line}</div>)}
        </div>
    );
};

// ============================================================================
// TITANIUM CORE: MATHEMATICAL TOPOLOGY MAP
// Draws a mathematically generated wireframe to simulate spatial facial scanning.
// ============================================================================
const TopologicalFaceMesh = ({ colorClass, isUnlocking }) => {
    const points = useMemo(() => {
        const arr = [];
        for (let i = 0; i < 40; i++) {
            arr.push([50 + (Math.random() * 40 - 20), 50 + (Math.random() * 40 - 20)]);
        }
        return arr;
    }, []);

    return (
        <svg className={`absolute inset-0 w-full h-full opacity-40 z-10 transition-all duration-1000 ${colorClass} ${isUnlocking ? 'scale-150 blur-md opacity-0' : 'scale-100'}`} viewBox="0 0 100 100">
            <g className="animate-[spin_20s_linear_infinite]">
                {points.map((p, i) => (
                    <circle key={i} cx={p[0]} cy={p[1]} r="0.5" fill="currentColor" />
                ))}
                {points.map((p1, i) => (
                    points.slice(i + 1, i + 4).map((p2, j) => (
                        <line key={`${i}-${j}`} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="currentColor" strokeWidth="0.1" opacity="0.5" />
                    ))
                ))}
            </g>
            {/* Crosshairs */}
            <line x1="50" y1="0" x2="50" y2="100" stroke="currentColor" strokeWidth="0.2" strokeDasharray="2,2" opacity="0.3" />
            <line x1="0" y1="50" x2="100" y2="50" stroke="currentColor" strokeWidth="0.2" strokeDasharray="2,2" opacity="0.3" />
        </svg>
    );
};

// ============================================================================
// PRIMARY COMPONENT: AUTHLOCK (ADA V2 ARCHITECTURE)
// Orchestrates all micro-engines into a single cohesive UI widget.
// ============================================================================
const AuthLock = ({ vaultStatus, frameSrc }) => {
    // ------------------------------------------------------------------------
    // STATE & REFS
    // ------------------------------------------------------------------------
    const [logs, setLogs] = useState([]);
    const [glitchTrigger, setGlitchTrigger] = useState(0);
    const synthRef = useRef(null);
    const logCounterRef = useRef(0);

    // Initialize Audio Engine silently on mount
    useEffect(() => {
        synthRef.current = new VFSynth();
        return () => { synthRef.current = null; };
    }, []);

    // ------------------------------------------------------------------------
    // CORE LOGIC EVALUATION
    // ------------------------------------------------------------------------
    const isUnlocking = vaultStatus === 'AUTHORIZED';
    const isCalibrating = vaultStatus === 'CALIBRATING';
    const isLocked = !isUnlocking && !isCalibrating;

    // Trigger visual/audio glitches on status change
    useEffect(() => {
        setGlitchTrigger(prev => prev + 1);
        if (isUnlocking && synthRef.current) synthRef.current.triggerUnlock();
        else if (isCalibrating && synthRef.current) synthRef.current.triggerScan();
        else if (isLocked && synthRef.current && logCounterRef.current > 0) synthRef.current.triggerDeny();
    }, [vaultStatus]);

    // ------------------------------------------------------------------------
    // THEME MATRICES
    // ------------------------------------------------------------------------
    const themeParams = useMemo(() => {
        if (isUnlocking) return {
            text: 'text-emerald-400',
            border: 'border-emerald-500/50',
            shadow: 'shadow-[0_0_40px_rgba(16,185,129,0.3)]',
            bgInner: 'bg-[#06180f]',
            bgOuter: 'bg-black/80',
            canvas: { node: '#10b981', line: '#047857', successOverlay: 'rgba(16,185,129,0.1)' },
            message: 'SECURITY OVERRIDE SUCCESSFUL',
            icon: <Unlock size={20} className="animate-pulse" />
        };
        if (isCalibrating) return {
            text: 'text-fuchsia-500',
            border: 'border-fuchsia-500/50',
            shadow: 'shadow-[0_0_40px_rgba(217,70,239,0.2)]',
            bgInner: 'bg-[#180a18]',
            bgOuter: 'bg-[#080308]/90',
            canvas: { node: '#d946ef', line: '#a21caf', successOverlay: 'rgba(0,0,0,0)' },
            message: 'EXTRACTING BIOMETRIC GEOMETRY',
            icon: <Network size={20} className="animate-[spin_3s_linear_infinite]" />
        };
        return {
            text: 'text-cyan-500',
            border: 'border-cyan-900',
            shadow: 'shadow-[0_20px_50px_rgba(0,0,0,0.8)]',
            bgInner: 'bg-[#040812]',
            bgOuter: 'bg-[#020408]/95',
            canvas: { node: '#06b6d4', line: '#0891b2', successOverlay: 'rgba(0,0,0,0)' },
            message: 'AWAITING AUTHORIZED OPTICS',
            icon: <Lock size={20} />
        };
    }, [isUnlocking, isCalibrating]);

    // ------------------------------------------------------------------------
    // TERMINAL TELEMETRY GENERATOR
    // ------------------------------------------------------------------------
    useEffect(() => {
        const timestamp = () => new Date().toISOString().slice(11, 23);
        const addLog = (msg) => {
            logCounterRef.current += 1;
            setLogs(prev => [...prev.slice(-4), `[${timestamp()}] ${msg}`]);
        };

        if (isCalibrating) {
            addLog("ANALYZING Z-AXIS DEPTH...");
            const timer = setTimeout(() => addLog("MAPPING JAWLINE VECTORS..."), 800);
            return () => clearTimeout(timer);
        } else if (isUnlocking) {
            addLog("HANDSHAKE COMPLETE. DECRYPTING...");
        } else {
            addLog("SYS_LOCK: ENGAGED.");
        }
    }, [vaultStatus]);

    // ------------------------------------------------------------------------
    // RENDER TREE
    // ------------------------------------------------------------------------
    return (
        <div className={`fixed inset-0 z-[9999] flex items-center justify-center transition-all duration-1000 select-none ${isUnlocking ? 'opacity-0 pointer-events-none backdrop-blur-none' : 'opacity-100 bg-slate-950/70 backdrop-blur-md'}`}>
            
            {/* MACRO-CONTAINER: Handles the entire widget structure */}
            <div className={`relative flex flex-col gap-0 border ${themeParams.border} rounded-2xl ${themeParams.bgOuter} ${themeParams.shadow} transition-all duration-700 transform ${isUnlocking ? 'scale-110 translate-y-4' : 'scale-100'} overflow-hidden min-w-[320px]`}>
                
                {/* HUD BACKGROUND MESH */}
                <NeuralMesh isUnlocking={isUnlocking} themeColors={themeParams.canvas} />

                {/* HEADER BANNERS */}
                <div className={`relative px-6 py-4 border-b ${themeParams.border} bg-gradient-to-r from-transparent via-current to-transparent opacity-10`}></div>
                
                {/* TOP BAR / TITLE */}
                <div className={`relative px-6 py-3 flex items-center justify-between border-b ${themeParams.border} bg-black/50 z-20`}>
                    <div className={`text-xs font-black tracking-[0.3em] flex items-center gap-3 ${themeParams.text} transition-colors duration-500 uppercase`}>
                        {themeParams.icon}
                        <span className={glitchTrigger % 2 === 0 ? 'animate-none' : 'animate-pulse'}>
                            {isUnlocking ? "VAULT DECRYPTED" : "SOVEREIGN VAULT"}
                        </span>
                    </div>
                    <ShieldAlert size={16} className={`${themeParams.text} opacity-50`} />
                </div>

                {/* CORE OPTICS FRAME */}
                <div className="relative p-6 flex flex-col items-center justify-center z-20">
                    <div className={`relative w-48 h-48 border border-slate-800 ${themeParams.bgInner} rounded-xl overflow-hidden flex items-center justify-center shadow-inner transition-colors duration-500 group`}>
                        
                        {/* Hexadecimal Memory Dump (Only visible during calibration) */}
                        <HexStream isCalibrating={isCalibrating} colorClass={themeParams.text} />

                        {/* Topographical SVG Overlay */}
                        <TopologicalFaceMesh colorClass={themeParams.text} isUnlocking={isUnlocking} />

                        {/* Live Camera Feed */}
                        {frameSrc ? (
                           <img 
                            src={frameSrc} 
                            alt="Biometric Feed" 
                            className={`w-full h-full object-cover transform scale-x-[-1] transition-all duration-700 relative z-0 ${isUnlocking ? 'opacity-50 grayscale blur-[1px]' : isCalibrating ? 'opacity-100 contrast-125 saturate-150' : 'opacity-100 brightness-110 contrast-110'}`}
                        />
                        ) : (
                            <div className="relative z-0 flex flex-col items-center">
                                <Eye size={48} className={`${themeParams.text} opacity-20 mb-2`} />
                                <span className={`text-[10px] tracking-widest ${themeParams.text} opacity-30 font-mono`}>OFFLINE</span>
                            </div>
                        )}

                        {/* Ada v2 Classic Scanning Line */}
                        {!isUnlocking && (
                            <div className={`absolute top-0 left-0 w-full h-[2px] shadow-[0_0_15px_currentColor] animate-[scan_2s_ease-in-out_infinite] ${themeParams.text} bg-current z-30`}></div>
                        )}

                        {/* Corner Reticles */}
                        <div className={`absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 ${themeParams.border} opacity-50 z-20`}></div>
                        <div className={`absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 ${themeParams.border} opacity-50 z-20`}></div>
                        <div className={`absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 ${themeParams.border} opacity-50 z-20`}></div>
                        <div className={`absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 ${themeParams.border} opacity-50 z-20`}></div>
                    </div>
                </div>

                {/* TELEMETRY TERMINAL FOOTER */}
                <div className={`relative px-6 py-4 border-t ${themeParams.border} bg-black/80 z-20 flex flex-col gap-2`}>
                    
                    {/* Primary Status Readout */}
                    <div className={`text-[10px] tracking-widest font-mono ${themeParams.text} flex items-center justify-between`}>
                        <span>STATUS: {themeParams.message}</span>
                        <Cpu size={12} className={isCalibrating ? 'animate-pulse' : 'opacity-50'} />
                    </div>
                    
                    {/* Live Logging Console */}
                    <div className="w-full h-16 bg-[#020408] rounded border border-slate-900 p-2 overflow-hidden flex flex-col justify-end">
                        {logs.map((log, i) => (
                            <div key={i} className={`text-[9px] font-mono leading-relaxed ${isUnlocking ? 'text-emerald-500' : 'text-slate-500'} opacity-${60 + (i * 10)}`}>
                                {log}
                            </div>
                        ))}
                    </div>
                </div>

            </div>

            {/* GLOBAL KEYFRAMES INJECTED VIA STYLED-COMPONENTS LOGIC */}
            <style>{`
                @keyframes scan {
                    0% { top: -5%; opacity: 0; }
                    10% { opacity: 1; }
                    90% { opacity: 1; }
                    100% { top: 105%; opacity: 0; }
                }
                ::-webkit-scrollbar { display: none; }
            `}</style>
        </div>
    );
};

export default AuthLock;
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Smartphone, Wifi, Battery, PhoneCall, Phone, Volume2, PhoneOff, Bell } from 'lucide-react';

export interface MobileStatus {
    connected: boolean;
    callState: number; // 0=Idle, 1=Ringing, 2=Offhook
    battery: number;
    notifications: { id?: string; appName?: string; title: string; text: string; time?: string }[];
    lastSync?: number;
    scanCount?: number;
}

interface MobilePanelProps {
    isOpen: boolean;
    onClose: () => void;
    status: MobileStatus;
}

const MobilePanel: React.FC<MobilePanelProps> = ({ isOpen, onClose, status }) => {
    const handleCommand = async (command: string) => {
        try {
            await fetch('http://localhost:3001/api/android/control', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ command })
            });
        } catch (e) {
            console.error("Command failed", e);
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
                    />

                    {/* Panel */}
                    <motion.div
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={{ type: 'tween', duration: 0.4, ease: [0.25, 1, 0.5, 1] }} // Smooth cubic-bezier
                        className="fixed right-0 top-0 h-full w-80 bg-[#1e1e1e] border-l border-white/10 shadow-2xl z-50 flex flex-col"
                    >
                        {/* Header */}
                        <div className="p-6 border-b border-white/5 flex justify-between items-center bg-[#2d2d2d]">
                            <div className="flex items-center gap-3">
                                <div className={`p - 2 rounded - full ${status.connected ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'} `}>
                                    <Smartphone size={20} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-semibold text-white tracking-wide">MY DEVICE</h2>
                                    <span className="text-[10px] font-mono text-slate-400">
                                        {status.connected ? 'CONNECTED' : 'DISCONNECTED'}
                                    </span>
                                </div>
                            </div>
                            <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        {/* Status Bar */}
                        <div className="px-6 py-3 flex justify-between items-center border-b border-white/5 bg-[#252525]">
                            <span className="text-[10px] font-mono text-slate-500">
                                BATTERY {status.battery > 0 ? `${status.battery}% ` : 'UNKNOWN'}
                            </span>
                            <div className="flex gap-3 text-slate-500">
                                <Wifi size={14} />
                                <div className="flex items-center gap-1">
                                    <span className="text-[10px]">{status.battery}%</span>
                                    <Battery size={14} className={status.battery < 20 ? 'text-red-500' : 'text-slate-500'} />
                                </div>
                            </div>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4">

                            {/* Call Status */}
                            <AnimatePresence>
                                {status.callState === 1 && (
                                    <motion.div
                                        initial={{ scale: 0.9, opacity: 0, height: 0 }}
                                        animate={{ scale: 1, opacity: 1, height: 'auto' }}
                                        exit={{ scale: 0.9, opacity: 0, height: 0 }}
                                        className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex flex-col items-center gap-3 text-center mb-4"
                                    >
                                        <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center text-red-400 animate-pulse">
                                            <PhoneCall size={24} />
                                        </div>
                                        <div>
                                            <h3 className="text-red-400 font-bold">INCOMING CALL</h3>
                                            <p className="text-xs text-red-300/70">Unknown Number</p>
                                        </div>
                                        <div className="flex gap-2 w-full mt-2">
                                            <button
                                                onClick={() => handleCommand('accept_call')}
                                                className="flex-1 bg-green-500 hover:bg-green-600 text-white py-2 rounded-lg text-xs font-bold transition-colors"
                                            >
                                                ACCEPT
                                            </button>
                                            <button
                                                onClick={() => handleCommand('end_call')}
                                                className="flex-1 bg-red-500 hover:bg-red-600 text-white py-2 rounded-lg text-xs font-bold transition-colors"
                                            >
                                                DECLINE
                                            </button>
                                        </div>
                                    </motion.div>
                                )}

                                {status.callState === 2 && (
                                    <motion.div
                                        initial={{ scale: 0.9, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        exit={{ scale: 0.9, opacity: 0 }}
                                        className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 flex flex-col items-center gap-4 text-center mb-4"
                                    >
                                        <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                                            <Phone size={24} />
                                        </div>
                                        <div>
                                            <h3 className="text-emerald-400 font-bold">ACTIVE CALL</h3>
                                            <p className="text-xs text-emerald-300/70">00:00</p>
                                        </div>

                                        {/* Manual Controls */}
                                        <div className="grid grid-cols-2 gap-2 w-full">
                                            <button
                                                onClick={() => handleCommand('set_volume_max')}
                                                className="bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 border border-blue-500/50 py-2 rounded-lg text-xs font-bold transition-colors flex flex-col items-center gap-1"
                                            >
                                                <Volume2 size={16} />
                                                MAX VOLUME
                                            </button>
                                            <button
                                                onClick={() => handleCommand('end_call')}
                                                className="bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/50 py-2 rounded-lg text-xs font-bold transition-colors flex flex-col items-center gap-1"
                                            >
                                                <PhoneOff size={16} />
                                                END CALL
                                            </button>
                                        </div>

                                        <div className="bg-black/40 p-3 rounded-lg text-[10px] text-slate-400 w-full text-left">
                                            <p className="font-bold text-slate-300 mb-1">INSTRUCTIONS:</p>
                                            <ol className="list-decimal pl-4 space-y-1">
                                                <li>Tap <strong>SPEAKER ICON</strong> on phone.</li>
                                                <li>Click "MAX VOLUME" here.</li>
                                                <li>I will listen and respond.</li>
                                            </ol>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Notifications */}
                            <div className="space-y-3">
                                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Recent Notifications</h3>

                                {/* Notifications List */}
                                <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                                    <AnimatePresence mode='popLayout'>
                                        {status.notifications && status.notifications.length > 0 ? (
                                            status.notifications.map((notif, i) => (
                                                <motion.div
                                                    layout
                                                    key={notif.id || i}
                                                    initial={{ opacity: 0, x: -20 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    exit={{ opacity: 0, scale: 0.95 }}
                                                    className="bg-slate-800/50 border border-white/5 p-3 rounded-xl hover:bg-slate-800 transition-colors group"
                                                >
                                                    <div className="flex justify-between items-start mb-1">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-6 h-6 rounded-md bg-cyan-500/20 flex items-center justify-center text-cyan-400 text-[10px] font-bold uppercase">
                                                                {notif.appName ? notif.appName.charAt(0) : (notif.title ? notif.title.charAt(0) : 'N')}
                                                            </div>
                                                            <span className="text-xs font-bold text-slate-200 line-clamp-1">{notif.title}</span>
                                                        </div>
                                                        <span className="text-[9px] text-slate-500 font-mono">{notif.time ? new Date(notif.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'NOW'}</span>
                                                    </div>
                                                    <p className="text-xs text-slate-400 leading-relaxed line-clamp-2 pl-8">
                                                        {notif.text}
                                                    </p>
                                                </motion.div>
                                            ))
                                        ) : (
                                            <motion.div
                                                initial={{ opacity: 0 }}
                                                animate={{ opacity: 1 }}
                                                exit={{ opacity: 0 }}
                                                className="text-center py-8 opacity-30"
                                            >
                                                <div className="w-12 h-12 rounded-full bg-white/5 mx-auto mb-3 flex items-center justify-center">
                                                    <Bell size={20} />
                                                </div>
                                                <p className="text-xs font-mono">NO ACTIVE NOTIFICATIONS</p>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>

                                    {/* Sync Method Indicator */}
                                    <div className="mt-4 pt-3 border-t border-white/5 space-y-2">
                                        <div className="flex items-center justify-between text-[10px] text-white/40">
                                            <span>Sync Method</span>
                                            <span className="text-emerald-400 font-medium">ADB (UNIVERSAL)</span>
                                        </div>
                                        <div className="flex items-center justify-between text-[10px] text-white/40">
                                            <span>Last Scan</span>
                                            <span className="text-white/60 font-mono">{status.lastSync || 'Just now'}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-[10px] text-white/40">
                                            <span>Active Items</span>
                                            <span className="text-white/60 font-mono">{status.scanCount || 0}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </>
            )
            }
        </AnimatePresence >
    );
};

export default MobilePanel;

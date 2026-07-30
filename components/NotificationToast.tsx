import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Check, X, Bell, Clock } from 'lucide-react';

interface NotificationToastProps {
    task: {
        id: string;
        title: string;
        time: string;
    };
    onComplete: (id: string) => void;
    onDismiss: () => void;
}

const NotificationToast: React.FC<NotificationToastProps> = ({ task, onComplete, onDismiss }) => {
    // Auto-dismiss after 10 seconds if no action taken
    useEffect(() => {
        const timer = setTimeout(onDismiss, 10000);
        return () => clearTimeout(timer);
    }, [onDismiss]);

    return (
        <motion.div
            initial={{ opacity: 0, y: -50, x: 50 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, x: 100 }}
            className="fixed top-24 right-6 z-50 w-80 bg-slate-900/90 backdrop-blur-xl border border-cyan-500/30 rounded-xl shadow-[0_0_30px_rgba(6,182,212,0.2)] overflow-hidden"
        >
            <div className="absolute top-0 left-0 w-1 h-full bg-cyan-500" />

            <div className="p-4">
                <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2 text-cyan-400">
                        <Bell size={16} className="animate-pulse" />
                        <span className="text-xs font-bold uppercase tracking-wider">Task Due</span>
                    </div>
                    <button
                        onClick={onDismiss}
                        className="text-slate-500 hover:text-white transition-colors"
                    >
                        <X size={14} />
                    </button>
                </div>

                <h3 className="text-white font-medium mb-1 truncate">{task.title}</h3>

                <div className="flex items-center gap-1.5 text-cyan-200/60 text-xs font-mono mb-4">
                    <Clock size={12} />
                    <span>{task.time}</span>
                </div>

                <button
                    onClick={() => onComplete(task.id)}
                    className="w-full bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-cyan-300 text-sm py-2 rounded-lg flex items-center justify-center gap-2 transition-all group"
                >
                    <Check size={16} className="group-hover:scale-110 transition-transform" />
                    Mark as Complete
                </button>
            </div>
        </motion.div>
    );
};

export default NotificationToast;

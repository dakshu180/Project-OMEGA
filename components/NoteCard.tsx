import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Edit2, Trash2, Clock } from 'lucide-react';
import { format } from 'date-fns';

interface Note {
    id: string;
    title: string;
    content: string;
    color: string;
    date: string;
    time: string;
}

interface NoteCardProps {
    note: Note;
    onEdit: (note: Note) => void;
    onDelete: (id: string) => void;
}

const NoteCard: React.FC<NoteCardProps> = ({ note, onEdit, onDelete }) => {
    const [isHovered, setIsHovered] = useState(false);

    // Extract the hex color from the bg class if possible, or map it.
    // The note.color is like 'bg-[#fcd34d]'.
    // We'll use it for a subtle glow/border instead of full background.
    const colorClass = note.color || 'bg-cyan-500';
    const glowColor = colorClass.replace('bg-', '').replace('[', '').replace(']', '');

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className={`relative group rounded-2xl p-5 break-inside-avoid mb-6 overflow-hidden transition-all duration-300
                bg-[#1a1f2e]/80 backdrop-blur-md border border-white/5 hover:border-white/10 hover:shadow-2xl hover:-translate-y-1
            `}
            style={{
                boxShadow: isHovered ? `0 0 20px -5px ${glowColor}40` : 'none'
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Colored Accent Line */}
            <div className={`absolute top-0 left-0 w-full h-1 ${colorClass} opacity-80`} />

            {/* Header */}
            <div className="flex justify-between items-start mb-3">
                {note.title && (
                    <h3 className="text-lg font-bold text-white tracking-wide leading-tight pr-8">
                        {note.title}
                    </h3>
                )}
                {/* Actions (Visible on Hover) */}
                <div className={`flex gap-2 transition-opacity duration-200 ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
                    <button
                        onClick={(e) => { e.stopPropagation(); onEdit(note); }}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                    >
                        <Edit2 size={14} />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); onDelete(note.id); }}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-colors"
                    >
                        <Trash2 size={14} />
                    </button>
                </div>
            </div>

            {/* Content */}
            <p className="text-sm text-slate-300 font-medium leading-relaxed mb-6 whitespace-pre-wrap">
                {note.content}
            </p>

            {/* Footer */}
            <div className="flex items-center gap-2 mt-auto pt-4 border-t border-white/5">
                <Clock size={12} className="text-slate-500" />
                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                    {format(new Date(note.date), 'MMM d, yyyy')}
                </span>
            </div>
        </motion.div>
    );
};

export default NoteCard;

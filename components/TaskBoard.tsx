import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, CheckCircle, Circle, Calendar as CalendarIcon, Clock, List, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, isToday, addDays, subDays } from 'date-fns';
import { festivals } from '../data/festivals';

import { Task } from '../types';

interface TaskBoardProps {
    tasks: Task[];
    calendarEvents: Task[];
    onRefresh: () => void;
}

const TaskBoard: React.FC<TaskBoardProps> = ({ tasks, calendarEvents, onRefresh }) => {
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [newTaskDate, setNewTaskDate] = useState(new Date().toISOString().split('T')[0]);
    const [newTaskTime, setNewTaskTime] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [viewMode, setViewMode] = useState<'list' | 'calendar' | 'day'>('day');
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(new Date());
    const todayRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to today when switching to list view
    useEffect(() => {
        if (viewMode === 'list' && todayRef.current) {
            todayRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }, [viewMode]);



    const allItems = [...tasks, ...calendarEvents];

    const addTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTaskTitle) return;
        setIsLoading(true);

        try {
            // 1. Add to Local Tasks
            await fetch('http://localhost:3001/api/tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: newTaskTitle,
                    date: newTaskDate,
                    time: newTaskTime
                })
            });

            // 2. Add to Google Calendar (if time is provided, or even if not - let's default to creating an event)
            // Construct start/end time for Google Calendar
            // If no time, maybe skip or set as all day? For now, let's require time for GCal or default to 9AM if not set?
            // Actually, the user asked to "sync all events... or if i add any events add it in my google calender"

            let startTime = '';
            let endTime = '';

            if (newTaskTime) {
                startTime = `${newTaskDate}T${newTaskTime}:00+05:30`; // Assuming IST based on previous context
                // Default duration 1 hour
                const [hours, minutes] = newTaskTime.split(':').map(Number);
                const endDateObj = new Date(newTaskDate);
                endDateObj.setHours(hours + 1, minutes);
                endTime = format(endDateObj, "yyyy-MM-dd'T'HH:mm:ss") + "+05:30";
            } else {
                // If no time, maybe don't add to GCal or add as all day? 
                // The current backend /api/calendar/create expects startTime/endTime.
                // Let's skip GCal if no time is provided for now to avoid errors, or default to current time?
                // Better: Only add to GCal if time is provided.
            }

            if (startTime && endTime) {
                await fetch('http://localhost:3001/api/calendar/create', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        summary: newTaskTitle,
                        startTime,
                        endTime
                    })
                });
            }

            setNewTaskTitle('');
            onRefresh();
        } catch (err) {
            console.error('Failed to add task:', err);
        } finally {
            setIsLoading(false);
        }
    };

    const toggleTask = async (id: string, currentStatus: boolean, type?: 'task' | 'event') => {
        if (type === 'event') {
            // Toggle Google Event "completion" by changing color
            // Let's say default is undefined/null, and "completed" is colorId '8' (Grey)
            // We need to know the current color to toggle. 
            // For now, let's assume if it's NOT '8', we make it '8'. If it IS '8', we make it default (null).
            const task = calendarEvents.find(t => t.id === id);
            const newColorId = task?.colorId === '8' ? null : '8'; // '8' is usually Graphite/Grey in GCal

            try {
                await fetch(`http://localhost:3001/api/calendar/${id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ colorId: newColorId })
                });
                onRefresh();
            } catch (err) {
                console.error('Failed to toggle google event', err);
            }
            return;
        }

        // Local Task Toggle
        try {
            await fetch(`http://localhost:3001/api/tasks/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ completed: !currentStatus })
            });
            onRefresh();
        } catch (err) {
            console.error('Failed to update task:', err);
        }
    };

    const deleteTask = async (id: string, type?: 'task' | 'event') => {
        if (type === 'event') {
            try {
                await fetch(`http://localhost:3001/api/calendar/${id}`, { method: 'DELETE' });
                onRefresh();
            } catch (err) { console.error('Failed to delete google event', err); }
            return;
        }
        try {
            await fetch(`http://localhost:3001/api/tasks/${id}`, {
                method: 'DELETE'
            });
            onRefresh();
        } catch (err) {
            console.error('Failed to delete task:', err);
        }
    };

    // Calendar Logic
    const renderCalendar = () => {
        const monthStart = startOfMonth(currentMonth);
        const monthEnd = endOfMonth(monthStart);
        const startDate = startOfWeek(monthStart);
        const endDate = endOfWeek(monthEnd);
        const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

        return (
            <div className="flex flex-col h-full">
                {/* Calendar Header */}
                <div className="flex justify-between items-center mb-4 px-2">
                    <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-1 hover:bg-white/10 rounded text-cyan-400">
                        <ChevronLeft size={20} />
                    </button>
                    <h3 className="text-lg font-bold text-cyan-100">
                        {format(currentMonth, 'MMMM yyyy')}
                    </h3>
                    <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-1 hover:bg-white/10 rounded text-cyan-400">
                        <ChevronRight size={20} />
                    </button>
                </div>

                {/* Days Header */}
                <div className="grid grid-cols-7 mb-2 text-center">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                        <div key={day} className="text-xs font-mono text-slate-500 uppercase">{day}</div>
                    ))}
                </div>

                {/* Calendar Grid */}
                <div className="grid grid-cols-7 gap-1 flex-1 overflow-y-auto custom-scrollbar">
                    {calendarDays.map(day => {
                        const dateStr = format(day, 'yyyy-MM-dd');
                        const dayTasks = allItems.filter(t => t.date === dateStr);
                        const dayFestival = festivals.find(f => f.date === dateStr);
                        const isCurrentMonth = isSameMonth(day, monthStart);
                        const isTodayDate = isToday(day);

                        return (
                            <div
                                key={day.toString()}
                                onClick={() => {
                                    setNewTaskDate(dateStr);
                                    setSelectedDate(day);
                                    setViewMode('day');
                                }}
                                className={`min-h-[80px] p-1.5 rounded-xl border flex flex-col gap-1 cursor-pointer transition-all duration-200 group ${isCurrentMonth
                                    ? 'bg-white/[0.02] border-white/[0.05] hover:bg-white/[0.05] hover:border-white/10'
                                    : 'bg-black/20 border-transparent opacity-30'
                                    } ${isTodayDate ? 'ring-1 ring-cyan-500/50 bg-cyan-500/[0.05]' : ''}`}
                            >
                                <span className={`text-xs font-medium ${isTodayDate ? 'text-cyan-400' : 'text-slate-400 group-hover:text-slate-200'}`}>
                                    {format(day, 'd')}
                                </span>

                                {/* Festival Indicator */}
                                {dayFestival && (
                                    <div className="text-[9px] leading-tight bg-purple-900/40 text-purple-200 px-1 py-0.5 rounded border border-purple-500/20 truncate">
                                        {dayFestival.name}
                                    </div>
                                )}

                                {/* Task Indicators */}
                                <div className="flex flex-col gap-0.5 overflow-hidden">
                                    {dayTasks.slice(0, 3).map(task => (
                                        <div key={task.id} className={`h-1.5 rounded-full w-full ${task.type === 'event' ? 'bg-purple-500' : task.completed ? 'bg-slate-600' : 'bg-cyan-500'}`} />
                                    ))}
                                    {dayTasks.length > 3 && (
                                        <div className="text-[8px] text-slate-500 text-center leading-none">+ {dayTasks.length - 3}</div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    // Day View Logic
    const renderDayView = () => {
        const hours = Array.from({ length: 24 }, (_, i) => i);
        const dateStr = format(selectedDate, 'yyyy-MM-dd');
        const dayTasks = allItems.filter(t => t.date === dateStr);
        const dayFestival = festivals.find(f => f.date === dateStr);

        return (
            <div className="flex flex-col h-full">
                {/* Day Header */}
                <div className="flex justify-between items-center mb-4 px-2">
                    <button onClick={() => setSelectedDate(subDays(selectedDate, 1))} className="p-1 hover:bg-white/10 rounded text-cyan-400">
                        <ChevronLeft size={20} />
                    </button>
                    <div className="text-center">
                        <h3 className="text-lg font-bold text-cyan-100">
                            {format(selectedDate, 'EEEE, MMMM d')}
                        </h3>
                        {dayFestival && (
                            <span className="text-xs text-purple-400 font-mono">{dayFestival.name}</span>
                        )}
                    </div>
                    <button onClick={() => setSelectedDate(addDays(selectedDate, 1))} className="p-1 hover:bg-white/10 rounded text-cyan-400">
                        <ChevronRight size={20} />
                    </button>
                </div>

                {/* Time Grid */}
                <div className="flex-1 overflow-y-auto custom-scrollbar relative bg-white/[0.02] rounded-xl border border-white/[0.05]">
                    {hours.map(hour => (
                        <div key={hour} className="flex border-b border-white/[0.05] min-h-[60px] relative group">
                            {/* Time Label */}
                            <div className="w-16 shrink-0 border-r border-white/[0.05] text-[10px] text-slate-500 font-medium p-2 text-right group-hover:text-slate-400 transition-colors">
                                {format(new Date().setHours(hour, 0), 'h a')}
                            </div>

                            {/* Grid Cell */}
                            <div className="flex-1 relative group-hover:bg-white/[0.01] transition-colors">
                                {/* Half-hour line */}
                                <div className="absolute top-1/2 left-0 right-0 border-t border-white/[0.02] w-full" />
                            </div>
                        </div>
                    ))}

                    {/* Events Overlay */}
                    {dayTasks.map(task => {
                        if (!task.time) return null;
                        const [h, m] = task.time.split(':').map(Number);
                        const startMinutes = h * 60 + m;
                        // Default duration 1 hour if no endTime
                        let durationMinutes = 60;
                        if (task.endTime) {
                            const [eh, em] = task.endTime.split(':').map(Number);
                            const endMinutes = eh * 60 + em;
                            durationMinutes = endMinutes - startMinutes;
                        }

                        // Calculate position: 60px per hour = 1px per minute
                        const top = startMinutes;
                        const height = Math.max(durationMinutes, 30); // Min height 30px

                        return (
                            <motion.div
                                layout
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                key={task.id}
                                className={`absolute left-18 right-2 rounded-lg p-2.5 text-xs border backdrop-blur-sm overflow-hidden cursor-pointer hover:z-10 transition-all hover:shadow-lg ${task.type === 'event'
                                    ? (task.colorId === '8'
                                        ? 'bg-slate-800/40 border-slate-700/50 text-slate-400'
                                        : 'bg-purple-500/10 border-purple-500/20 text-purple-200 hover:bg-purple-500/20 hover:border-purple-500/30')
                                    : (task.completed
                                        ? 'bg-slate-800/40 border-slate-700/50 text-slate-400'
                                        : 'bg-cyan-500/10 border-cyan-500/20 text-cyan-200 hover:bg-cyan-500/20 hover:border-cyan-500/30')
                                    }`}
                                style={{ top: `${top}px`, height: `${height}px`, left: '4.5rem' }}
                                onClick={() => toggleTask(task.id, task.completed, task.type)}
                            >
                                <div className="font-semibold truncate flex items-center gap-1.5">
                                    {task.type === 'event' && <CalendarIcon size={10} className="opacity-70" />}
                                    {task.title}
                                </div>
                                <div className="text-[10px] opacity-60 mt-0.5 font-medium">
                                    {task.time} - {task.endTime || format(new Date(new Date().setHours(h + 1, m)), 'HH:mm')}
                                </div>
                            </motion.div>
                        );
                    })}

                    {/* Current Time Line (if today) */}
                    {isToday(selectedDate) && (
                        <div
                            className="absolute left-16 right-0 border-t-2 border-red-500 z-20 pointer-events-none flex items-center"
                            style={{ top: `${new Date().getHours() * 60 + new Date().getMinutes()}px` }}
                        >
                            <div className="w-2 h-2 bg-red-500 rounded-full -ml-1" />
                        </div>
                    )}
                </div>
            </div>
        );
    };

    // Group tasks for List View
    const groupedTasks = allItems.reduce((acc, task) => {
        const date = task.date;
        if (!acc[date]) acc[date] = [];
        acc[date].push(task);
        return acc;
    }, {} as Record<string, Task[]>);

    const sortedDates = Object.keys(groupedTasks).sort();

    return (
        <div className="h-full flex flex-col bg-[#0a0a0a]/90 backdrop-blur-2xl rounded-3xl border border-white/[0.08] overflow-hidden shadow-2xl ring-1 ring-white/5">
            {/* Header */}
            <div className="px-6 py-5 border-b border-white/[0.06] flex justify-between items-center bg-white/[0.02]">
                <div>
                    <h2 className="text-lg font-semibold text-white/90 flex items-center gap-2 tracking-tight">
                        <span className="text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.5)]">⚡</span>
                        Task Memory
                    </h2>
                </div>

                {/* Segmented Control */}
                <div className="flex bg-black/40 rounded-lg p-1 border border-white/[0.08]">
                    {(['list', 'day', 'calendar'] as const).map((mode) => (
                        <button
                            key={mode}
                            onClick={() => setViewMode(mode)}
                            className={`relative px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-300 ${viewMode === mode
                                ? 'text-cyan-100 shadow-sm'
                                : 'text-slate-500 hover:text-slate-300'
                                }`}
                        >
                            {viewMode === mode && (
                                <motion.div
                                    layoutId="viewModeTab"
                                    className="absolute inset-0 bg-white/[0.08] rounded-md border border-white/[0.05]"
                                    initial={false}
                                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                />
                            )}
                            <span className="relative z-10 flex items-center gap-2">
                                {mode === 'list' && <List size={14} />}
                                {mode === 'day' && <Clock size={14} />}
                                {mode === 'calendar' && <CalendarIcon size={14} />}
                                <span className="capitalize">{mode}</span>
                            </span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Add Task Area (Only in List View) */}
            {viewMode === 'list' && (
                <div className="p-4 bg-white/[0.02] border-b border-white/[0.06]">
                    <form onSubmit={addTask} className="flex flex-col gap-3">
                        <div className="relative group">
                            <input
                                type="text"
                                value={newTaskTitle}
                                onChange={(e) => setNewTaskTitle(e.target.value)}
                                placeholder="Add a new task..."
                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/40 focus:bg-black/60 transition-all focus:ring-1 focus:ring-cyan-500/20"
                            />
                            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-2">
                                <button
                                    type="submit"
                                    disabled={!newTaskTitle || isLoading}
                                    className="bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 p-1.5 rounded-lg transition-colors disabled:opacity-0"
                                >
                                    <Plus size={16} />
                                </button>
                            </div>
                        </div>

                        <div className="flex gap-2">
                            <div className="flex items-center gap-2 bg-black/20 border border-white/10 rounded-lg px-3 py-1.5 hover:border-white/20 transition-colors cursor-pointer">
                                <CalendarIcon size={12} className="text-slate-400" />
                                <input
                                    type="date"
                                    value={newTaskDate}
                                    onChange={(e) => setNewTaskDate(e.target.value)}
                                    className="bg-transparent text-xs text-slate-300 focus:outline-none w-24 cursor-pointer"
                                />
                            </div>
                            <div className="flex items-center gap-2 bg-black/20 border border-white/10 rounded-lg px-3 py-1.5 hover:border-white/20 transition-colors cursor-pointer">
                                <Clock size={12} className="text-slate-400" />
                                <input
                                    type="time"
                                    value={newTaskTime}
                                    onChange={(e) => setNewTaskTime(e.target.value)}
                                    className="bg-transparent text-xs text-slate-300 focus:outline-none w-16 cursor-pointer"
                                />
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-6">
                {viewMode === 'calendar' ? renderCalendar() : viewMode === 'day' ? renderDayView() : (
                    sortedDates.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-cyan-500/30 gap-4">
                            <div className="w-16 h-16 rounded-full border-2 border-dashed border-cyan-500/20 flex items-center justify-center">
                                <List size={24} />
                            </div>
                            <p className="text-sm font-mono">NO ACTIVE TASKS</p>
                        </div>
                    ) : (
                        sortedDates.map(date => {
                            const isTodayDate = isToday(new Date(date));
                            return (
                                <div key={date} className="relative" ref={isTodayDate ? todayRef : null}>
                                    <div className={`sticky top-0 z-10 py-2 backdrop-blur-sm mb-2 border-b flex items-center justify-between ${isTodayDate
                                        ? 'bg-cyan-950/80 border-cyan-500/30 shadow-[0_4px_20px_-4px_rgba(6,182,212,0.1)]'
                                        : 'bg-slate-900/95 border-white/5'
                                        }`}>
                                        <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
                                            {new Date(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                                        </h3>
                                        <span className="text-[10px] text-slate-500 font-mono">
                                            {groupedTasks[date].filter(t => !t.completed).length} PENDING
                                        </span>
                                    </div>

                                    <div className="space-y-2">
                                        <AnimatePresence mode='popLayout'>
                                            {groupedTasks[date].map(task => (
                                                <motion.div
                                                    key={task.id}
                                                    layout
                                                    initial={{ opacity: 0, y: 10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, scale: 0.95 }}
                                                    className={`group relative flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 ${task.completed
                                                        ? 'bg-black/20 border-transparent opacity-40'
                                                        : 'bg-white/[0.03] border-white/[0.05] hover:border-white/10 hover:bg-white/[0.06] hover:shadow-lg hover:shadow-black/20'
                                                        }`}
                                                >

                                                    <button
                                                        onClick={() => toggleTask(task.id, task.completed, task.type)}
                                                        className={`shrink-0 transition-all duration-300 ${task.type === 'event'
                                                            ? (task.colorId === '8' ? 'text-slate-500' : 'text-purple-400 hover:text-purple-300 hover:scale-110')
                                                            : (task.completed ? 'text-cyan-500' : 'text-slate-500 hover:text-cyan-400 hover:scale-110')
                                                            }`}
                                                    >
                                                        {task.type === 'event'
                                                            ? (task.colorId === '8' ? <CheckCircle size={20} /> : <CalendarIcon size={20} />)
                                                            : (task.completed ? <CheckCircle size={20} /> : <Circle size={20} />)
                                                        }
                                                    </button>

                                                    <div className="flex-1 min-w-0">
                                                        <p className={`text-sm truncate transition-all font-medium ${(task.completed || (task.type === 'event' && task.colorId === '8'))
                                                            ? 'line-through text-slate-500'
                                                            : 'text-slate-200'
                                                            }`}>
                                                            {task.title}
                                                        </p>
                                                        {task.time && (
                                                            <p className={`text-[10px] font-mono mt-0.5 flex items-center gap-1.5 ${task.type === 'event' ? 'text-purple-400/80' : 'text-cyan-500/60'}`}>
                                                                <Clock size={10} />
                                                                {task.time}
                                                                {task.endTime && ` - ${task.endTime}`}
                                                                {task.type === 'event' && <span className="bg-purple-500/10 px-1 rounded text-[9px]">Kreo</span>}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <button
                                                        onClick={() => deleteTask(task.id, task.type)}
                                                        disabled={task.eventType === 'birthday'}
                                                        className={`opacity-0 group-hover:opacity-100 p-1.5 rounded-lg transition-all ${task.eventType === 'birthday'
                                                            ? 'text-slate-600 cursor-not-allowed'
                                                            : 'text-slate-500 hover:text-red-400 hover:bg-red-500/10'
                                                            }`}
                                                        title={task.eventType === 'birthday' ? "Cannot delete birthday events" : "Delete"}
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </motion.div>
                                            ))}
                                        </AnimatePresence>
                                    </div>
                                </div>
                            );
                        })
                    )
                )}
            </div>
        </div>
    );
};

export default TaskBoard;

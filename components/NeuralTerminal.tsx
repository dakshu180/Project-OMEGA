// =========================================================================================
// ██████╗ ███████╗██████╗ ██████╗ ██████╗ ██╗   ██╗ ██████╗████████╗    
// ██╔══██╗██╔════╝██╔══██╗██╔══██╗██╔══██╗╚██╗ ██╔╝██╔════╝╚══██╔══╝    
// ██████╔╝█████╗  ██████╔╝██████╔╝██████╔╝ ╚████╔╝ ██║        ██║       
// ██╔══██╗██╔══╝  ██╔══██╗██╔══██╗██╔══██╗  ╚██╔╝  ██║        ██║       
// ██║  ██║███████╗██████╔╝██║  ██║██║  ██║   ██║   ╚██████╗   ██║       
// ╚═╝  ╚═╝╚══════╝╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝    ╚═════╝   ╚═╝       
// =========================================================================================
// PROJECT OMEGA: NEURAL TERMINAL UI (ENTERPRISE EDITION v9.5 - ACOUSTIC UPGRADE)
// Architect: Daksh Jain
//
// DIRECTIVES MAINTAINED:
// 1. ABSOLUTE DESIGN RETENTION: Zero alterations to the Tailwind CSS classes.
// 2. ADVANCED KINEMATICS: Drag-and-drop boundary physics preserved.
// 3. [NEW] ACOUSTIC WAKE-WORD: Passive Web Speech API integration. Says "OMEGA" to awake.
// =========================================================================================

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Terminal, Mic, Camera, Send, Cpu, Activity, Zap, MicOff } from 'lucide-react';

// =========================================================================================
// [1] ENTERPRISE TYPE DEFINITIONS & INTERFACES
// =========================================================================================

interface TerminalMessage {
  id: string;
  role: 'user' | 'ai' | 'system';
  text: string;
  timestamp: number;
}

interface TerminalConfig {
  endpoint: string;
  timeoutMs: number;
  maxHistoryRetained: number;
}

const CONFIG: TerminalConfig = {
  endpoint: 'http://127.0.0.1:5005/ask_omega',
  timeoutMs: 15000, 
  maxHistoryRetained: 100, 
};

const SYSTEM_GREETING: TerminalMessage = {
  id: 'sys-init-0',
  role: 'system',
  text: '[ SYSTEM UPLINK ESTABLISHED. AWAITING DIRECTIVES. ]',
  timestamp: Date.now()
};

const AI_GREETING: TerminalMessage = {
  id: 'ai-init-1',
  role: 'ai',
  text: 'Hello, Architect. I am functioning optimally. Telemetry is stable. How can I assist you?',
  timestamp: Date.now()
};

// =========================================================================================
// [2] ADVANCED CUSTOM HOOKS (Command History)
// =========================================================================================

function useCommandHistory() {
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  const addCommandToHistory = useCallback((cmd: string) => {
    if (!cmd.trim()) return;
    setHistory((prev) => {
      const newHistory = [cmd, ...prev.filter((c) => c !== cmd)];
      return newHistory.slice(0, 50);
    });
    setHistoryIndex(-1);
  }, []);

  const getPreviousCommand = useCallback(
    (currentInput: string): string => {
      if (history.length === 0) return currentInput;
      const nextIndex = Math.min(historyIndex + 1, history.length - 1);
      setHistoryIndex(nextIndex);
      return history[nextIndex];
    },
    [history, historyIndex]
  );

  const getNextCommand = useCallback(
    (currentInput: string): string => {
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        return '';
      }
      const prevIndex = historyIndex - 1;
      setHistoryIndex(prevIndex);
      return history[prevIndex];
    },
    [historyIndex, history]
  );

  return { addCommandToHistory, getPreviousCommand, getNextCommand };
}

// =========================================================================================
// [3] MAIN COMPONENT ARCHITECTURE
// =========================================================================================

export default function NeuralTerminal() {
  // --- A. UI STATE MATRICES ---
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [isClosed, setIsClosed] = useState<boolean>(false);
  
  // --- B. INPUT & PROCESSING STATES ---
  const [inputValue, setInputValue] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  
  // --- C. ACOUSTIC WAKE-WORD STATES ---
  const [isAcousticMode, setIsAcousticMode] = useState<boolean>(false);
  const [isAwake, setIsAwake] = useState<boolean>(false); // True when "OMEGA" is heard
  
  // --- D. MEMORY VAULT ---
  const [messages, setMessages] = useState<TerminalMessage[]>([SYSTEM_GREETING, AI_GREETING]);
  
  // --- E. HARDWARE REFS ---
  const terminalRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null); // Speech Recognition Engine

  const { addCommandToHistory, getPreviousCommand, getNextCommand } = useCommandHistory();

  // =====================================================================================
  // [4] ACOUSTIC ENGINE (WEB SPEECH API) - PASSIVE LISTENING
  // =====================================================================================
  useEffect(() => {
    // Check browser compatibility for Speech API
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn("Acoustic Mode not supported in this browser environment.");
      return;
    }

    if (!recognitionRef.current) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const current = event.resultIndex;
        const transcript = event.results[current][0].transcript.toLowerCase();
        
        console.log("[ACOUSTIC SENSOR]:", transcript);

        // Wake Word Detection
        if (transcript.includes('omega')) {
          setIsAwake(true);
          // Play a small futuristic beep here if you want
          
          // Check if command is in the same breath (e.g. "Omega what is the time")
          const commandParts = transcript.split('omega');
          const command = commandParts[commandParts.length - 1].trim();
          
          if (command.length > 2) {
            handleSendMessage(command); // Auto-fire the command
            setTimeout(() => setIsAwake(false), 2000);
          }
        } 
        // If already awake and listening for the command
        else if (isAwake) {
          if (transcript.trim().length > 0) {
            handleSendMessage(transcript.trim());
            setIsAwake(false);
          }
        }
      };

      recognitionRef.current.onend = () => {
        // Auto-restart if acoustic mode is toggled ON (Continuous Passive Listening)
        if (isAcousticMode && recognitionRef.current) {
          try { recognitionRef.current.start(); } catch(e) {}
        }
      };
    }

    // Toggle Engine Power
    if (isAcousticMode) {
      try { recognitionRef.current.start(); } catch(e) {}
      setMessages(prev => [...prev, { id: `sys-${Date.now()}`, role: 'system', text: '[ ACOUSTIC SENSOR ONLINE. SAY "OMEGA" TO INITIATE PROTOCOL. ]', timestamp: Date.now() }]);
    } else {
      setIsAwake(false);
      try { recognitionRef.current.stop(); } catch(e) {}
    }

    return () => {
      try { recognitionRef.current?.stop(); } catch(e) {}
    };
  }, [isAcousticMode, isAwake]); // Ensure handleSendMessage is stable

  // =====================================================================================
  // [5] KINETIC AUTOSCROLL ENGINE
  // =====================================================================================
  useEffect(() => {
    if (!isMinimized && !isClosed) {
      const timeoutId = setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 50);
      return () => clearTimeout(timeoutId);
    }
  }, [messages, isTyping, isMinimized, isClosed, isAwake]);

  // =====================================================================================
  // [6] AUTO-FOCUS PROTOCOL
  // =====================================================================================
  useEffect(() => {
    if (!isMinimized && !isClosed) {
      const focusTimeout = setTimeout(() => inputRef.current?.focus(), 300);
      return () => clearTimeout(focusTimeout);
    }
  }, [isMinimized]);

  // =====================================================================================
  // [7] LOCAL COMMAND PARSER
  // =====================================================================================
  const processLocalCommand = (cmd: string): boolean => {
    const normalizedCmd = cmd.trim().toLowerCase();
    if (normalizedCmd === '/clear' || normalizedCmd === 'clear') {
      setMessages([SYSTEM_GREETING]);
      return true;
    }
    if (normalizedCmd === '/help' || normalizedCmd === 'help') {
      setMessages(prev => [...prev, {
        id: `sys-${Date.now()}`, role: 'system', text: 'AVAILABLE LOCAL COMMANDS:\n/clear - Wipes the matrix\n/help - Displays this module', timestamp: Date.now()
      }]);
      return true;
    }
    return false; 
  };

  // =====================================================================================
  // [8] TITANIUM NETWORK DISPATCHER (Accepts Optional Override Text for Voice)
  // =====================================================================================
  const handleSendMessage = async (overrideText?: string) => {
    const userText = (typeof overrideText === 'string' ? overrideText : inputValue).trim();
    if (!userText || isTyping) return;

    addCommandToHistory(userText);
    setInputValue('');
    setMessages(prev => {
      let updated = [...prev, { id: `usr-${Date.now()}`, role: 'user' as const, text: userText, timestamp: Date.now() }];
      if (updated.length > CONFIG.maxHistoryRetained) updated = updated.slice(updated.length - CONFIG.maxHistoryRetained);
      return updated;
    });

    if (processLocalCommand(userText)) return; 

    setIsTyping(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CONFIG.timeoutMs);

    try {
      const response = await fetch(CONFIG.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ prompt: userText }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      if (!response.ok) throw new Error(`CORE REJECTED: HTTP ${response.status}`);
      const data = await response.json();
      
      setMessages(prev => [...prev, { 
        id: `ai-${Date.now()}`, role: 'ai', text: data.response || "No response generated by core.", timestamp: Date.now()
      }]);

    } catch (error: any) {
      clearTimeout(timeoutId);
      let errorMsg = 'CRITICAL ERROR: NEURAL LINK SEVERED. Verify Python Backend is running on Port 5005.';
      if (error.name === 'AbortError') errorMsg = `TIMEOUT ERROR: Python Core did not respond within ${CONFIG.timeoutMs / 1000} seconds.`;
      
      setMessages(prev => [...prev, { id: `err-${Date.now()}`, role: 'system', text: errorMsg, timestamp: Date.now() }]);
    } finally {
      setIsTyping(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  // =====================================================================================
  // [9] KEYBOARD KINEMATICS
  // =====================================================================================
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSendMessage();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setInputValue(getPreviousCommand(inputValue));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setInputValue(getNextCommand(inputValue));
    }
  };

  if (isClosed) return null;

  return (
    <>
      {/* --- A. FLOATING MINIMIZED ICON --- */}
      <AnimatePresence>
        {isMinimized && (
          <motion.button
            initial={{ scale: 0, opacity: 0, rotate: -90 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0, opacity: 0, rotate: 90 }}
            transition={{ type: "spring", stiffness: 200, damping: 20, delay: 0.2 }}
            onClick={() => setIsMinimized(false)}
            className={`fixed bottom-6 right-6 z-[60] w-14 h-14 bg-slate-900 border-2 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.4)] hover:bg-slate-800 hover:scale-110 hover:shadow-[0_0_30px_rgba(6,182,212,0.6)] group transition-all ${isAwake ? 'border-red-500 shadow-[0_0_30px_rgba(239,68,68,0.8)]' : 'border-cyan-500/50'}`}
            title="Restore OMEGA Terminal"
          >
            <Zap size={24} className={`${isAwake ? 'text-red-400' : 'text-cyan-400'} group-hover:text-cyan-300 animate-pulse`} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* --- B. MAIN DRAGGABLE TERMINAL WINDOW --- */}
      <AnimatePresence>
        {!isMinimized && (
          <motion.div
            ref={terminalRef}
            drag
            dragMomentum={false}
            dragHandle=".drag-bar" 
            dragElastic={0.1}
            initial={{ opacity: 0, scale: 0.1, x: "40vw", y: "40vh", rotate: 20 }}
            animate={{ 
              opacity: 1, scale: 1, x: 0, y: 0, rotate: 0, borderRadius: "1rem",
              transition: { type: "spring", stiffness: 120, damping: 20, mass: 1 } 
            }}
            exit={{ 
              opacity: 0, scale: 0.05, x: "42vw", y: "42vh", rotate: 15, borderRadius: "100%",
              transition: { duration: 0.8, ease: [0.4, 0, 0.2, 1] } 
            }}
            // THE AWAKE GLOW: Changes border to bright Cyan/Red when OMEGA hears its name
            className={`fixed top-[15vh] left-[5%] md:left-[20%] z-[100] w-[90%] md:w-[600px] h-[400px] bg-slate-950/80 backdrop-blur-2xl border-2 rounded-2xl flex flex-col overflow-hidden transition-all duration-300 ${isAwake ? 'border-cyan-400 shadow-[0_0_50px_rgba(6,182,212,0.6)]' : 'border-cyan-500/30 shadow-[0_20px_50px_rgba(0,0,0,0.5),0_0_30px_rgba(6,182,212,0.15)]'}`}
            style={{ originX: 1, originY: 1 }} 
          >
            
            {/* --- WINDOW HEADER --- */}
            <div className="drag-bar cursor-move bg-slate-900/60 border-b border-white/10 px-4 py-3 flex items-center justify-between group">
              <div className="flex gap-2.5 items-center">
                <button onClick={() => setIsClosed(true)} className="w-3 h-3 rounded-full bg-[#ff5f56] hover:bg-[#ff5f56]/80 shadow-[0_0_5px_#ff5f56] transition-colors" title="Close" />
                <button onClick={() => setIsMinimized(true)} className="w-3 h-3 rounded-full bg-[#ffbd2e] hover:bg-[#ffbd2e]/80 shadow-[0_0_5px_#ffbd2e] transition-colors" title="Minimize" />
                <button className="w-3 h-3 rounded-full bg-[#27c93f] hover:bg-[#27c93f]/80 shadow-[0_0_5px_#27c93f] transition-colors" title="Expand" />
              </div>

              <div className="flex items-center gap-3 pointer-events-none">
                <div className="flex items-center gap-2 text-xs font-mono tracking-widest text-cyan-400/80">
                  <Terminal size={14} />
                  <span>{isAwake ? 'OMEGA_LISTENING...' : 'OMEGA_CORTEX_v9.5'}</span>
                </div>
              </div>

              <div className="text-[9px] font-mono text-cyan-500/50 flex gap-3">
                 <span className="flex items-center gap-1"><Cpu size={10}/> 94%</span>
                 <span className="flex items-center gap-1"><Activity size={10}/> 12ms</span>
              </div>
            </div>

            {/* --- CHAT HISTORY AREA --- */}
            <div className="flex-1 p-4 overflow-y-auto custom-scrollbar flex flex-col gap-4">
              {messages.map((msg) => {
                if (msg.role === 'system') {
                  return <div key={msg.id} className={`text-center text-xs font-mono my-2 ${msg.text.includes('ERROR') ? 'text-red-500' : 'text-slate-600'}`}>{msg.text}</div>;
                }
                return (
                  <div key={msg.id} className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`text-[9px] font-mono tracking-wider px-2 ${msg.role === 'user' ? 'text-slate-500' : 'text-cyan-400'}`}>
                      {msg.role === 'user' ? 'ARCHITECT' : 'OMEGA CORE'}
                    </div>
                    <div className={`max-w-[85%] p-3 rounded-2xl text-sm shadow-sm backdrop-blur-sm ${
                      msg.role === 'user' 
                        ? 'bg-slate-800/80 text-white rounded-tr-sm border border-white/10' 
                        : 'bg-cyan-950/30 text-cyan-50 rounded-tl-sm border border-cyan-500/20'
                    }`}>
                      {msg.text}
                    </div>
                  </div>
                );
              })}

              {/* --- TYPING INDICATOR --- */}
              {isTyping && (
                <div className="flex flex-col items-start gap-1">
                  <div className="text-[9px] text-cyan-400 font-mono tracking-wider ml-2">OMEGA CORE</div>
                  <div className="max-w-[80%] bg-cyan-950/30 border border-cyan-500/20 text-cyan-50 p-3 rounded-2xl rounded-tl-sm text-sm shadow-sm backdrop-blur-sm flex gap-1 items-center h-[44px]">
                    <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce"></span>
                    <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                    <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* --- INPUT COMMAND AREA --- */}
            <div className="p-4 border-t border-white/5 bg-slate-900/40 shrink-0">
              <div className={`relative flex items-center bg-slate-950 border rounded-xl overflow-hidden shadow-inner transition-colors duration-300 ${isAwake ? 'border-cyan-400' : 'border-cyan-500/30 focus-within:border-cyan-400/80'}`}>
                <div className="pl-4 pr-2 text-cyan-500 font-mono font-bold text-lg pointer-events-none">λ</div>
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={isAwake ? "LISTENING..." : "ENTER COMMAND..."}
                  className="flex-1 bg-transparent border-none text-cyan-50 text-sm font-mono placeholder-slate-600 focus:outline-none py-3"
                  autoFocus
                  disabled={isTyping}
                  autoComplete="off"
                  spellCheck="false"
                />
                <div className="flex items-center pr-2 gap-1">
                  
                  {/* ACOUSTIC TOGGLE BUTTON */}
                  <button 
                    onClick={() => setIsAcousticMode(!isAcousticMode)} 
                    className={`p-2 transition-colors ${isAcousticMode ? 'text-cyan-400 animate-pulse' : 'text-slate-500 hover:text-cyan-400'}`} 
                    title={isAcousticMode ? "Acoustic Sensor Active (Say 'Omega')" : "Enable Acoustic Sensor"}
                  >
                    {isAcousticMode ? <Mic size={16} /> : <MicOff size={16} />}
                  </button>
                  
                  <button className="p-2 text-slate-500 hover:text-cyan-400 transition-colors" title="Visual Input">
                    <Camera size={16} />
                  </button>
                  
                  <button 
                    onClick={() => handleSendMessage()}
                    disabled={isTyping || (!inputValue.trim() && !isAwake)}
                    className="ml-1 p-2 bg-cyan-500/10 hover:bg-cyan-500/30 disabled:opacity-50 text-cyan-400 rounded-lg transition-colors border border-cyan-500/20"
                  >
                    <Send size={16} />
                  </button>
                </div>
              </div>
            </div>

          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
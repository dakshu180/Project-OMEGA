import React, { useState, useEffect, useRef } from 'react';

interface Message {
  role: 'Architect' | 'OMEGA';
  text: string;
  timestamp: string;
}

export default function NeuralTerminal() {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<Message[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new thoughts appear
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history]);

  const transmitDirective = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;

    const userMessage = input;
    const time = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    setInput('');
    setHistory(prev => [...prev, { role: 'Architect', text: userMessage, timestamp: time }]);
    setIsProcessing(true);

    try {
      const response = await fetch('http://127.0.0.1:5005/ask_omega', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: userMessage }),
      });
      
      const data = await response.json();
      const omegaTime = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
      
      setHistory(prev => [...prev, { role: 'OMEGA', text: data.response, timestamp: omegaTime }]);
    } catch (err) {
      setHistory(prev => [...prev, { role: 'OMEGA', text: "CRITICAL ERROR: NEURAL LINK SEVERED.", timestamp: "00:00:00" }]);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed bottom-10 right-10 w-[500px] h-[600px] flex flex-col group">
      {/* GLOWING HEADER */}
      <div className="bg-cyan-950/80 border-t border-x border-cyan-500/50 p-3 flex justify-between items-center rounded-t-lg backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isProcessing ? 'bg-red-500 animate-ping' : 'bg-cyan-500 shadow-[0_0_10px_#06b6d4]'}`} />
          <span className="text-cyan-400 font-mono text-xs tracking-widest">OMEGA_CORTEX_v2.0</span>
        </div>
        <span className="text-cyan-700 font-mono text-[10px]">UPTIME: {Math.floor(performance.now()/1000)}s</span>
      </div>

      {/* MAIN TERMINAL WINDOW */}
      <div 
        ref={scrollRef}
        className="flex-1 bg-black/90 border-x border-cyan-500/30 overflow-y-auto p-4 font-mono scrollbar-hide space-y-6 shadow-inner"
      >
        {history.length === 0 && (
          <div className="text-cyan-900 text-sm animate-pulse">
            &gt; SYNCING WITH ARCHITECT...<br />
            &gt; ENCRYPTED CHANNEL ESTABLISHED...<br />
            &gt; AWAITING INPUT_
          </div>
        )}

        {history.map((msg, idx) => (
          <div key={idx} className={`flex flex-col ${msg.role === 'Architect' ? 'items-end' : 'items-start'}`}>
            <div className="flex gap-2 mb-1 text-[10px]">
              <span className={msg.role === 'Architect' ? 'text-cyan-600' : 'text-purple-500'}>{msg.role}</span>
              <span className="text-gray-700">{msg.timestamp}</span>
            </div>
            <div className={`max-w-[90%] p-3 rounded-md text-sm leading-relaxed ${
              msg.role === 'Architect' 
                ? 'bg-cyan-950/20 border border-cyan-500/20 text-cyan-100' 
                : 'bg-white/5 border border-white/10 text-white shadow-[0_0_15px_rgba(255,255,255,0.05)]'
            }`}>
              {msg.text}
            </div>
          </div>
        ))}
        {isProcessing && (
          <div className="text-cyan-500 text-xs animate-pulse">OMEGA IS THINKING...</div>
        )}
      </div>

      {/* INPUT FIELD */}
      <form onSubmit={transmitDirective} className="bg-black border border-cyan-500/50 rounded-b-lg overflow-hidden flex shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
        <div className="bg-cyan-500/10 px-3 flex items-center text-cyan-500 font-bold border-r border-cyan-500/30">
          &lambda;
        </div>
        <input 
          autoFocus
          className="flex-1 bg-transparent p-4 text-cyan-100 font-mono text-sm outline-none placeholder-cyan-900"
          placeholder="ENTER COMMAND..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button 
          type="submit"
          className="bg-cyan-500/10 px-6 text-cyan-500 hover:bg-cyan-500 hover:text-black transition-all font-mono text-xs uppercase tracking-tighter border-l border-cyan-500/30"
        >
          EXECUTE
        </button>
      </form>
    </div>
  );
}
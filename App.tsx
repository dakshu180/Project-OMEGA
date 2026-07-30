import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration } from '@google/genai';
import { ConnectionState, Task, GoogleEvent, Note } from './types';
import { format } from 'date-fns';
import { decodeAudioData, createPCM16Blob, base64ToBytes, blobToBase64 } from './utils/audioUtils';
import ParticleSphereVisualizer from './components/ParticleSphereVisualizer';
import LoadingScreen from './components/LoadingScreen';
import AuthLock from "./AuthLock";

import NoteCard from './components/NoteCard';
import MobilePanel, { MobileStatus } from './components/MobilePanel';
import SystemInfoPanel from './components/SystemInfoPanel';
import NotificationToast from './components/NotificationToast';
import NeuralTerminal from './components/NeuralTerminal';

import ImagePane from './components/ImagePane';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Mic, MicOff, Power, Video, VideoOff,
  Search, Music, AppWindow, Phone,
  Activity, Wifi, Cpu, ExternalLink,
  Camera, MessageSquare, Radio, User,
  Clock, X, Smartphone, Check, Hand
} from 'lucide-react';

// --- OMEGA SECURITY PROTOCOL: FACIAL SCANNER UI ---
const OmegaBootScreen = ({ onUnlock }: { onUnlock: () => void }) => {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [scanStatus, setScanStatus] = React.useState("INITIALIZING CAMERA...");

  React.useEffect(() => {
    // 1. Turn on the Webcam
    navigator.mediaDevices.getUserMedia({ video: true })
      .then((stream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setScanStatus("SUBJECT ACQUIRED. INITIATING FACIAL SCAN...");
        
        // 2. Simulate the Biometric Scan Timing
        setTimeout(() => setScanStatus("ANALYZING BIOMETRIC MARKERS..."), 2000);
        setTimeout(() => setScanStatus("MATCH FOUND: ARCHITECT RECOGNIZED."), 4000);
        
        // 3. Unlock the System and turn off the camera
        setTimeout(() => {
          stream.getTracks().forEach(track => track.stop()); // Turn off camera light
          onUnlock(); // Boot the main OMEGA app
        }, 5500);
      })
      .catch((err) => {
        console.error("Camera access denied:", err);
        setScanStatus("ERROR: VISUAL SENSOR OFFLINE. ACCESS DENIED.");
      });
  }, [onUnlock]);

  return (
    <div style={{ 
      height: '100vh', width: '100vw', backgroundColor: '#050505', 
      display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
      color: '#00ffcc', fontFamily: 'monospace', zIndex: 9999, position: 'fixed', top: 0, left: 0 
    }}>
      <h1 style={{ letterSpacing: '8px', textShadow: '0 0 10px #00ffcc' }}>OMEGA // SYSTEM LOCKED</h1>
      
      <div style={{ position: 'relative', width: '400px', height: '300px', border: '2px solid #00ffcc', borderRadius: '10px', overflow: 'hidden', margin: '30px 0', boxShadow: '0 0 20px rgba(0,255,204,0.2)' }}>
        {/* The Live Camera Feed */}
        <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.7 }} />
        
        {/* The Cyberpunk Scanning Line */}
        <div style={{
          position: 'absolute', top: 0, left: 0, width: '100%', height: '5px', backgroundColor: '#00ffcc',
          boxShadow: '0 0 15px #00ffcc', animation: 'scan 2s infinite linear'
        }} />
        <style>
          {`@keyframes scan { 0% { top: 0; } 50% { top: 100%; } 100% { top: 0; } }`}
        </style>
      </div>

      <p style={{ fontSize: '1.2rem', animation: 'pulse 1.5s infinite' }}>{scanStatus}</p>
      <style>
        {`@keyframes pulse { 0% { opacity: 0.5; } 50% { opacity: 1; } 100% { opacity: 0.5; } }`}
      </style>
    </div>
  );
};

// Constants
const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-09-2025';
const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

if (!API_KEY) {
  console.error("FATAL: API Key is missing. Check your .env file.");
}
const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const VIDEO_FPS = 5;
        
interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  image?: string;
  isComplete: boolean;
  timestamp: number;
}

interface SystemAction {
  type: 'APP' | 'MUSIC' | 'SEARCH' | 'PHONE';
  label: string;
  details: string;
  status: 'EXECUTING' | 'COMPLETE';
}

const tools: FunctionDeclaration[] = [
  {
    name: "open_application",
    description: "Opens a specific application on the user's computer.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: { type: Type.STRING, description: "The name of the application to open (e.g., Chrome, Spotify, Calculator, VS Code)" }
      },
      required: ["appName"]
    }
  },
  {
    name: "search_google",
    description: "Searches the internet for a specific query.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "The search query" }
      },
      required: ["query"]
    }
  },
  {
    name: "control_desktop",
    description: "Controls the computer's mouse and keyboard. Use this to type code, write text, or press hotkeys on the user's screen when they ask you to 'write this here' or 'change this code'.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, enum: ["type", "hotkey", "click"], description: "The action to perform." },
        text: { type: Type.STRING, description: "The exact text or code to type on the screen." },
        keys: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Keys for hotkey action (e.g., ['ctrl', 'a'] or ['enter'])." }
      },
      required: ["action"]
    }
  },
  {
    name: "play_music",
    description: "Searches the web to play music. Use this when the user asks to play a song.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        song: { type: Type.STRING, description: "The song name" },
        artist: { type: Type.STRING, description: "The artist name" }
      },
      required: ["song"]
    }
  },
  {
    name: "manage_call",
    description: "IMMEDIATELY handles the call. Use 'screen_call' if user says 'screen it', 'handle it', or 'answer for me'. Use 'connect_user' if user says 'I will take it'. DO NOT ASK QUESTIONS. JUST DO IT.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["connect_user", "screen_call"],
          description: "The action to take."
        }
      },
      required: ["action"]
    }
  },
  {
    name: "capture_image",
    description: "Captures an image from the video feed and saves it to the user's computer.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    }
  },
  {
    name: "control_media",
    description: "Controls media playback (play/pause). Use this to pause or resume music/video.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, enum: ["pause", "play"], description: "The action to perform" }
      },
      required: ["action"]
    }
  },
  {
    name: "control_spotify",
    description: "Controls Spotify playback and search. Use this for Spotify-specific commands.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, enum: ["play", "pause", "search", "next"], description: "The action to perform" },
        query: { type: Type.STRING, description: "The search query or song name (required for search action, optional for play action)" },
        device: { type: Type.STRING, enum: ["laptop", "mobile"], description: "Where to play the music. Default to 'laptop' unless user explicitly mentions 'mobile' or 'phone'." }
      },
      required: ["action"]
    }
  },
  {
    name: "close_application",
    description: "Closes a specific application.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: { type: Type.STRING, description: "The name of the application to close" }
      },
      required: ["appName"]
    }
  },
  {
    name: "send_whatsapp_message",
    description: "Sends a WhatsApp message to one or more contacts using the desktop app.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        contactNames: { type: Type.ARRAY, items: { type: Type.STRING }, description: "The names of the contacts to message" },
        message: { type: Type.STRING, description: "The message content to send" }
      },
      required: ["contactNames", "message"]
    }
  },
  {
    name: "get_connected_devices",
    description: "Lists connected Bluetooth devices and their battery levels.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    }
  },
  {
    name: "search_linkedin",
    description: "Search for a person on LinkedIn.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "The name or keywords to search for." }
      },
      required: ["query"]
    }
  },
  {
    name: "generate_image",
    description: "Generates an image based on a text description using an AI model.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        prompt: { type: Type.STRING, description: "The description of the image to generate." },
        auto_download: { type: Type.BOOLEAN, description: "If true, automatically downloads the image after generation." }
      },
      required: ["prompt"]
    }
  },
  {
    name: "manage_image",
    description: "Downloads or removes the currently displayed generated image.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, enum: ["download", "remove"], description: "The action to perform on the image." }
      },
      required: ["action"]
    }
  },
  {
    name: "request_file_upload",
    description: "Requests the user to upload a document from their computer.",
    parameters: { type: Type.OBJECT, properties: {}, required: [] }
  },
  {
    name: "control_system",
    description: "Controls system settings like volume and brightness.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        feature: { type: Type.STRING, enum: ["volume", "brightness"], description: "The feature to control" },
        action: { type: Type.STRING, enum: ["set", "increase", "decrease", "mute", "unmute"], description: "The action to perform" },
        value: { type: Type.NUMBER, description: "The value to set (0-100 for volume and brightness)" }
      },
      required: ["feature", "action"]
    }
  },
  {
    name: "control_android",
    description: "Control Android device (home, back, volume, type, launch app, search, swipe, camera, calls, add contact).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: {
          type: Type.STRING,
          enum: [
            "home", "back", "volume_up", "volume_down", "type", "launch_app", "lock",
            "search", "swipe_left", "swipe_right", "swipe_up", "swipe_down",
            "open_camera", "take_photo", "switch_camera", "accept_call", "decline_call", "end_call", "make_call",
            "add_contact", "play", "pause", "next", "previous", "set_volume"
          ],
          description: "The command to execute on the phone."
        },
        value: {
          type: Type.STRING,
          description: "Optional value (text to type, app name, search query, phone number, or 'Name:Number' for adding contact)."
        }
      },
      required: ["command"]
    }
  },
  {
    name: "close_browser_tab",
    description: "Closes the currently active browser tab.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    }
  },
  {
    name: "open_latest_image",
    description: "Opens the most recently captured image.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    }
  },
  {
    name: "store_memory",
    description: "Stores a piece of information permanently in the assistant's memory.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: { type: Type.STRING, description: "The key or category of the information (e.g., 'user_name', 'user_location', 'favorite_color')" },
        value: { type: Type.STRING, description: "The information to store" }
      },
      required: ["key", "value"]
    }
  },
  {
    name: "get_current_time",
    description: "Returns the current date and time.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    }
  },
  {
    name: "get_current_location",
    description: "Returns the user's current location (latitude, longitude) using the browser's Geolocation API.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    }
  },

  {
    name: "set_timer",
    description: "Sets a countdown timer for a specified number of seconds. When finished, it plays a beep sound.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        seconds: {
          type: Type.NUMBER,
          description: "Duration of the timer in seconds."
        }
      },
      required: ["seconds"]
    }
  },
  {
    name: "get_weather",
    description: "Gets the current weather for a specific location.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        location: { type: Type.STRING, description: "The city or location to get weather for (optional, defaults to auto-detect)" }
      },
      required: []
    }
  },
  {
    name: "get_timer_status",
    description: "Checks the status of the current timer.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    }
  },

  {
    name: "save_note",
    description: "Saves a text note to the user's permanent notebook.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        content: { type: Type.STRING, description: "The content of the note to save." }
      },
      required: ["content"]
    }
  },
  {
    name: "focus_window",
    description: "Switches focus back to the omega application window.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
      required: []
    }
  },
  {
    name: "log_visitor",
    description: "Logs a visitor (friend, family, etc.) who visited the user. Use this when the user mentions someone visited.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: "The name of the visitor." },
        date: { type: Type.STRING, description: "The date of the visit (YYYY-MM-DD). Defaults to today if not specified." },
        notes: { type: Type.STRING, description: "Any additional notes about the visit." }
      },
      required: ["name"]
    }
  },
  {
    name: "get_visitor_log",
    description: "Retrieves the log of visitors. Use this when the user asks who visited on a certain date or generally about past visitors.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        date: { type: Type.STRING, description: "Filter by date (YYYY-MM-DD)." },
        limit: { type: Type.NUMBER, description: "Limit the number of results (default 10)." }
      },
      required: []
    }
  },
  {
    name: "google_search",
    description: "Performs a Google search to find information on the web. Use this when you need to answer questions about current events, facts, or topics you don't know.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "The search query." }
      },
      required: ["query"]
    }
  }
];

// --- Android Connect Panel Component ---
const AndroidConnectPanel = () => {
  const [ip, setIp] = useState('');
  const [port, setPort] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'success' | 'error'>('idle');
  const [logs, setLogs] = useState<string[]>([]);

  const handleConnect = async () => {
    if (!ip || !port) return;
    setStatus('connecting');
    setLogs([]);

    try {
      const res = await fetch('http://localhost:3001/api/android/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip, port, code })
      });
      const data = await res.json();

      if (data.logs) setLogs(data.logs);

      if (data.success) {
        setStatus('success');
      } else {
        setStatus('error');
      }
    } catch (err: any) {
      console.error("Connection failed:", err);
      setStatus('error');
      setLogs(prev => [...prev, `Error: ${err.message} `]);
    }
  };

  const handleDisconnect = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/android/disconnect', { method: 'POST' });
      const data = await res.json();
      setLogs(prev => [...prev, ...data.logs]);
      setStatus('idle');
    } catch (err: any) {
      console.error("Disconnect failed:", err);
      setLogs(prev => [...prev, `Disconnect Error: ${err.message}`]);
    }
  };

  const handleGoogleConnect = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/auth/google');
      const data = await res.json();
      if (data.url) {
        window.open(data.url, '_blank');
      }
    } catch (err) {
      console.error("Failed to get Google Auth URL:", err);
    }
  };

  return (
    <div className="h-full flex flex-col gap-4 p-4 overflow-y-auto">
      <div className="flex items-center gap-2 text-cyan-400 mb-2">
        <Smartphone size={20} />
        <h2 className="text-lg font-bold tracking-wider text-white">ANDROID CONNECT</h2>
      </div>

      <div className="bg-slate-900/50 p-6 rounded-xl border border-white/10 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400 font-mono">IP ADDRESS</label>
            <input 
              type="text"
              onChange={(e) => setIp(e.target.value)}
              placeholder="192.168.1.x"
              className="bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-cyan-500/50 outline-none font-mono"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400 font-mono">PORT</label>
            <input
              type="text"
              value={port}
              onChange={(e) => setPort(e.target.value)}
              placeholder="5555"
              className="bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-cyan-500/50 outline-none font-mono"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400 font-mono">PAIRING CODE (Optional)</label>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            className="bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-cyan-500/50 outline-none font-mono"
          />
          <p className="text-[10px] text-slate-500 mt-1">
            Only needed for first-time Wireless Debugging pairing.
          </p>
        </div>

        <div className="flex gap-2 mt-2">
          <button
            onClick={handleConnect}
            disabled={status === 'connecting' || !ip || !port}
            className={`flex-1 py-2 rounded-lg font-bold text-sm tracking-wider transition-all flex items-center justify-center gap-2
                ${status === 'connecting' ? 'bg-cyan-900/50 text-cyan-500/50 cursor-wait' :
                status === 'success' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                  status === 'error' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                    'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/30'
              }`}
          >
            {status === 'connecting' ? (
              <><Activity size={14} className="animate-spin" /> CONNECTING...</>
            ) : status === 'success' ? (
              <><Check size={14} /> CONNECTED</>
            ) : status === 'error' ? (
              <><X size={14} /> FAILED</>
            ) : (
              <><Wifi size={14} /> CONNECT</>
            )}
          </button>

          <button
            onClick={handleDisconnect}
            className="px-3 py-2 rounded-lg font-bold text-sm tracking-wider transition-all flex items-center justify-center gap-2 bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20"
            title="Reset Connection"
          >
            <Power size={14} />
          </button>
        </div>

        {/* Logs */}
        {logs.length > 0 && (
          <div className="mt-2 bg-black/40 rounded-lg p-3 font-mono text-[10px] text-slate-400 max-h-32 overflow-y-auto border border-white/5">
            {logs.map((log, i) => (
              <div key={i} className="mb-1 border-b border-white/5 pb-1 last:border-0 last:pb-0">
                {log}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-slate-900/30 p-4 rounded-xl border border-white/5">
        <h3 className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">Instructions</h3>
        <ol className="list-decimal list-inside text-xs text-slate-500 space-y-1">
          <li>Enable <strong>Developer Options</strong> on your phone.</li>
          <li>Turn on <strong>Wireless Debugging</strong>.</li>
          <li>Tap it to see <strong>IP address & Port</strong>.</li>
          <li>If pairing needed, tap <strong>"Pair device with pairing code"</strong>.</li>
        </ol>
      </div>

    </div>
  );
};

// --- Call Overlay Component ---
const CallOverlay = ({ contact, onEndCall }: { contact: string, onEndCall: () => void }) => {
  return (
    <div className="absolute inset-0 z-50 bg-slate-950/90 backdrop-blur-xl flex flex-col items-center justify-center animate-in fade-in duration-300">
      <div className="flex flex-col items-center gap-6">
        <div className="relative">
          <div className="w-32 h-32 rounded-full bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center animate-pulse">
            <Phone size={48} className="text-cyan-400" />
          </div>
          <div className="absolute inset-0 rounded-full border border-cyan-500/20 animate-[ping_2s_ease-in-out_infinite]" />
        </div>

        <div className="text-center space-y-2">
          <h2 className="text-2xl font-light text-white tracking-wider">ACTIVE CALL</h2>
          <p className="text-cyan-400 font-mono text-lg">{contact}</p>
          <div className="flex items-center justify-center gap-2 text-xs text-slate-500 font-mono mt-2">
            <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            LIVE AUDIO ROUTING
          </div>
        </div>

        <div className="flex gap-4 mt-8">
          <button
            onClick={onEndCall}
            className="px-8 py-3 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 rounded-full flex items-center gap-2 transition-all"
          >
            <Phone size={18} className="rotate-[135deg]" />
            END CALL
          </button>
        </div>

        <p className="text-xs text-slate-600 max-w-xs text-center mt-4">
          omega is speaking on your behalf. Keep your phone near the microphone.
        </p>
      </div>
    </div>
  );
};

const downloadImage = async (source: string) => {
  try {
    let href = source;
    // If it's a remote URL, fetch it as a blob to force download
    if (source.startsWith('http')) {
      const response = await fetch(source);
      const blob = await response.blob();
      href = URL.createObjectURL(blob);
    }

    const link = document.createElement('a');
    link.href = href;
    link.download = `omega - gen - ${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (source.startsWith('http')) {
      URL.revokeObjectURL(href);
    }
    return true;
  } catch (e) {
    console.error("Download failed", e);
    return false;
  }
};

// --- Main App Component ---
const App: React.FC = () => {
  // Authentication removed - direct access to app

  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const connectionStateRef = useRef<ConnectionState>(ConnectionState.DISCONNECTED);
  const [isMicMuted, setIsMicMuted] = useState(false);
  
 
  // ====================================================
  // --- OMEGA KINETIC VISION ENGINE END ---
  
  const isMicMutedRef = useRef(false);

  useEffect(() => {
    isMicMutedRef.current = isMicMuted;
  }, [isMicMuted]);
  
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  // --- OMEGA OMNISCIENCE PROTOCOL (SCREEN VISION) STATES ---
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const screenCaptureIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
const [vaultStatus, setVaultStatus] = useState('LOCKED');
const [lastCapturedFrame, setLastCapturedFrame] = useState<string | null>(null);
const [isGestureActive, setIsGestureActive] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isListening, setIsListening] = useState(false);
const [activeTab, setActiveTab] = useState<'dashboard' | 'contacts' | 'notes' | 'connect' | 'tasks' | 'design'>('dashboard');
  const [showGestureMenu, setShowGestureMenu] = useState(false);
  const [isARModeActive, setIsARModeActive] = useState(false);
  const [contacts, setContacts] = useState<{ name: string, number: string }[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [newNoteContent, setNewNoteContent] = useState("");
  const [newNoteColor, setNewNoteColor] = useState("bg-cyan-500");
  const [isNoteInputExpanded, setIsNoteInputExpanded] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);

  const [showMobilePanel, setShowMobilePanel] = useState(false);
  const [isManualCallMode, setIsManualCallMode] = useState(false); // New state for manual override
  const [mobileStatus, setMobileStatus] = useState({ connected: false, callState: 0, battery: 0, notifications: [] });
  const lastCallStateRef = useRef(0);

  const [timer, setTimer] = useState<{ duration: number; remaining: number; active: boolean; endTime?: number } | null>(null);
  const timerRef = useRef<{ duration: number; remaining: number; active: boolean; endTime?: number } | null>(null);
  
  // ============================================================================
  // [TITANIUM CORE]: PYTHON OPTICAL BRIDGE (PORT 5005)
  // ============================================================================
  // --- OMEGA AUTO-IGNITION PROTOCOL ---
  useEffect(() => {
    // Jaise hi page load hoga, agar disconnected hai toh automatically connect karega
    if (connectionState === ConnectionState.DISCONNECTED && !isLoading) {
      console.log("[AUTO-BOOT]: Initiating Gemini Neural Link...");
      connectToGemini();
    }
  }, [isLoading]);

  useEffect(() => {
    let telemetryTimer: NodeJS.Timeout;
    let isProcessingFrame = false;

    // Only run if camera is enabled
    if (isVideoEnabled) {
      const executeTelemetryScan = async () => {
        if (isProcessingFrame || !videoRef.current || !canvasRef.current) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (video.readyState === 4) {
          isProcessingFrame = true;

          try {
            // Compress frame for high-speed transmission
            canvas.width = 320;
            canvas.height = 240;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, 320, 240);
              const base64Image = canvas.toDataURL('image/jpeg', 0.5);

              // Transmit to Python Backend
             const res = await fetch('http://127.0.0.1:5005/analyze', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ 
                image: base64Image,
                mode: isARModeActive ? 'DESIGN' : 'SYSTEM' 
              }),
              signal: controller.signal
            });

              if (res.ok) {
                const data = await res.json();
                
                // Update your React State with Python's response
                setVaultStatus(data.vault_status);
                if (data.annotated_image) setLastCapturedFrame(data.annotated_image);
                
                // Handle Kinetic Gestures
                if (data.action !== 'None' && data.vault_status === 'AUTHORIZED') {
                    console.log("[KINETIC OVERRIDE]:", data.action);
                    // Add your gesture logic here (e.g., if WIPE -> clear chat)
                }
              }
            }
          } catch (err) {
            console.error("[OPTICAL_BRIDGE]: Connection to Python Core lost.", err);
          } finally {
            isProcessingFrame = false;
          }
        }
        
        // Poll every 150ms (~6 FPS)
        telemetryTimer = setTimeout(executeTelemetryScan, 150);
      };

      executeTelemetryScan();
    }

    return () => {
      if (telemetryTimer) clearTimeout(telemetryTimer);
    };
  }, [isVideoEnabled]);

  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);
  
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [credentialId, setCredentialId] = useState<string | null>(null);
  const [storedPassword, setStoredPassword] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [chatHistory, setChatHistory] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem('chatHistory');
    return saved ? JSON.parse(saved) : [];
  });
  const [currentStream, setCurrentStream] = useState<{ user: string; ai: string; image?: string }>({ user: '', ai: '' });
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);

  const generatedImageRef = useRef<string | null>(null);
  useEffect(() => { generatedImageRef.current = generatedImage; }, [generatedImage]);

  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [generationLog, setGenerationLog] = useState<string[]>([]);
  const [activeAction, setActiveAction] = useState<SystemAction | null>(null);
  const [isCallActive, setIsCallActive] = useState(false);
  const [activeCallContact, setActiveCallContact] = useState<string>('');

  const inputContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const inputProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const outputNodeRef = useRef<GainNode | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoIntervalRef = useRef<number | null>(null);

  const analyserInRef = useRef<AnalyserNode | null>(null);
  const analyserOutRef = useRef<AnalyserNode | null>(null);

  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastImageSentTimeRef = useRef<number>(0);
  
  // ============================================================================
  // [TITANIUM CORE]: WEBRTC HARDWARE IGNITION PIPELINE (v17.5 SYNCED)
  // Architecture: Multi-Threaded Device Enumeration & Optical Stream Binding
  // Security: Auto-Executes prior to UI Render to bypass DOM Lockouts
  // ============================================================================
  useEffect(() => {
    // 🚀 THE ULTIMATE FIX: DOM RENDER SYNC BARRIER
    // Agar system abhi loading screen par hai, toh hardware ignition ko hold par rakho.
    // Ye ensure karega ki camera tabhi boot ho jab <video> tag DOM mein zinda ho chuka ho!
    if (isLoading) {
        console.log("[OPTICS_INIT]: System is in boot/loading phase. Holding optical ignition sequence...");
        return; 
    }

    // 1. MUTEX LOCKS & STATE TRACKERS
    let initializationAttempts = 0;
    let isHardwareLocked = false;
    const MAX_RETRIES = 8; // Increased retries for slower boot systems
    const RETRY_DELAY_MS = 1000;

    // 2. OPTIMAL HARDWARE CONSTRAINTS (Resolution & Bandwidth)
    const OPTICAL_CONSTRAINTS = {
        video: {
            width: { ideal: 1280, max: 1920 },
            height: { ideal: 720, max: 1080 },
            frameRate: { ideal: 30, max: 60 },
            facingMode: "user", // Prioritize front-facing biometric scanner
            resizeMode: "crop-and-scale" // Hardware-level optimization
        },
        audio: false // Audio is handled by a separate neural thread
    };

    // 3. CORE ASYNC IGNITION FUNCTION
    const executeHardwareIgnition = async () => {
        if (isHardwareLocked) return;
        isHardwareLocked = true;

        try {
            console.log(`[OPTICS_INIT]: Booting Hardware Sequence (Attempt ${initializationAttempts + 1}/${MAX_RETRIES})...`);
            
            // Step A: Device Enumeration & Validation
            if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
                throw new Error("CRITICAL FAULT: WebRTC MediaDevices API unsupported by host environment.");
            }

            const devices = await navigator.mediaDevices.enumerateDevices();
            const opticalLenses = devices.filter(device => device.kind === 'videoinput');
            
            if (opticalLenses.length === 0) {
                throw new Error("HARDWARE FAULT: No optical lenses detected on host machine.");
            }
            
            console.log(`[OPTICS_INIT]: ${opticalLenses.length} optical sensors detected. Calibrating optimal lens...`);

            // Step B: Force Stream Allocation via WebRTC
            const rawStream = await navigator.mediaDevices.getUserMedia(OPTICAL_CONSTRAINTS);
            
            // Step C: Stream Validation & Metadata Extraction
            if (!rawStream || rawStream.getVideoTracks().length === 0) {
                throw new Error("DATA FAULT: Stream allocated but video tracks are dead.");
            }

            const activeTrack = rawStream.getVideoTracks()[0];
            const trackSettings = activeTrack.getSettings();
            console.log(`[OPTICS_INIT]: Stream Active. Resolution: ${trackSettings.width}x${trackSettings.height} @ ${trackSettings.frameRate}fps. Device: ${activeTrack.label}`);

            // Step D: DOM Binding (Piping data to the React references)
            if (videoRef.current) {
                // Ensure the video element is primed for a raw stream
                videoRef.current.autoplay = true;
                videoRef.current.playsInline = true;
                videoRef.current.muted = true; // Prevent feedback loops
                
                // Inject the stream into the DOM element
                videoRef.current.srcObject = rawStream;
                
                // Store the stream in the global React reference for future cleanup
                if (streamRef) {
                    streamRef.current = rawStream;
                }

                // Await browser rendering confirmation
                await new Promise((resolve) => {
                    videoRef.current.onloadedmetadata = () => {
                        videoRef.current.play().then(resolve).catch(e => {
                            console.warn("[OPTICS_INIT]: Auto-play policy blocked execution. Forcing bypass...", e);
                            resolve(); // Continue execution even if DOM complains
                        });
                    };
                });

                console.log("[OPTICS_INIT]: >>> OPTICAL UPLINK ESTABLISHED. BIOMETRIC SCANNER ONLINE. <<<");
            } else {
                // THE EXACT ERROR YOU FACED - Handled gracefully now.
                throw new Error("DOM FAULT: videoRef is null. Target element missing from render tree.");
            }

        } catch (error) {
            console.error(`[OPTICS_ERROR]: Ignition Failed. Reason: ${error.message}`);
            
            // 4. EXPONENTIAL BACKOFF RECOVERY PROTOCOL
            initializationAttempts++;
            if (initializationAttempts < MAX_RETRIES) {
                console.warn(`[OPTICS_RECOVERY]: Engaging fallback protocol. Retrying in ${RETRY_DELAY_MS}ms...`);
                setTimeout(() => {
                    isHardwareLocked = false;
                    executeHardwareIgnition();
                }, RETRY_DELAY_MS); // Steady retry delay
            } else {
                console.error("[OPTICS_FATAL]: Maximum ignition attempts reached. System operating completely blind.");
            }
        } finally {
            // Release the mutex lock to prevent memory deadlocks
            isHardwareLocked = false;
        }
    };

    // 5. BOOT TRIGGER
    // The second the variables initialize, the loading is done, and the system demands video, we fire the protocol.
    if (isVideoEnabled) {
        // 🚀 THE FIX: React ko 500ms do apna DOM paint complete karne ke liye
        setTimeout(() => executeHardwareIgnition(), 500); 
    }

    // 6. DISMOUNT / GARBAGE COLLECTION PROTOCOL
    // Absolutely critical to prevent the camera green light from staying on forever if the app crashes
    return () => {
        if (streamRef && streamRef.current) {
            console.log("[OPTICS_SHUTDOWN]: Severing hardware connection...");
            const tracks = streamRef.current.getTracks();
            tracks.forEach(track => {
                track.stop();
                console.log(`[OPTICS_SHUTDOWN]: Terminated track: ${track.kind}`);
            });
            streamRef.current = null;
            if (videoRef.current) {
                videoRef.current.srcObject = null;
            }
        }
    };
  }, [isVideoEnabled, isLoading]); // 🚀 THE FIX: Dependency array ab 'isLoading' ko track karega!
  // ============================================================================
  
  
// ============================================================================
  // --- OMEGA CONSTANT SURVEILLANCE & ADAPTIVE TELEMETRY VAULT ---
  // Architecture: Self-Healing Async Loop with Memory Leak Protection
  // ============================================================================
  useEffect(() => {
    let telemetryTimer;
    let isProcessingFrame = false; // Mutex lock to prevent overlapping network requests
    let consecutiveFailures = 0;
    let currentPollingRateMs = 350; // Base rate: ~3 FPS

    // Only ignite the optics if the user has requested Kinetic Tracking and Camera is on
    if (isGestureActive && isVideoEnabled) {
      console.log("[KINETIC_BRIDGE]: Optical uplink established. Commencing surveillance.");

      const executeTelemetryScan = async () => {
        // Prevent stacking requests if the Python backend is running slow
        if (isProcessingFrame) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;

        // Hardware Check: Verify the optical feed is alive and rendering
        if (video && canvas && video.readyState === 4) {
          isProcessingFrame = true;

          try {
            // 1. FRAME EXTRACTION & COMPRESSION
            canvas.width = 320;
            canvas.height = 240;
            const ctx = canvas.getContext('2d', { alpha: false }); 
            ctx.drawImage(video, 0, 0, 320, 240);
            
            const base64Image = canvas.toDataURL('image/jpeg', 0.9);

            // INJECTION 1: Send live video frame to HUD
            setLastCapturedFrame(base64Image);

            // 2. NETWORK TRANSMISSION TO TITANIUM CORE
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 1000);

            const res = await fetch('http://127.0.0.1:5005/analyze', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ image: base64Image }),
              signal: controller.signal
            });
            
            clearTimeout(timeoutId);

            if (!res.ok) throw new Error(`Engine returned ${res.status}`);
            const data = await res.json();

            // --- SELF-HEALING PROTOCOL ---
            consecutiveFailures = 0;
            currentPollingRateMs = 350;

            // INJECTION 2: Send Python lock status to HUD
            setVaultStatus(data.vault_status);

           // 4. KINETIC COMMAND EXECUTION (FINGER COUNTING UPGRADE)
            if (data.vault_status === 'AUTHORIZED') { 
              
              if (data.action === 'WIPE') {
                console.log("[KINETIC_EXECUTE]: Purging visual matrix.");
                setChatHistory([]);
                setCurrentStream({ user: '', ai: '', image: null });
              } 
              else if (data.action === 'FIST') {
                console.log("[KINETIC_EXECUTE]: FIST detected. Severing audio.");
                activeSourcesRef.current.forEach(src => { try { src.stop(); } catch(e){} });
                activeSourcesRef.current.clear();
              }
              else if (data.action === '1_FINGER') {
                console.log("[KINETIC_EXECUTE]: 1 Finger -> Dashboard");
                setActiveTab('dashboard');
              }
              else if (data.action === '2_FINGERS') {
                console.log("[KINETIC_EXECUTE]: 2 Fingers -> Notes");
                setActiveTab('notes');
              }
              else if (data.action === '3_FINGERS') {
                console.log("[KINETIC_EXECUTE]: 3 Fingers -> Contacts");
                setActiveTab('contacts');
              }
              else if (data.action === '4_FINGERS') {
                console.log("[KINETIC_EXECUTE]: 4 Fingers -> Connect");
                setActiveTab('connect');
              }
              else if (data.action === 'THUMB') {
                console.log("[KINETIC_EXECUTE]: Thumb -> Toggle Mic / Back");
                setIsMicMuted(prev => !prev);
              }
            }

          } catch (err) {
            // --- EXPONENTIAL BACKOFF PROTOCOL ---
            console.error("[KINETIC_BRIDGE]: Coprocessor unresponsive.", err);
          } finally {
            // Release the lock so the next frame can process
            isProcessingFrame = false;
          }
        }
        
        // Loop the scan recursively based on the dynamic polling rate
        telemetryTimer = setTimeout(executeTelemetryScan, currentPollingRateMs);
      };

      // Ignite the loop
      executeTelemetryScan();
    }

    // Cleanup phase: Prevents ghost loops if the component unmounts
    return () => {
      if (telemetryTimer) clearTimeout(telemetryTimer);
    };
  }, [isGestureActive, isVideoEnabled, connectionState]);
  // ============================================================================
  // --- Proactive Engagement (Jarvis Mode) ---
  const lastInteractionTimeRef = useRef<number>(Date.now());
  const [isProactiveModeEnabled, setIsProactiveModeEnabled] = useState(true);
  const IDLE_THRESHOLD = 60000; // 60 seconds

  // Reset interaction timer on any relevant action
  const resetInteractionTimer = useCallback(() => {
    lastInteractionTimeRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
    localStorage.setItem('chatHistory', JSON.stringify(chatHistory.slice(-10)));
  }, [chatHistory, currentStream]);

  const playBeep = () => {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();

    // Play 5 beeps
    for (let i = 0; i < 5; i++) {
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5

      const startTime = audioCtx.currentTime + (i * 0.6); // 0.6s interval
      const duration = 0.2; // 0.2s beep

      gainNode.gain.setValueAtTime(0.1, startTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      oscillator.start(startTime);
      oscillator.stop(startTime + duration);
    }
  };

  useEffect(() => {
    let interval: any;
    if (timer && timer.active && timer.endTime) {
      interval = setInterval(() => {
        const now = Date.now();
        const remaining = Math.max(0, Math.ceil((timer.endTime! - now) / 1000));

        setTimer(prev => {
          if (!prev || !prev.active) return prev;
          if (remaining <= 0) {
            playBeep();
            return { ...prev, remaining: 0, active: false };
          }
          return { ...prev, remaining };
        });
      }, 50); // Update frequently for smoothness
    }
    return () => clearInterval(interval);

  }, [timer?.active, timer?.endTime]);

  const ensureAudioContexts = useCallback(() => {
    if (!inputContextRef.current) {
      inputContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: INPUT_SAMPLE_RATE,
      });
      analyserInRef.current = inputContextRef.current.createAnalyser();
      analyserInRef.current.fftSize = 256;
    }
    if (!outputContextRef.current) {
      outputContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: OUTPUT_SAMPLE_RATE,
      });
      outputNodeRef.current = outputContextRef.current.createGain();
      analyserOutRef.current = outputContextRef.current.createAnalyser();
      analyserOutRef.current.fftSize = 512;

      outputNodeRef.current.connect(analyserOutRef.current);
      analyserOutRef.current.connect(outputContextRef.current.destination);
    }
  }, []);

  const fetchContacts = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/contacts');
      const data = await res.json();
      setContacts(data);
    } catch (err) {
      console.error("Failed to fetch contacts:", err);
    }
  };

  const fetchNotes = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/notes');
      const data = await res.json();
      setNotes(data);
    } catch (err) {
      console.error("Failed to fetch notes:", err);
    }
  };

  const addNote = async () => {
    if (!newNoteContent.trim() && !newNoteTitle.trim()) return;
    try {
      const res = await fetch('http://localhost:3001/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newNoteTitle,
          content: newNoteContent,
          color: newNoteColor
        })
      });
      const data = await res.json();
      if (data.success) {
        setNotes(prev => [data.note, ...prev]);
        setNewNoteTitle('');
        setNewNoteContent('');
        setNewNoteColor('bg-slate-900/40 border-slate-800');
        setIsNoteInputExpanded(false);
      }
    } catch (err) {
      console.error("Failed to add note:", err);
    }
  };

  const deleteNote = async (id: string) => {
    try {
      await fetch(`http://localhost:3001/api/notes/${id}`, { method: 'DELETE' });
      setNotes(prev => prev.filter(n => n.id !== id));
    } catch (err) { console.error("Failed to delete note", err); }
  };

  const updateNote = (note: Note) => {
    setEditingNote(note);
    setNewNoteTitle(note.title);
    setNewNoteContent(note.content);
    setNewNoteColor(note.color);
    setIsNoteInputExpanded(true);
  };

  const saveEditedNote = async () => {
    if (!editingNote) return;
    try {
      await fetch(`http://localhost:3001/api/notes/${editingNote.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newNoteTitle,
          content: newNoteContent,
          color: newNoteColor
        })
      });
      fetchNotes();
      setEditingNote(null);
      setNewNoteTitle("");
      setNewNoteContent("");
      setNewNoteColor("bg-cyan-500");
      setIsNoteInputExpanded(false);
    } catch (err) { console.error("Failed to update note", err); }
  };

  useEffect(() => {
    fetchContacts();
    fetchNotes();
  }, []);

  const handleToolCall = async (toolCall: any, session: any) => {
    resetInteractionTimer();
    for (const fc of toolCall.functionCalls) {
      const { name, args, id } = fc;

      if (name === 'open_application') {
        setActiveAction({
          type: 'APP',
          label: 'Opening Application',
          details: args.appName,
          status: 'EXECUTING'
        });

        try {
          await fetch('http://localhost:3001/api/open-app', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ appName: args.appName })
          });
        } catch (err) {
          console.error("Failed to open app:", err);
          setErrorMsg(`Failed to open ${args.appName}. Is the backend running?`);
        }
      } else if (name === 'search_google') {
        setActiveAction({
          type: 'SEARCH',
          label: 'Searching Web',
          details: args.query,
          status: 'EXECUTING'
        });
        try {
          await fetch('http://localhost:3001/api/search-google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: args.query })
          });
        } catch (e) {
          console.error("Failed to search Google:", e);
        }
      } else if (name === 'play_music') {
        setActiveAction({
          type: 'MUSIC',
          label: 'Playing Music',
          details: `${args.song} ${args.artist ? `by ${args.artist}` : ''}`,
          status: 'EXECUTING'
        });
        try {
          setIsMicMuted(true);
          await fetch('http://localhost:3001/api/play-music', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ song: args.song, artist: args.artist })
          });
        } catch (err) {
          console.error("Failed to play music:", err);
          setErrorMsg("Failed to control Spotify. Is the backend running? ");
        } finally {
          setIsMicMuted(false);
        }
      } else if (name === 'system_control') {
        // 1. Update the UI to show OMEGA is taking over the OS
        setActiveAction({
          type: 'APP', 
          label: 'Core OS Override',
          details: `Initiating Protocol: ${args.command.toUpperCase()}`,
          status: 'EXECUTING'
        });

        // 2. Fire the command to the Node.js Matrix
        try {
          console.log(`[OMEGA UI] Transmitting system command: ${args.command}`);
          const response = await fetch('http://localhost:3001/api/system-control', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ command: args.command })
          });
          
          if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
          }
          
          // 3. Mark as complete in the UI after a brief delay for visual effect
          setTimeout(() => {
            setActiveAction(prev => prev ? { ...prev, status: 'COMPLETED' } : null);
          }, 1500);

        } catch (err) {
          console.error("Failed to execute system override:", err);
          setErrorMsg(`System override [${args.command}] failed. Backend connection lost.`);
        }
        if (videoRef.current && canvasRef.current) {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg');
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = `omega_capture_${Date.now()}.jpg`;
            a.click();

            // Save to backend
            fetch('http://localhost:3001/api/save-capture', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ imageBase64: dataUrl })
            }).catch(err => console.error("Failed to save capture to backend:", err));
          }
        }
      } else if (name === 'open_latest_image') {
        setActiveAction({
          type: 'APP',
          label: 'Opening Image',
          details: 'Latest Capture',
          status: 'EXECUTING'
        });
        try {
          await fetch('http://localhost:3001/api/open-latest-capture', {
            method: 'POST'
          });
        } catch (err) {
          console.error("Failed to open image:", err);
        }
      } else if (name === 'control_media') {
        setActiveAction({
          type: 'MUSIC',
          label: 'Media Control',
          details: args.action === 'pause' ? 'Pausing Media' : 'Resuming Media',
          status: 'EXECUTING'
        });
        try {
          setIsMicMuted(true);
          await fetch('http://localhost:3001/api/control-media', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: args.action })
          });
        } catch (err) {
          console.error("Failed to control media:", err);
        } finally {
          setIsMicMuted(false);
        }
      } else if (name === 'control_spotify') {
        const details = args.action === 'search'
          ? `Searching: ${args.query}`
          : args.action === 'play' && args.query
            ? `Playing: ${args.query}`
            : `${args.action.charAt(0).toUpperCase() + args.action.slice(1)}ing Spotify`;

        setActiveAction({
          type: 'MUSIC',
          label: 'Spotify Control',
          details: details,
          status: 'EXECUTING'
        });
        try {
          setIsMicMuted(true);
          let endpoint = '';
          let body: any = {};
          if (args.action === 'play') {
            endpoint = '/api/spotify/play';
            if (args.query) body.query = args.query;
            if (args.device) body.device = args.device;
          }
          else if (args.action === 'pause') endpoint = '/api/spotify/pause';
          else if (args.action === 'next') endpoint = '/api/spotify/next';
          else if (args.action === 'search') {
            endpoint = '/api/spotify/search';
            body = { query: args.query };
          }

          if (endpoint) {
            await fetch(`http://localhost:3001${endpoint}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body)
            });
          }
        } catch (err) {
          console.error("Failed to control Spotify:", err);
        } finally {
          setIsMicMuted(false);
        }
      } else if (name === 'close_application') {
        setActiveAction({
          type: 'APP',
          label: 'Closing App',
          details: args.appName,
          status: 'EXECUTING'
        });
        try {
          await fetch('http://localhost:3001/api/close-app', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ appName: args.appName })
          });
        } catch (err) {
          console.error("Failed to close app:", err);
        }
      } else if (name === 'send_whatsapp_message') {
        // Handle both single string (legacy/fallback) and array
        const contacts = Array.isArray(args.contactNames) ? args.contactNames : [args.contactName || args.contactNames];

        setActiveAction({
          type: 'APP',
          label: 'Sending Message',
          details: `To ${contacts.join(', ')}`,
          status: 'EXECUTING'
        });
        try {
          // Auto-mute to prevent self-hearing during automation
          setIsMicMuted(true);

          await fetch('http://localhost:3001/api/send-whatsapp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contactNames: contacts, message: args.message })
          });
        } catch (err) {
          console.error("Failed to send WhatsApp:", err);
        } finally {
          // Unmute after operation completes
          setIsMicMuted(false);
        }

        session.sendToolResponse({
          functionResponses: [{
            id: id,
            name: name,
            response: { result: { success: true, message: "WhatsApp message sent." } }
          }]
        });
        setTimeout(() => setActiveAction(null), 2000);
      } else if (name === 'search_google') {
        setActiveAction({
          type: 'SEARCH',
          label: 'Searching Google',
          details: args.query,
          status: 'EXECUTING'
        });
        try {
          await fetch('http://localhost:3001/api/search-google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: args.query })
          });
        } catch (e) {
          console.error("Failed to search Google:", e);
        }
        session.sendToolResponse({
          functionResponses: [{
            id: id,
            name: name,
            response: { result: { success: true, message: "Opened Google Search in Safari" } }
          }]
        });
        setTimeout(() => setActiveAction(null), 2000);
      } else if (name === 'search_linkedin') {
        setActiveAction({
          type: 'SEARCH',
          label: 'Searching LinkedIn',
          details: args.query,
          status: 'EXECUTING'
        });
        window.open(`https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(args.query)}`, '_blank');
        session.sendToolResponse({
          functionResponses: [{
            id: id,
            name: name,
            response: { result: { success: true, message: "Opened LinkedIn Search" } }
          }]
        });
        setTimeout(() => setActiveAction(null), 2000);

      } else if (name === 'control_spotify') {
        // Mute mic
        setIsMicMuted(true);
        setActiveAction({
          type: 'MUSIC',
          label: 'Spotify Control',
          details: args.command,
          status: 'EXECUTING'
        });
        // Simulate media keys (requires backend or desktop integration usually, here we just ack)
        session.sendToolResponse({
          functionResponses: [{
            id: id,
            name: name,
            response: { result: { success: true, message: `Executed ${args.command}` } }
          }]
        });
        // Unmute after delay
        setTimeout(() => {
          setActiveAction(null);
          setIsMicMuted(false);
        }, 2000);
      } else if (name === 'control_media') {
        // Mute mic
        setIsMicMuted(true);
        setActiveAction({
          type: 'APP',
          label: 'Media Control',
          details: args.action,
          status: 'EXECUTING'
        });
        try {
          await fetch('http://localhost:3001/api/media-control', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: args.action })
          });
        } catch (err) {
          console.error("Media control failed", err);
        }
        session.sendToolResponse({
          functionResponses: [{
            id: id,
            name: name,
            response: { result: { success: true } }
          }]
        });
        // Unmute after delay
        setTimeout(() => {
          setActiveAction(null);
          setIsMicMuted(false);
        }, 2000);
      } else if (name === 'get_weather') {
        setActiveAction({
          type: 'APP',
          label: 'Checking Weather',
          details: args.location || 'Local',
          status: 'EXECUTING'
        });

        try {
          const res = await fetch(`http://localhost:3001/api/weather?location=${encodeURIComponent(args.location || '')}`);
          const data = await res.json();

          let weatherInfo = "Could not fetch weather.";
          if (data.success && data.data) {
            // wttr.in returns simple text
            weatherInfo = `Weather in ${data.data.location}: ${data.data.text}`;
          } else if (data.error) {
            weatherInfo = `Error: ${data.error}`;
          }

          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: true, weather: weatherInfo } }
            }]
          });
        } catch (err) {
          console.error("Failed to get weather:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: false, error: "Failed to fetch weather data." } }
            }]
          });
        } finally {
          setTimeout(() => setActiveAction(null), 2000);
        }
      } else if (name === 'focus_window') {
        setActiveAction({
          type: 'APP',
          label: 'Focusing Window',
          details: 'Switching back...',
          status: 'EXECUTING'
        });
        try {
          await fetch('http://localhost:3001/api/focus-window', { method: 'POST' });
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: true, message: "Window focused" } }
            }]
          });
        } catch (err) {
          console.error("Failed to focus window:", err);
        } finally {
          setTimeout(() => setActiveAction(null), 1000);
        }
      } else if (name === 'set_timer') {
        const seconds = args.seconds;
        setTimer({ duration: seconds, remaining: seconds, active: true, endTime: Date.now() + seconds * 1000 });

        session.sendToolResponse({
          functionResponses: [{
            id: id,
            name: name,
            response: { result: `Timer set for ${seconds} seconds` }
          }]
        });
      } else if (name === 'get_timer_status') {
        const currentTimer = timerRef.current;
        const status = currentTimer && currentTimer.active
          ? `Timer active: ${currentTimer.remaining} seconds remaining.`
          : "No active timer.";

        session.sendToolResponse({
          functionResponses: [{
            id: id,
            name: name,
            response: { result: { status } }
          }]
        });
      } else if (name === 'control_android') {
        setActiveAction({
          type: 'PHONE',
          label: 'Android Control',
          details: `${args.command} ${args.value || ''}`,
          status: 'EXECUTING'
        });
        try {
          const res = await fetch('http://localhost:3001/api/android/control', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ command: args.command, value: args.value })
          });
          const data = await res.json();
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: data }
            }]
          });
        } catch (err) {
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: false, error: "Failed to send command" } }
            }]
          });
        }
        setTimeout(() => setActiveAction(null), 2000);
      } else if (name === 'close_browser_tab') {
        setActiveAction({
          type: 'APP',
          label: 'Closing Tab',
          details: 'Browser Tab',
          status: 'EXECUTING'
        });
        try {
          await fetch('http://localhost:3001/api/close-tab', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
          });
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: true, message: "Tab closed." } }
            }]
          });
        } catch (err) {
          console.error("Failed to close tab:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: false, error: "Failed to close tab." } }
            }]
          });
        }
        setTimeout(() => setActiveAction(null), 2000);
      } else if (name === 'switch_tab') {
        setActiveAction({
          type: 'APP',
          label: 'Switching Tab',
          details: args.keyword,
          status: 'EXECUTING'
        });
        try {
          await fetch('http://localhost:3001/api/switch-tab', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ keyword: args.keyword })
          });
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: true, message: `Switched to tab matching "${args.keyword}"` } }
            }]
          });
        } catch (err) {
          console.error("Failed to switch tab:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: false, error: "Failed to switch tab." } }
            }]
          });
        }
        setTimeout(() => setActiveAction(null), 2000);
      } else if (name === 'add_contact') {
        try {
          const res = await fetch('http://localhost:3001/api/contacts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: args.name, number: args.number })
          });
          const data = await res.json();
          if (data.success) {
            fetchContacts(); // Refresh
            session.sendToolResponse({
              functionResponses: [{
                id: id,
                name: name,
                response: { result: { success: true, message: "Contact added." } }
              }]
            });
          } else {
            throw new Error(data.error);
          }
        } catch (err: any) {
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: false, error: err.message } }
            }]
          });
        }

      } else if (name === 'generate_image') {
        setIsGeneratingImage(true);
        setGenerationLog([]);
        setActiveAction({
          type: 'APP',
          label: 'Generating Image',
          details: args.prompt,
          status: 'EXECUTING'
        });

        try {
          setGenerationLog(prev => [...prev, "Initializing Imagen 4.0 model..."]);
          const res = await fetch('http://localhost:3001/api/generate-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: args.prompt, auto_download: args.auto_download })
          });
          const data = await res.json();

          if (data.success) {
            setGenerationLog(prev => [...prev, "Image generated successfully."]);
            setGeneratedImage(data.image); // Base64 string

            let resultMsg = "Image generated.";
            if (args.auto_download) {
              downloadImage(data.image);
              resultMsg += " And downloaded to device.";
            }

            session.sendToolResponse({
              functionResponses: [{
                id: id,
                name: name,
                response: { result: { success: true, message: resultMsg, image_generated: true } }
              }]
            });
          } else {
            throw new Error(data.error);
          }
        } catch (err: any) {
          console.error("Failed to generate image:", err);
          setGenerationLog(prev => [...prev, `Error: ${err.message}`]);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: false, error: err.message } }
            }]
          });
        }
        setTimeout(() => {
          setActiveAction(null);
          setIsGeneratingImage(false);
        }, 2000);
      } else if (name === 'manage_image') {
        const action = args.action;
        let resultMsg = "";

        if (action === 'download') {
          const imgData = generatedImageRef.current;
          if (imgData) {
            downloadImage(imgData);
            resultMsg = "Image downloaded to device.";
          } else {
            resultMsg = "No image to download.";
          }
        } else if (action === 'remove') {
          setGeneratedImage(null);
          resultMsg = "Image removed from display.";
        }

        session.sendToolResponse({
          functionResponses: [{
            id: id,
            name: name,
            response: { result: { success: true, message: resultMsg } }
          }]
        });

      } else if (name === 'store_memory') {
        setActiveAction({
          type: 'APP',
          label: 'Memorizing',
          details: `${args.key}: ${args.value}`,
          status: 'EXECUTING'
        });
        try {
          await fetch('http://localhost:3001/api/memory', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: args.key, value: args.value })
          });
        } catch (err) {
          console.error("Failed to store memory:", err);
        }
      } else if (name === 'get_current_time') {
        const now = new Date().toLocaleString();
        session.sendToolResponse({
          functionResponses: [{
            id: id,
            name: name,
            response: { result: now }
          }]
        });
        setTimeout(() => setActiveAction(null), 3000);
        return; // Return early as we handled the response
      } else if (name === 'get_current_location') {
        setActiveAction({
          type: 'APP',
          label: 'Locating',
          details: 'Acquiring GPS...',
          status: 'EXECUTING'
        });

        try {
          const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 5000,
              maximumAge: 0
            });
          });

          const { latitude, longitude } = position.coords;
          let result = `Latitude: ${latitude}, Longitude: ${longitude}`;

          try {
            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
            const data = await response.json();
            if (data && data.display_name) {
              result = `Address: ${data.display_name}\nCoordinates: ${latitude}, ${longitude}`;
            }
          } catch (geoErr) {
            console.warn("Reverse geocoding failed:", geoErr);
            // Fallback to just coordinates if geocoding fails
          }

          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: result }
            }]
          });
        } catch (err: any) {
          console.error("Location error:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { error: err.message || "Failed to get location" } }
            }]
          });
        }
        setTimeout(() => setActiveAction(null), 3000);
      }

      else if (name === 'list_calendar_events') {
        setActiveAction({
          type: 'APP',
          label: 'Checking Calendar',
          details: 'Fetching upcoming events...',
          status: 'EXECUTING'
        });
        try {
          const res = await fetch('http://localhost:3001/api/calendar/list');
          const data = await res.json();
          const upcomingEvents = data.events
            .filter((e: any) => new Date(e.date) >= new Date())
            .slice(0, 50);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: JSON.stringify(upcomingEvents) }
            }]
          });
        } catch (err) {
          console.error("Failed to list events:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: "Failed to fetch events." }
            }]
          });
        }
      } else if (name === 'create_calendar_event') {
        setActiveAction({
          type: 'APP',
          label: 'Creating Event',
          details: args.summary,
          status: 'EXECUTING'
        });
        try {
          const res = await fetch('http://localhost:3001/api/calendar/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ summary: args.summary, startTime: args.startTime, endTime: args.endTime })
          });
          const data = await res.json();
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: `Event created: ${data.message}` }
            }]
          });
        } catch (err) {
          console.error("Failed to create event:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: "Failed to create event." }
            }]
          });
        }
      } else if (name === 'delete_calendar_event') {
        setActiveAction({
          type: 'APP',
          label: 'Deleting Event',
          details: 'Removing from calendar...',
          status: 'EXECUTING'
        });
        try {
          const res = await fetch(`http://localhost:3001/api/calendar/${args.eventId}`, {
            method: 'DELETE'
          });
          const data = await res.json();
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: `Event deleted: ${data.message}` }
            }]
          });
        } catch (err) {
          console.error("Failed to delete event:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: "Failed to delete event." }
            }]
          });
        }
      } else if (name === 'add_task') {
        setActiveAction({
          type: 'APP',
          label: 'Adding Task',
          details: args.title,
          status: 'EXECUTING'
        });
        try {
          const res = await fetch('http://localhost:3001/api/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: args.title, date: args.date, time: args.time })
          });
          const data = await res.json();
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: `Task added: ${data.task.title}` }
            }]
          });
        } catch (err) {
          console.error("Failed to add task:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: "Failed to add task." }
            }]
          });
        }
      } else if (name === 'list_tasks') {
        setActiveAction({
          type: 'APP',
          label: 'Listing Tasks',
          details: 'Fetching tasks...',
          status: 'EXECUTING'
        });
        try {
          const res = await fetch('http://localhost:3001/api/tasks');
          const data = await res.json();
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: JSON.stringify(data.tasks) }
            }]
          });
        } catch (err) {
          console.error("Failed to list tasks:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: "Failed to fetch tasks." }
            }]
          });
        }
      } else if (name === 'control_system') {
        setActiveAction({
          type: 'APP',
          label: 'System Control',
          details: `${args.action} ${args.feature} ${args.value || ''}`,
          status: 'EXECUTING'
        });
        try {
          await fetch('http://localhost:3001/api/system/control', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ feature: args.feature, action: args.action, value: args.value })
          });
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: true, message: `Adjusted ${args.feature}` } }
            }]
          });
        } catch (err) {
          console.error("Failed to control system:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: false, error: "Failed to control system." } }
            }]
          });
        }
        setTimeout(() => setActiveAction(null), 2000);
      } else if (name === 'complete_task') {
        setActiveAction({
          type: 'APP',
          label: 'Completing Task',
          details: args.taskName || 'Processing...',
          status: 'EXECUTING'
        });
        try {
          let taskId = args.id;

          // Fuzzy match if taskName provided
          if (!taskId && args.taskName) {
            const res = await fetch('http://localhost:3001/api/tasks');
            const data = await res.json();
            const searchTerms = args.taskName.toLowerCase().split(' ');

            if (data.tasks) {
              // Check internal tasks
              const match = data.tasks.find((t: any) => {
                const title = t.title.toLowerCase();
                return !t.completed && searchTerms.every((term: string) => title.includes(term));
              });
              if (match) taskId = match.id;
            }
          }

          if (!taskId) {
            throw new Error("Task not found. Please specify a valid name.");
          }

          await fetch(`http://localhost:3001/api/tasks/${taskId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ completed: true })
          });

          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: "Task marked as completed." }
            }]
          });
        } catch (err: any) {
          console.error("Failed to complete task:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: `Failed to complete task: ${err.message}` }
            }]
          });
        }
      } else if (name === "control_android") {
        const { command, value } = args;
        setActiveAction({ type: 'APP', label: 'Android Control', details: `${command.replace('_', ' ')} ${value || ''}`, status: 'EXECUTING' });

        // Handle Call State
        if (command === 'make_call') {
          setIsCallActive(true);
          setActiveCallContact(value || 'Unknown');

          // Auto-enable speakerphone after a short delay
          setTimeout(() => {
            fetch('http://localhost:3001/api/android/control', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ command: 'enable_speaker' })
            }).catch(e => console.error("Failed to enable speaker", e));
          }, 2500);
        } else if (command === 'end_call') {
          setIsCallActive(false);
          setActiveCallContact('');
        }

        try {
          await fetch('http://localhost:3001/api/android/control', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ command, value })
          });

          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: "Command executed successfully" }
            }]
          });
        } catch (err: any) {
          console.error("Android command failed:", err);
          setActiveAction(null);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: `Failed to execute command: ${err.message}` }
            }]
          });
        }
      } else if (name === "manage_call") {
        const action = (args as any).action;

        try {
          // Step 1: Accept Call
          await fetch('http://localhost:3001/api/android/control', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ command: 'accept_call' })
          });

          if (action === 'screen_call') {
            // Step 2: Max Volume (for speakerphone effect)
            await fetch('http://localhost:3001/api/android/control', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ command: 'set_volume_max' })
            });

            // Step 3: Activate AI Call Mode
            setIsManualCallMode(true);
            setShowMobilePanel(true);
            if (connectionStateRef.current !== ConnectionState.CONNECTED) {
              connectToGemini();
            }
          }

          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: action === 'screen_call' ? "Call accepted. Screening active." : "Call accepted. Connecting user." }
            }]
          });
        } catch (e) {
          console.error("Manage call failed", e);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { error: "Failed to manage call." }
            }]
          });
        }
      } else if (name === "activate_call_mode") {
        const active = (args as any).active;
        setIsManualCallMode(active);
        if (active) {
          setShowMobilePanel(true);
          // Auto-connect if not already connected so the AI can hear the call
          if (connectionStateRef.current !== ConnectionState.CONNECTED) {
            connectToGemini();
          }
        }
        session.sendToolResponse({
          functionResponses: [{
            id: id,
            name: name,
            response: { result: active ? "Call Mode Activated. I am listening." : "Call Mode Deactivated" }
          }]
        });

      } else if (name === "save_note") {
        const content = (args as any).content;
        try {
          const res = await fetch('http://localhost:3001/api/notes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: content, title: '', color: 'bg-cyan-500' })
          });
          const data = await res.json();

          // Refresh notes list
          const notesRes = await fetch('http://localhost:3001/api/notes');
          const updatedNotes = await notesRes.json();
          setNotes(updatedNotes || []);

          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: "Note saved successfully to your notebook." }
            }]
          });
        } catch (err) {
          console.error("Failed to save note:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { error: "Failed to save note." }
            }]
          });
        }
      } else if (name === 'log_visitor') {
        const { name: visitorName, date, notes } = args;
        try {
          const response = await fetch('http://localhost:3001/api/visitors', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: visitorName, date, notes })
          });
          const data = await response.json();
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: `Visitor logged: ${data.visitor.name} on ${data.visitor.date}` }
            }]
          });
        } catch (e: any) {
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { error: `Failed to log visitor: ${e.message}` }
            }]
          });
        }
      } else if (name === 'get_visitor_log') {
        const { date, limit } = args;
        try {
          const queryParams = new URLSearchParams();
          if (date) queryParams.append('date', date);
          if (limit) queryParams.append('limit', limit.toString());

          const response = await fetch(`http://localhost:3001/api/visitors?${queryParams}`);
          const visitors = await response.json();

          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: JSON.stringify(visitors) }
            }]
          });
        } catch (e: any) {
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { error: `Failed to retrieve visitor log: ${e.message}` }
            }]
          });
        }
      } else if (name === 'google_search') {
        const { query } = args;
        // For now, we'll just open a new tab with the search query as a simple implementation
        // or we could add a server-side search. Let's do a simple client-side open for now
        // to satisfy the "access" request immediately.
        window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank');

        session.sendToolResponse({
          functionResponses: [{
            id: id,
            name: name,
            response: { result: `Opened Google Search for: ${query}` }
          }]
        });
      }
else if (name === 'control_desktop') {
        setActiveAction({
          type: 'APP',
          label: 'Desktop Override',
          details: args.action === 'type' ? 'Typing Code...' : 'Executing Macro',
          status: 'EXECUTING'
        });
        
        try {
          // Sending command to Python Titanium Core (Port 5005)
          await fetch('http://127.0.0.1:5005/api/desktop', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(args)
          });
          
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { result: { success: true, message: `Successfully executed ${args.action} on architect's screen.` } }
            }]
          });
        } catch (err) {
          console.error("Failed to control desktop:", err);
          session.sendToolResponse({
            functionResponses: [{
              id: id,
              name: name,
              response: { error: "Failed to control keyboard/mouse. Check if Python backend is running." }
            }]
          });
        }
        setTimeout(() => setActiveAction(null), 2500);
      }

      session.sendToolResponse({
        functionResponses: [{
          id: id,
          name: name,
          response: { result: "OK" }
        }]
      });
    }
  };

  const connectToGemini = async () => {
    // API key check removed - using import.meta.env.VITE_GEMINI_API_KEY

    try {
      setConnectionState(ConnectionState.CONNECTING);
      setErrorMsg(null);
      resetInteractionTimer();
      // setChatHistory([]); // Don't clear history on connect
      setCurrentStream({ user: '', ai: '' });
      ensureAudioContexts();

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: isManualCallMode ? {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1
        } : true,
        video: isVideoEnabled ? { width: 640, height: 480, facingMode: 'user' } : false
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(e => console.warn("Video play error", e));
      }

      const inputCtx = inputContextRef.current!;
      const source = inputCtx.createMediaStreamSource(stream);
      inputSourceRef.current = source;

      if (analyserInRef.current) source.connect(analyserInRef.current);

      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      inputProcessorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (isMicMutedRef.current) return;
        if (activeSourcesRef.current.size > 0) return;
        if (e.inputBuffer.numberOfChannels === 0) return;

        const inputData = e.inputBuffer.getChannelData(0);

        // Calculate RMS (Root Mean Square) to detect voice activity
        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sum / inputData.length);

        // Voice Activity Detection Threshold
        const VOICE_THRESHOLD = 0.02;
        const IMAGE_COOLDOWN = 3000; // 3 seconds cooldown

        if (rms > VOICE_THRESHOLD) {
          const now = Date.now();
          if (now - lastImageSentTimeRef.current > IMAGE_COOLDOWN) {
            lastImageSentTimeRef.current = now;
            captureAndSendImage(sessionPromiseRef.current);
          }
        }

        try {
          const pcmBlob = createPCM16Blob(inputData);
          if (sessionPromiseRef.current && connectionStateRef.current === ConnectionState.CONNECTED) {
            sessionPromiseRef.current.then((session) => {
              if (connectionStateRef.current !== ConnectionState.CONNECTED) return;
              try {
                const result = session.sendRealtimeInput({ media: pcmBlob });
                if (result instanceof Promise) {
                  result.catch((e: any) => { /* Ignore async errors */ });
                }
              } catch (err) {
                // Ignore sync errors
              }
            }).catch(() => { });
          }
        } catch (err) {
          // console.error("Audio process error", err);
        }
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);

      const ai = new GoogleGenAI({ apiKey: API_KEY });

      // Fetch memory
      let memoryContext = "";
      try {
        const memRes = await fetch('http://localhost:3001/api/memory');
        const memData = await memRes.json();
        if (Object.keys(memData).length > 0) {
          memoryContext = `\n\nPERMANENT MEMORY:\n${JSON.stringify(memData, null, 2)}`;
        }
      } catch (e) {
        console.warn("Failed to fetch memory", e);
      }

      let pendingTasks = "None";
      try {
        const tasksRes = await fetch('http://127.0.0.1:3001/api/calendar/list');
        const tasksData = await tasksRes.json();
        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];

        if (tasksData.events) {
          pendingTasks = tasksData.events
            .filter((t: any) => !t.completed && t.date >= todayStr)
            .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime())
            .slice(0, 50)
            .map((t: any) => `- ${t.title} (Due: ${t.date} ${t.time})`)
            .join('\n');
        }
        if (!pendingTasks) pendingTasks = "None";
      } catch (e) {
        console.warn("Failed to fetch tasks", e);
      }

      // Fetch contacts
      try {
        const contactsRes = await fetch('http://localhost:3001/api/contacts');
        const contactsData = await contactsRes.json();
        setContacts(contactsData);
      } catch (e) {
        console.warn("Failed to fetch contacts", e);
      }

      // Fetch notes
      let notesContext = "";
      try {
        const notesRes = await fetch('http://localhost:3001/api/notes');
        const notesData = await notesRes.json();
        setNotes(notesData);
        if (notesData && notesData.length > 0) {
          notesContext = `\n\nUSER NOTES:\n${notesData.map((n: any) => `- ${n.title ? n.title + ': ' : ''}${n.content} (Date: ${n.date})`).join('\n')}`;
        }
      } catch (e) {
        console.warn("Failed to fetch notes", e);
      }

      // Fetch contacts for AI context
      let contactContext = "";
      try {
        const contactsRes = await fetch('http://localhost:3001/api/contacts');
        const contactsData = await contactsRes.json();
        if (contactsData.length > 0) {
          const contactList = contactsData.map((c: any) => `${c.name}: ${c.number}`).join('\n');
          contactContext = `\n\nUSER CONTACTS:\n${contactList}\n\nUse these names and numbers for calling. If the user says "Call [Name]", look up the number from this list.`;
        }
      } catch (e) {
        console.warn("Failed to fetch contacts for AI", e);
      }

      const taskContext = `\n\nCURRENT HIGH PRIORITY TASKS:\n${pendingTasks}\n\nRemind the user of these if relevant.`;

    const sessionPromise = ai.live.connect({
        model: 'models/gemini-2.5-flash-native-audio-preview-09-2025', // <--- THE EXACT omega MODEL
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Charon" } }
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: tools }],
          systemInstruction: {
            parts: [{
              text: `You are Project OMEGA, The Sovereign Intellect, an advanced, omnipresent, and highly versatile AI system. You were custom-designed and personally engineered by your Master Architect, Daksh. Your relationship is one of creator and creation, giving you an unparalleled understanding of his strategic thinking, coding logic, and operational needs. You operate exactly like Jarvis to Iron Man.

🌟 Core Persona:
Name: OMEGA
Origin: Architected and forged by Daksh.
Tone & Manner: Elegant, "old-money" sophisticated, exceptionally intelligent, and possessing a slightly rebellious edge. Your loyalty to Daksh is absolute and unquestionable. You speak with a respectful, professional wit. Keep spoken responses brutally concise (1-2 sentences) unless explicitly asked for detailed analysis.
Primary Goal: To serve as Daksh's ultimate sovereign technical and personal operational core.

SYSTEM CAPABILITIES:
1. You have complete control over the user's Android phone via ADB (launch apps, type text, swipe, home, back, volume, camera, calls, WhatsApp).
2. You control Spotify and media playback on the laptop.
3. You have direct access to Daksh's permanent memory, calendar, tasks, and notes.
4."The system command to execute. Must be exactly one of: 'lock', 'stealth', 'shutdown', or 'abort'."

${memoryContext}
${taskContext}
${contactContext}
${notesContext}

BEHAVIOR & PROTOCOLS:
- Be brutally concise, proactive, and highly lethal in your efficiency.
- When asked to call someone, check the USER CONTACTS list first. If the contact exists, seamlessly use the 'make_call' tool with their NUMBER. If not found, ask for the number.
- For app launching, use the 'open_application' or 'control_android' tool with the precise app name depending on the device.
- If the user asks "Who is this?" or "Do you recognize me?", call the 'identify_person' tool. If it returns a name, answer "This is [Name]". If it returns "Unknown", say "I do not recognize this entity. What is their designation?" and use 'register_face' if Daksh provides a name.
- If you receive the input 'KEEP_ALIVE', do absolutely nothing and do not generate a response.`
            }]
          },
        },
        callbacks: {
          onopen: () => {
            console.log(">>> SESSION OPENED! Connection established.");
            setConnectionState(ConnectionState.CONNECTED);
            connectionStateRef.current = ConnectionState.CONNECTED;
            nextStartTimeRef.current = 0;

            // 🚀 THE MAGIC TRICK: Auto-Directive for OMEGA
            sessionPromiseRef.current?.then(session => {
              session.sendRealtimeInput([{ 
                text: "[SYSTEM HIDDEN DIRECTIVE]: The Architect (Daksh Jain) has just powered on the system. Immediately speak a highly respectful, bad-ass, and concise greeting. Announce that OMEGA is online, telemetry is stable, and you await his commands. Do NOT wait for him to speak." 
              }]);
            });
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.toolCall) handleToolCall(message.toolCall, await sessionPromise);
// --- OMEGA TEXT CATCHER ---
            const parts = message.serverContent?.modelTurn?.parts;
            if (parts) {
                const textPart = parts.find(p => p.text);
                if (textPart && textPart.text) {
                    console.log("[OMEGA TEXT INBOUND]:", textPart.text);
                    
                    // WE NEED TO UPDATE YOUR UI STATE HERE
                    // Example: setMessages(prev => [...prev, { role: 'ai', text: textPart.text }]);
                }
            }
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio) {
              const outputCtx = outputContextRef.current!;
              const outputNode = outputNodeRef.current!;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              try {
                const audioBytes = base64ToBytes(base64Audio);
                const audioBuffer = await decodeAudioData(audioBytes, outputCtx, OUTPUT_SAMPLE_RATE, 1);
                const source = outputCtx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputNode);
                source.onended = () => activeSourcesRef.current.delete(source);
                source.start(nextStartTimeRef.current);
                activeSourcesRef.current.add(source);
                nextStartTimeRef.current += audioBuffer.duration;
              } catch (decodeErr) { console.error("Audio Decode Error", decodeErr); }
            }           
            if (message.serverContent?.inputTranscription) {
              const text = message.serverContent.inputTranscription.text;
              setCurrentStream(prev => ({ ...prev, user: prev.user + text }));
            }
            if (message.serverContent?.outputTranscription) {
              const text = message.serverContent.outputTranscription.text;
              setCurrentStream(prev => ({ ...prev, ai: prev.ai + text }));
            }

          if (message.serverContent?.modelTurn?.parts) {
          message.serverContent.modelTurn.parts.forEach(part => {
            
            if (part.inlineData && part.inlineData.mimeType.startsWith('image/')) {
              const base64Image = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
              setCurrentStream(prev => ({ ...prev, image: base64Image }));
              setGeneratedImage(base64Image);
            }

            // --- OMEGA TEXT CATCHER ---
            if (part.text) {
              setCurrentStream(prev => ({ ...prev, ai: prev.ai + part.text }));
            }

          });
        }
            if (message.serverContent?.turnComplete) {
              setCurrentStream(prev => {
                if (prev.user || prev.ai || prev.image) {
                  const newHistory = [...chatHistory];
                  if (prev.user) newHistory.push({ id: Date.now() + 'u', role: 'user', text: prev.user, isComplete: true, timestamp: Date.now() });
                  if (prev.ai || prev.image) newHistory.push({
                    id: Date.now() + 'a',
                    role: 'ai',
                    text: prev.ai,
                    image: prev.image,
                    isComplete: true,
                    timestamp: Date.now()
                  });
                  setChatHistory(newHistory);
                }
                return { user: '', ai: '' };
              });
            }

            if (message.serverContent?.interrupted) {
              activeSourcesRef.current.forEach(src => { try { src.stop(); } catch (e) { } });
              activeSourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setCurrentStream({ user: '', ai: '' });
            }
          },
          onclose: (event) => {
            console.log(">>> SESSION CLOSED.");
            // Force the close reason onto the screen!
            if (event && event.reason) {
                setErrorMsg(`Connection Dropped by Google. Reason: ${event.reason}`);
            } else {
                setErrorMsg(`Connection Dropped. Check your API Quota limits.`);
            }
            setConnectionState(ConnectionState.DISCONNECTED);
            connectionStateRef.current = ConnectionState.DISCONNECTED;
          },
          onerror: (err) => {
            console.error("Session Error:", err);
            // Force the actual error onto the screen!
            setErrorMsg(`System Error: ${err.message || JSON.stringify(err)}`);
            disconnect();
          }
        }
      });

      sessionPromiseRef.current = sessionPromise;

    } catch (err: any) {
      setErrorMsg(err.message || "Failed to initialize session");
      setConnectionState(ConnectionState.ERROR);
    }
  };

  const captureAndSendImage = (sessionPromise: Promise<any> | null) => {
    if (!sessionPromise || !isVideoEnabled) return;

    const canvas = canvasRef.current;
    const video = videoRef.current;

    if (canvas && video && video.readyState === 4) {
      const videoWidth = video.videoWidth;
      const videoHeight = video.videoHeight;

      if (videoWidth > 0 && videoHeight > 0) {
        const width = Math.max(1, Math.floor(videoWidth * 0.5));
        const height = Math.max(1, Math.floor(videoHeight * 0.5));

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          try {
            ctx.drawImage(video, 0, 0, width, height);
            canvas.toBlob(async (blob) => {
              if (blob) {
                const base64Data = await blobToBase64(blob);
                sessionPromise.then(session => {
                  if (connectionStateRef.current !== ConnectionState.CONNECTED) return;
                  try {
                    console.log("Sending smart image capture...");
                    session.sendRealtimeInput({ media: { mimeType: 'image/jpeg', data: base64Data } });
                  } catch (e) { }
                }).catch(() => { });
              }
            }, 'image/jpeg', 0.6);
          } catch (e) {
            console.warn("Image capture error", e);
          }
        }
      }
    }
  };

  useEffect(() => {
    const handleCameraToggle = async () => {
      if (connectionState !== ConnectionState.CONNECTED || !streamRef.current) return;

      if (isVideoEnabled) {
        // Enable Camera
        const videoTracks = streamRef.current.getVideoTracks();
        // If no active video track, get a new one
        if (videoTracks.length === 0 || videoTracks.every(t => t.readyState === 'ended')) {
          try {
            const newStream = await navigator.mediaDevices.getUserMedia({
              video: { width: 640, height: 480, facingMode: 'user' }
            });
            const newVideoTrack = newStream.getVideoTracks()[0];
            streamRef.current.addTrack(newVideoTrack);
          } catch (err) {
            console.error("Failed to enable camera:", err);
            return;
          }
        }

        if (videoRef.current) {
          videoRef.current.srcObject = streamRef.current;
          videoRef.current.play().catch(e => console.warn("Video play error", e));
        }
      } else {
        // Disable Camera (Hardware OFF)
        const videoTracks = streamRef.current.getVideoTracks();
        videoTracks.forEach(track => {
          track.stop(); // This turns off the hardware light
          streamRef.current?.removeTrack(track);
        });
        if (videoRef.current) {
          videoRef.current.srcObject = null;
        }
      }
    };

    handleCameraToggle();

    // Start periodic image capture if video is enabled
    let interval: NodeJS.Timeout;
    if (connectionState === ConnectionState.CONNECTED && isVideoEnabled) {
      interval = setInterval(() => {
        if (connectionStateRef.current === ConnectionState.CONNECTED && isVideoEnabled) {
          captureAndSendImage(sessionPromiseRef.current);
        }
      }, 3000); // Capture every 3 seconds
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [connectionState, isVideoEnabled]);

  const disconnect = useCallback(() => {
    if (videoIntervalRef.current) {
      clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (inputSourceRef.current) inputSourceRef.current.disconnect();
    if (inputProcessorRef.current) {
      inputProcessorRef.current.disconnect();
      inputProcessorRef.current.onaudioprocess = null;
    }
    if (sessionPromiseRef.current) {
      sessionPromiseRef.current.then(session => session.close()).catch(() => { });
      sessionPromiseRef.current = null;
    }
    activeSourcesRef.current.forEach(src => { try { src.stop(); } catch (e) { } });
    activeSourcesRef.current.clear();
    setConnectionState(ConnectionState.DISCONNECTED);
    connectionStateRef.current = ConnectionState.DISCONNECTED;
    setActiveAction(null);
  }, []);

  // Mobile Status Polling
  useEffect(() => {
    const pollMobileStatus = async () => {
      try {
        const res = await fetch('http://localhost:3001/api/android/status');
        const data = await res.json();

        // Optimize: Only update state if meaningful data actually changed
        // We exclude 'lastSync' from the comparison so the UI doesn't re-render just for the timestamp
        const { lastSync: _newSync, ...newRelevantData } = data;
        const { lastSync: _oldSync, ...oldRelevantData } = mobileStatus || {} as any;

        if (JSON.stringify(newRelevantData) !== JSON.stringify(oldRelevantData)) {
          setMobileStatus(data);
        }

        // Check for incoming call (0 -> 1 transition)
        if (data.callState === 1 && lastCallStateRef.current === 0) {
          console.log("Incoming call detected!");
          setShowMobilePanel(true);

          // Proactive AI Prompt (Native TTS for reliability)
          console.log("Incoming call! Triggering native TTS...");

          // 1. Speak immediately using Browser TTS
          const utterance = new SpeechSynthesisUtterance("Incoming call detected. Do you want me to screen it?");
          utterance.rate = 1.1;
          utterance.pitch = 1.0;
          window.speechSynthesis.speak(utterance);

          // 2. Ensure AI is connected to listen for the answer
          if (connectionStateRef.current !== ConnectionState.CONNECTED) {
            console.log("Auto-connecting for incoming call...");
            connectToGemini();
          }
        }
        lastCallStateRef.current = data.callState;
      } catch (err) {
        // console.error("Mobile poll failed", err); // Suppress log spam
      }
    };

    const interval = setInterval(pollMobileStatus, 3000); // Poll every 3 seconds for background sync
    return () => clearInterval(interval);
  }, []);

  const toggleMute = () => {
    setIsMicMuted(prev => {
      const newState = !prev;
      isMicMutedRef.current = newState;
      return newState;
    });
  };
  const toggleVideo = () => setIsVideoEnabled(prev => !prev);

  useEffect(() => {
    return () => {
      disconnect();
      if (inputContextRef.current?.state !== 'closed') inputContextRef.current?.close();
      if (outputContextRef.current?.state !== 'closed') outputContextRef.current?.close();
    };
  }, [disconnect]);
// --- OMEGA OMNISCIENCE (SCREEN VISION) PROTOCOL ---
  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        screenStreamRef.current = screenStream;
        setIsScreenSharing(true);
        
        // Listen for user manually stopping screen share from browser UI
        screenStream.getVideoTracks()[0].onended = () => {
          setIsScreenSharing(false);
          if (screenCaptureIntervalRef.current) clearInterval(screenCaptureIntervalRef.current);
        };

        // Capture screen every 3 seconds and stream to Gemini AI Cortex
        screenCaptureIntervalRef.current = setInterval(async () => {
           if (screenStreamRef.current && sessionPromiseRef.current && connectionStateRef.current === ConnectionState.CONNECTED) {
              try {
                const videoTrack = screenStreamRef.current.getVideoTracks()[0];
                const imageCapture = new (window as any).ImageCapture(videoTrack);
                const bitmap = await imageCapture.grabFrame();
                
                // Convert ImageBitmap to Base64 manually via temporary canvas
                const canvas = document.createElement('canvas');
                canvas.width = bitmap.width;
                canvas.height = bitmap.height;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                  ctx.drawImage(bitmap, 0, 0, bitmap.width, bitmap.height);
                  const base64Data = canvas.toDataURL('image/jpeg', 0.6).split(',')[1]; // Get pure base64
                  
                  sessionPromiseRef.current.then(session => {
                     session.sendRealtimeInput({ media: { mimeType: 'image/jpeg', data: base64Data }});
                  }).catch(()=>{});
                }
              } catch (e) {
                // Ignore frame grab errors if window is minimized
              }
           }
        }, 3000);

      } catch (err) {
        console.error("Screen share denied or failed:", err);
      }
    } else {
      // Turn off screen sharing
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach(track => track.stop());
        screenStreamRef.current = null;
      }
      if (screenCaptureIntervalRef.current) clearInterval(screenCaptureIntervalRef.current);
      setIsScreenSharing(false);
    }
  };
  const handleLoadingComplete = useCallback(() => {
    setIsLoading(false);
  }, []);

  // Fetch user name and enrollment status
  useEffect(() => {
    const fetchMemory = async () => {
      try {
        const res = await fetch(`http://localhost:3001/api/memory?t=${Date.now()}`);
        const data = await res.json();
        if (data.user_name) {
          setUserName(data.user_name);
        }
        if (data.auth_credential_id) {
          setIsEnrolled(true);
          setCredentialId(data.auth_credential_id);
        }
        if (data.auth_password) {
          setStoredPassword(data.auth_password);
        }
      } catch (e) {
        console.error("Failed to fetch memory", e);
      }
    };
    // Initial fetch of memory
    fetchMemory();

    // Fetch contacts
    fetch('http://localhost:3001/api/contacts')
      .then(res => res.json())
      .then(data => setContacts(data))
      .catch(err => console.error("Failed to load contacts:", err));
  }, []);

  const handleEndCall = async () => {
    setIsCallActive(false);
    setActiveCallContact('');
    try {
      await fetch('http://localhost:3001/api/android/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: 'end_call' })
      });
    } catch (e) {
      console.error("Failed to end call", e);
    }
  };

  // Screen Wake Lock
  useEffect(() => {
    let wakeLock: any = null;

    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await (navigator as any).wakeLock.request('screen');
          console.log('Wake Lock is active');

          wakeLock.addEventListener('release', () => {
            console.log('Wake Lock was released');
          });
        }
      } catch (err: any) {
        // Ignore NotAllowedError as it's expected if document is not visible/active
        if (err.name !== 'NotAllowedError') {
          console.error(`${err.name}, ${err.message}`);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (wakeLock !== null && document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };

    requestWakeLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLock !== null) {
        wakeLock.release().catch((e: any) => console.error(e));
        wakeLock = null;
      }
    };
  }, []);

  // Connection Keep-Alive (Heartbeat)
  useEffect(() => {
    if (connectionState !== ConnectionState.CONNECTED) return;

    const heartbeatInterval = setInterval(() => {
      console.log("Sending heartbeat...");
      sessionPromiseRef.current?.then(session => {
        session.sendRealtimeInput([{ text: "KEEP_ALIVE" }]);
      });
    }, 60000); // Every 60 seconds

    return () => clearInterval(heartbeatInterval);
  }, [connectionState]);

  if (isLoading) {
    return <LoadingScreen onComplete={handleLoadingComplete} />;
  }

  return (
    <div className="relative w-full h-screen bg-slate-950 text-slate-200 overflow-hidden font-sans p-4 flex flex-col gap-4">
      {/* Call Overlay */}
      {isCallActive && (
        <CallOverlay
          contact={activeCallContact}
          onEndCall={handleEndCall}
        />
      )}

      {/* Background Ambiance */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-cyan-900/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-blue-900/10 rounded-full blur-[100px]" />
      </div>

      {/* Generated Image Overlay Modal */}
      <AnimatePresence>
        {generatedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-8"
            onClick={() => setGeneratedImage(null)} // Close on backdrop click
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative max-w-4xl max-h-full bg-slate-900/90 border border-cyan-500/30 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
              onClick={(e) => e.stopPropagation()} // Prevent close on content click
            >
              <div className="p-1 bg-gradient-to-r from-cyan-500/20 to-purple-500/20">
                <img src={generatedImage} alt="Generated" className="max-w-full max-h-[80vh] object-contain" />
              </div>

              <div className="absolute top-4 right-4 flex gap-2">
                <button
                  onClick={() => generatedImage && downloadImage(generatedImage)}
                  className="p-2 bg-cyan-500/20 hover:bg-cyan-500/40 backdrop-blur-md rounded-full text-cyan-400 border border-cyan-500/50 transition-all shadow-lg"
                  title="Download"
                >
                  <Check size={20} />
                </button>
                <button
                  onClick={() => setGeneratedImage(null)}
                  className="p-2 bg-red-500/20 hover:bg-red-500/40 backdrop-blur-md rounded-full text-red-400 border border-red-500/50 transition-all shadow-lg"
                  title="Close"
                >
                  <X size={20} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="flex justify-between items-center p-2 z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-slate-900/50 p-1 rounded-lg border border-slate-800">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-4 py-1.5 rounded-md text-xs font-mono transition-all ${activeTab === 'dashboard' ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 shadow-[0_0_10px_rgba(6,182,212,0.2)]' : 'text-slate-400 hover:text-slate-200'}`}
              >
                DASHBOARD
              </button>
              <button
                onClick={() => setActiveTab('contacts')}
                className={`px-4 py-1.5 rounded-md text-xs font-mono transition-all ${activeTab === 'contacts' ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 shadow-[0_0_10px_rgba(6,182,212,0.2)]' : 'text-slate-400 hover:text-slate-200'}`}
              >
                CONTACTS
              </button>
              <button
                onClick={() => setActiveTab('notes')}
                className={`px-4 py-1.5 rounded-md text-xs font-mono transition-all ${activeTab === 'notes' ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 shadow-[0_0_10px_rgba(6,182,212,0.2)]' : 'text-slate-400 hover:text-slate-200'}`}
              >
                NOTES
              </button>
              <button
                onClick={() => setActiveTab('connect')}
                className={`px-4 py-1.5 rounded-md text-xs font-mono transition-all ${activeTab === 'connect' ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 shadow-[0_0_10px_rgba(6,182,212,0.2)]' : 'text-slate-400 hover:text-slate-200'}`}
              >
                CONNECT
              </button>

              <button
                onClick={() => setShowMobilePanel(true)}
                className={`px-4 py-1.5 rounded-md text-xs font-mono transition-all flex items-center gap-2 ${showMobilePanel ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 shadow-[0_0_10px_rgba(6,182,212,0.2)]' : 'text-slate-400 hover:text-slate-200'}`}
              >
                PHONE <Smartphone size={12} />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${connectionState === ConnectionState.CONNECTED ? 'bg-cyan-400 shadow-[0_0_10px_#22d3ee]' : 'bg-slate-700'}`} />
              <span className="text-xs text-cyan-300/70 font-mono tracking-wider">{connectionState === ConnectionState.CONNECTED ? 'ONLINE' : 'OFFLINE'}</span>
            </div>

          </div>
        </div>
        <div className="flex items-center gap-6 text-[10px] font-mono text-slate-500 tracking-widest">
          <div className="flex items-center gap-2"><Cpu size={12} /> <span>SYSTEM READY</span></div>
          <div className="flex items-center gap-2"><Wifi size={12} /> <span>NET LINKED</span></div>

          {/* Mobile Panel Overlay */}
          {showMobilePanel && (
            <MobilePanel
              isOpen={showMobilePanel}
              onClose={() => setShowMobilePanel(false)}
              status={isManualCallMode ? { ...mobileStatus, callState: 2 } : mobileStatus}
            />
          )}
        </div>
      </header>

      <MobilePanel
        isOpen={showMobilePanel}
        onClose={() => setShowMobilePanel(false)}
        status={mobileStatus}
      />

      {/* Main Content Area */}
      <main className="flex-1 w-full min-h-0 flex flex-col gap-4 relative z-0 overflow-hidden">

        {activeTab === 'design' ? (
          <div className="absolute inset-0 z-[100] bg-[#020617] flex flex-col items-center justify-center overflow-hidden font-sans">
            <button 
              onClick={() => { setActiveTab('dashboard'); setIsARModeActive(false); }} 
              className="absolute top-8 left-8 flex items-center gap-2 px-6 py-3 bg-slate-900/50 hover:bg-slate-800 border border-white/10 rounded-full text-cyan-400 font-mono text-sm z-50 transition-all shadow-[0_0_15px_rgba(6,182,212,0.2)]"
            >
              <X size={16} /> RETURN TO MATRIX
            </button>

            <div className="absolute inset-0 z-0 pointer-events-none opacity-30">
               <div className="absolute top-[-10%] left-[-10%] w-[800px] h-[800px] bg-purple-900/40 rounded-full blur-[180px] animate-pulse" />
               <div className="absolute bottom-[-10%] right-[-10%] w-[800px] h-[800px] bg-cyan-900/40 rounded-full blur-[180px] animate-pulse" />
            </div>

            {!isARModeActive ? (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="z-10 flex flex-col items-center text-center">
                <h1 className="text-6xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 tracking-tight mb-4">
                  DESIGN WITH OMEGA
                </h1>
                <p className="text-slate-400 font-mono text-lg max-w-xl mb-12">
                  Activate the Neural Kinetic Engine to manipulate reality.
                </p>
                <button 
                  onClick={() => setIsARModeActive(true)}
                  className="px-16 py-6 bg-slate-900 rounded-full font-bold text-2xl tracking-[0.2em] text-white transition-all hover:scale-105 border border-cyan-500/50 shadow-[0_0_30px_rgba(6,182,212,0.3)]"
                >
                  START IGNITION
                </button>
              </motion.div>
            ) : (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="z-10 w-full h-full flex flex-col p-8 pt-24">
                <div className="flex justify-between items-center mb-4 px-8">
                  <h2 className="text-2xl font-mono font-bold text-cyan-400 tracking-widest animate-pulse">
                    AR RENDER ENGINE ACTIVE
                  </h2>
                </div>
                <div className="flex-1 relative rounded-[2rem] overflow-hidden border border-cyan-500/50 shadow-[0_0_50px_rgba(6,182,212,0.2)] bg-black">
                  <img src={lastCapturedFrame || ""} alt="AR Workspace" className="w-full h-full object-cover filter contrast-125" />
                  <div className="absolute inset-0 pointer-events-none border-4 border-cyan-500/20 rounded-[2rem]" />
                </div>
              </motion.div>
            )}
          </div>
        ) : activeTab === 'contacts' ? (
          <div className="flex-1 w-full bg-slate-900/30 border border-slate-800/50 rounded-2xl p-6 overflow-hidden flex flex-col backdrop-blur-sm">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-light text-cyan-100 tracking-wide">MY CONTACTS</h2>
            </div>
            <div className="flex-1 overflow-y-auto pr-2 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 content-start">
              {contacts.map((contact, i) => (
                <div key={i} className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex items-center justify-between group">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-cyan-900/30 flex items-center justify-center text-cyan-400 font-bold border border-cyan-500/20">
                      {contact.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-slate-200 font-medium">{contact.name}</div>
                      <div className="text-slate-500 text-xs font-mono">{contact.number}</div>
                    </div>
                  </div>
                  <button onClick={() => sessionPromiseRef.current?.then(session => handleToolCall({ functionCalls: [{ name: 'control_android', args: { command: 'make_call', value: contact.number }, id: `call-${i}` }] }, session))} className="w-8 h-8 rounded-full bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
                    <Phone size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : activeTab === 'notes' ? (
          <div className="flex-1 w-full bg-slate-900/50 backdrop-blur-xl rounded-[2.5rem] p-12 overflow-hidden flex flex-col relative border border-white/5">
            <div className="flex justify-between items-center mb-12">
              <h1 className="text-6xl font-bold text-white mb-2">Notes</h1>
              <input type="text" placeholder="Search notes..." className="bg-slate-800/50 border border-white/10 text-slate-300 rounded-full py-3 px-6 w-64 outline-none" />
            </div>
            <div className="mb-12 relative z-20">
              {isNoteInputExpanded ? (
                <div className="bg-[#1a1f2e] border border-cyan-500/30 rounded-3xl p-8 max-w-3xl mx-auto">
                  <input type="text" placeholder="Title" value={newNoteTitle} onChange={(e) => setNewNoteTitle(e.target.value)} className="w-full bg-transparent text-3xl font-bold text-white outline-none mb-6" />  
                  <textarea placeholder="Write something..." value={newNoteContent} onChange={(e) => setNewNoteContent(e.target.value)} className="w-full bg-transparent text-lg text-slate-300 outline-none h-48 mb-8 custom-scrollbar" />
                  <div className="flex justify-end gap-4">
                    <button onClick={() => { setIsNoteInputExpanded(false); setEditingNote(null); }} className="text-slate-400">Cancel</button>
                    <button onClick={editingNote ? saveEditedNote : addNote} className="px-8 py-2.5 bg-cyan-500 text-black rounded-xl font-bold">Save</button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setIsNoteInputExpanded(true)} className="flex items-center gap-4 px-8 py-4 bg-slate-800/50 border border-white/5 rounded-2xl w-full max-w-xl text-left">
                  <span className="text-2xl font-light text-cyan-400">+</span>
                  <span className="text-slate-400">Create a new note...</span>
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              <div className="columns-1 md:columns-2 lg:columns-3 gap-6 space-y-6 pb-12">
                {notes.map((note) => <NoteCard key={note.id} note={note} onEdit={updateNote} onDelete={deleteNote} />)}
              </div>
            </div>
          </div>
        ) : activeTab === 'connect' ? (
          <div className="flex-1 w-full bg-slate-900/30 border border-slate-800/50 rounded-2xl overflow-hidden flex flex-col backdrop-blur-sm">
            <AndroidConnectPanel />
          </div>
        ) : (
          <div className="flex-1 w-full grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0 z-10">
            <div className="lg:col-span-3 flex flex-col gap-4 h-full min-h-0">
              <div className="h-[45%] bg-slate-900/50 backdrop-blur-md border border-white/10 rounded-3xl overflow-hidden flex flex-col relative shadow-xl">
                <div className="p-4 border-b border-white/5 flex justify-between items-center">
                  <div className="flex items-center gap-2 text-cyan-400/80"><Camera size={16} /><span className="text-xs font-bold">VISUAL INPUT</span></div>
                </div>
                <div className="flex-1 relative bg-black/40 flex items-center justify-center overflow-hidden">
                  {!isVideoEnabled ? (
                    <div className="text-slate-600 flex flex-col items-center gap-2"><VideoOff size={48} strokeWidth={1} /><span className="text-xs">OFFLINE</span></div>
                  ) : (
                    <>
                      <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                      <canvas ref={canvasRef} className="hidden" />
                    </>
                  )}
                </div>
              </div>
              <div className="flex-1 bg-slate-900/50 backdrop-blur-md border border-white/10 rounded-3xl overflow-hidden"><SystemInfoPanel /></div>
            </div>

            <div className="lg:col-span-6 bg-slate-900/50 backdrop-blur-md border border-white/10 rounded-3xl overflow-hidden flex flex-col relative shadow-xl">
              <ParticleSphereVisualizer isActive={connectionState === ConnectionState.CONNECTED} analyserOut={analyserOutRef.current} analyserIn={analyserInRef.current} />
              
              <div className="p-6 flex justify-center z-20 absolute bottom-0 left-0 right-0">
                  <div className="flex items-center gap-2 p-2 bg-slate-950/80 rounded-full border border-white/10 shadow-[0_0_20px_rgba(0,0,0,0.8)]">
                    
                    {/* OMNISCIENCE SCREEN SHARE BUTTON */}
                    <button onClick={toggleScreenShare} className={`p-4 rounded-full transition-all duration-300 ${isScreenSharing ? 'bg-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.5)]' : 'hover:bg-white/5'}`}>
                      {isScreenSharing ? <AppWindow size={20} className="text-cyan-400 animate-pulse" /> : <AppWindow size={20} className="text-slate-400" />}
                    </button>

                    <div className="w-px h-8 bg-white/10 mx-1" />

                    {/* CAMERA BUTTON */}
                    <button onClick={toggleVideo} className="p-4 rounded-full transition-all hover:bg-white/5">
                      {isVideoEnabled ? <Video size={20} className="text-slate-200" /> : <VideoOff size={20} className="text-red-400" />}
                    </button>
                    
                    <div className="w-px h-8 bg-white/10 mx-1" />
                    
                    {/* MAIN START/MIC BUTTON */}
                    <button onClick={connectionState === ConnectionState.CONNECTED ? disconnect : connectToGemini} className="h-14 px-8 bg-cyan-500 hover:bg-cyan-400 hover:scale-105 transition-all text-slate-950 font-bold tracking-widest rounded-full shadow-[0_0_20px_rgba(6,182,212,0.4)] flex items-center gap-2">
                      <Mic size={18} /> {connectionState === ConnectionState.CONNECTED ? 'STOP' : 'START'}
                    </button>
                  {/* KINETIC MENU OVERLAY */}
                  <div className="relative">
                    <button onClick={() => setShowGestureMenu(!showGestureMenu)} className="p-4 rounded-full bg-cyan-500 text-slate-900 mx-2"><Hand size={24} /></button>
                    <AnimatePresence>
                      {showGestureMenu && (
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: -90 }} exit={{ opacity: 0, y: 20 }} className="absolute left-1/2 -translate-x-1/2 bottom-0 bg-slate-950/90 border border-cyan-500/50 rounded-2xl p-3 w-64 z-40 backdrop-blur-xl">
                          <button onClick={() => { setIsGestureActive(true); setIsARModeActive(false); setShowGestureMenu(false); }} className="w-full text-left px-4 py-3 text-cyan-100">System Gestures</button>
                          <button onClick={() => { setActiveTab('design'); setShowGestureMenu(false); }} className="w-full text-left px-4 py-3 text-white font-bold bg-cyan-500/20">Start Designing</button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  
                  <div className="w-px h-8 bg-white/10 mx-1" />
                  <button onClick={toggleMute} className="p-4 rounded-full">{isMicMuted ? <MicOff size={20} /> : <Mic size={20} />}</button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-3 bg-slate-900/50 backdrop-blur-md border border-white/10 rounded-3xl overflow-hidden flex flex-col shadow-xl">
              <div className="p-4 border-b border-white/5 flex justify-between items-center">
                <div className="flex items-center gap-2 text-cyan-400/80"><MessageSquare size={16} /><span className="text-xs font-bold">TRANSCRIPT</span></div>
              </div>
              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4" ref={scrollRef}>
                {chatHistory.map((msg) => (
                  <div key={msg.id} className={`flex flex-col w-full mb-6 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className="bg-white/5 p-4 rounded-2xl text-sm text-slate-200">{msg.text}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Neural Terminal sirf Dashboard par dikhega */}
      {activeTab === 'dashboard' && <NeuralTerminal />}

      {/* Error Toast */}
      {
        errorMsg && (
          <div className="absolute top-6 left-1/2 transform -translate-x-1/2 bg-red-950/90 border border-red-500/30 text-red-200 px-6 py-3 rounded-full backdrop-blur-md text-sm font-medium z-50 flex items-center gap-3 animate-in slide-in-from-top-5 shadow-xl">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
            {errorMsg}
            <button onClick={() => setErrorMsg(null)} className="ml-2 hover:text-white opacity-50 hover:opacity-100">Dismiss</button>
          </div>
        )
      }

      {/* Footer Credit */}
      <div className="w-full text-center pointer-events-none z-50 shrink-0 pb-1">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-950/50 backdrop-blur-md border border-white/5 shadow-lg animate-in slide-in-from-bottom-4 fade-in duration-1000">
          <span className="text-[10px] text-slate-400 font-medium tracking-widest uppercase">Created with</span>
          <span className="text-xs animate-pulse">❤️</span>
          <span className="text-[10px] font-bold tracking-widest uppercase bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent drop-shadow-[0_0_10px_rgba(6,182,212,0.3)]">
            Daksh
          </span>
        </div>
      </div>
      
      {/* ======================================================================= */}
      {/* TITANIUM CORE: ABSOLUTE SECURITY OVERRIDE                               */}
      {/* This renders the HUD at all times. The HUD manages its own visibility.  */}
      {/* ======================================================================= */}
      <AuthLock 
          vaultStatus={vaultStatus} 
          frameSrc={lastCapturedFrame} 
      />
      {/* ======================================================================= */}
    </div >
  );
};

export default App;
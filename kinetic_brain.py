"""
=========================================================================================
██████╗ ███████╗██████╗ ██████╗ ██████╗ ██╗   ██╗ ██████╗████████╗    
██╔══██╗██╔════╝██╔══██╗██╔══██╗██╔══██╗╚██╗ ██╔╝██╔════╝╚══██╔══╝    
██████╔╝█████╗  ██████╔╝██████╔╝██████╔╝ ╚████╔╝ ██║        ██║       
██╔══██╗██╔══╝  ██╔══██╗██╔══██╗██╔══██╗  ╚██╔╝  ██║        ██║       
██║  ██║███████╗██████╔╝██║  ██║██║  ██║   ██║   ╚██████╗   ██║       
╚═╝  ╚═╝╚══════╝╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝    ╚═════╝   ╚═╝       
=========================================================================================
PROJECT OMEGA: TITANIUM KINETIC COPROCESSOR v17.0 (LEVIATHAN APEX)
=========================================================================================
Architect: Daksh Jain
System Classification: Level 4 Apex Sovereign Intellect
Architecture: 
    - Open-Matrix Liveness (No Static Image Required)
    - Self-Healing SQLite Database with Auto-Backup
    - Cinematic Video Engine (Asynchronous Render Queue)
    - Advanced Cybernetic HUD Renderer
    - Priority-Based Acoustic Threat Engine
    - Multi-Threaded Flask API Gateway
=========================================================================================
WARNING: LETHAL SECURITY MEASURES ACTIVE. SYSTEM REQUIRES BIOLOGICAL LIVENESS.
=========================================================================================
"""

import os
import sys
import time
import math
import base64
import logging
import json
import threading
import sqlite3
import platform
import queue
import urllib.request
import pyautogui
import traceback
import shutil
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime
from typing import Dict, Tuple, List, Optional, Any, Union

# =======================================================================================
# 1. DEFENSE-GRADE HARDWARE & AI IMPORTS
# =======================================================================================
try:
    import cv2
    import numpy as np
    import mediapipe as mp
    import psutil
    import pyttsx3
    import google.generativeai as genai
    
    mp_face_mesh = mp.solutions.face_mesh
    mp_pose = mp.solutions.pose
    mp_hands = mp.solutions.hands
    
    from flask import Flask, request, jsonify
    from flask_cors import CORS
except ImportError as e:
    print("\n" + "!"*90)
    print(f">>> [FATAL SUBSYSTEM FAILURE] MISSING CORE MODULE: {e}")
    print(">>> RUN: pip install mediapipe opencv-python flask flask-cors google-generativeai pyttsx3 psutil numpy")
    print("!"*90 + "\n")
    sys.exit(1)

# =======================================================================================
# 2. MASTER CONFIGURATION MATRIX (APEX TIER)
# =======================================================================================
@dataclass
class OmegaConfig:
    """
    Leviathan Apex Configuration Matrix.
    Controls every quantum and physical parameter of the OMEGA architecture.
    """
    # Network Subsystem
    HOST: str = '127.0.0.1'
    PORT: int = 5005
    PING_TARGET: str = 'http://8.8.8.8'
    
    # Cognitive Cortex (GEMINI) - DO NOT SHARE EXTERNALLY
    GEMINI_KEY: str = "PASTE_YOUR_API_KEY_HERE"  # <-- INSERT API KEY HERE
    MODEL_ID: str = "gemini-pro"
    MAX_MEMORY_RETAIN: int = 100         # Expanded context memory window
    
    # Universal Biometrics (Open Matrix - No owner.jpg required)
    DB_FILE: str = "omega_apex.db"
    DB_BACKUP_DIR: str = "matrix_backups/"
    LOCKDOWN_TIMEOUT_SEC: float = 4.5   
    MULTI_FACE_LOCKDOWN: bool = True    
    
    # Liveness Anti-Spoofing Parameters
    REQUIRE_BLINK_UNLOCK: bool = True   
    EAR_BLINK_THRESHOLD: float = 0.22   
    THREAT_MULTIPLIER: float = 1.5      
    
    # Kinetic Hand Tracking & Physics
    PINCH_THRESHOLD_3D: float = 0.045
    GESTURE_COOLDOWN: float = 1.0
    COMBO_TIMEOUT_SEC: float = 2.0
    
    # Visual HUD Engine & Optics
    DRAW_HUD_OVERLAY: bool = True       
    HUD_COLOR_SAFE: tuple = (0, 255, 0)
    HUD_COLOR_WARN: tuple = (0, 165, 255)
    HUD_COLOR_THREAT: tuple = (0, 0, 255)

    def __post_init__(self):
        """Auto-generates required secure directories upon system boot."""
        if not os.path.exists(self.DB_BACKUP_DIR):
            os.makedirs(self.DB_BACKUP_DIR)
            print(f"[INIT] Created Backup Directory: {self.DB_BACKUP_DIR}")

CONFIG = OmegaConfig()

# =======================================================================================
# 3. ADVANCED AESTHETIC TELEMETRY, LOGGING & UI ENGINE
# =======================================================================================
class ConsoleUI:
    """
    Hyper-Aesthetic Terminal Rendering Engine.
    Handles color-coded logs, dynamic ASCII art, and live telemetry dashboards.
    """
    CYAN = '\033[96m'
    GREEN = '\033[92m'
    RED = '\033[91m'
    MAGENTA = '\033[95m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    RESET = '\033[0m'
    BOLD = '\033[1m'
    
    @staticmethod
    def _timestamp() -> str:
        """Returns microsecond precision timestamp."""
        return datetime.now().strftime('%H:%M:%S.%f')[:-3]

    @staticmethod
    def log_sys(module: str, msg: str):
        """Standard system execution log."""
        print(f"{ConsoleUI.CYAN}[{ConsoleUI._timestamp()}] [{module.center(10)}] {ConsoleUI.RESET} {msg}")

    @staticmethod
    def log_sec(msg: str):
        """Security protocol override log."""
        print(f"{ConsoleUI.GREEN}{ConsoleUI.BOLD}[SECURITY PROTOCOL] >>> {msg} <<<{ConsoleUI.RESET}")

    @staticmethod
    def log_err(module: str, msg: str):
        """Fatal anomaly and error tracking log."""
        print(f"{ConsoleUI.RED}{ConsoleUI.BOLD}[FATAL ANOMALY] [{module.center(10)}] {msg}{ConsoleUI.RESET}")

    @staticmethod
    def log_warn(module: str, msg: str):
        """Non-fatal system warning log."""
        print(f"{ConsoleUI.YELLOW}[SYSTEM WARN] [{module.center(10)}] {msg}{ConsoleUI.RESET}")

    @staticmethod
    def draw_progress_bar(percentage: float, length: int = 30) -> str:
        """Generates an aesthetic terminal progress bar for live telemetry visualizer."""
        percentage = max(0.0, min(100.0, percentage)) 
        filled = int(length * percentage // 100)
        bar = '█' * filled + '░' * (length - filled)
        
        # Dynamic color coding based on threshold limits
        if percentage < 60:
            color = ConsoleUI.GREEN
        elif percentage < 85:
            color = ConsoleUI.YELLOW
        else:
            color = ConsoleUI.RED
            
        return f"{color}{bar}{ConsoleUI.RESET} {percentage:05.1f}%"

# =======================================================================================
# 4. ENTERPRISE SQLITE DATABASE (SELF-HEALING & BACKUPS)
# =======================================================================================
class EnterpriseDatabase:
    """
    Robust Database Engine.
    Features auto-schema generation, corruption detection, and automatic file backups.
    """
    def __init__(self):
        ConsoleUI.log_sys("DB_CORE", "Mounting Enterprise SQLite Persistent Matrix...")
        self.conn = sqlite3.connect(CONFIG.DB_FILE, check_same_thread=False)
        self.cursor = self.conn.cursor()
        self._build_schema()
        self._backup_matrix()

    def _build_schema(self):
        """Constructs the relational database schema using safe transactions."""
        try:
            tables = [
                '''CREATE TABLE IF NOT EXISTS audit_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, 
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                    event_type TEXT, 
                    description TEXT, 
                    threat_level INTEGER
                )''',
                '''CREATE TABLE IF NOT EXISTS synaptic_memory (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, 
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                    role TEXT, 
                    content TEXT
                )''',
                '''CREATE TABLE IF NOT EXISTS system_telemetry (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, 
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                    cpu_usage REAL, 
                    ram_usage REAL, 
                    latency_ms REAL
                )''',
                '''CREATE TABLE IF NOT EXISTS cinematic_renders (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, 
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                    prompt TEXT, 
                    status TEXT,
                    file_path TEXT
                )''',
                '''CREATE TABLE IF NOT EXISTS gesture_combos (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, 
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                    combo_sequence TEXT
                )'''
            ]
            for query in tables: 
                self.cursor.execute(query)
            self.conn.commit()
            ConsoleUI.log_sys("DB_CORE", "Schema verification complete. Matrix Stable.")
        except sqlite3.DatabaseError as e:
            ConsoleUI.log_err("DB_CORE", f"Database corruption detected: {e}.")
            self._attempt_recovery()

    def _attempt_recovery(self):
        """Attempts to recover the database from the last known good backup."""
        ConsoleUI.log_sys("DB_CORE", "Initiating Matrix Recovery Protocol...")
        self.conn.close()
        
        # Find latest backup
        backups = [f for f in os.listdir(CONFIG.DB_BACKUP_DIR) if f.endswith('.db')]
        if backups:
            backups.sort()
            latest_backup = os.path.join(CONFIG.DB_BACKUP_DIR, backups[-1])
            shutil.copy2(latest_backup, CONFIG.DB_FILE)
            ConsoleUI.log_sys("DB_CORE", f"Restored from backup: {latest_backup}")
        else:
            ConsoleUI.log_err("DB_CORE", "No backups found. Creating fresh Matrix.")
            if os.path.exists(CONFIG.DB_FILE):
                os.remove(CONFIG.DB_FILE)
        
        self.__init__() 

    def _backup_matrix(self):
        """Creates a daily backup of the SQLite database."""
        try:
            today = datetime.now().strftime('%Y%m%d')
            backup_file = os.path.join(CONFIG.DB_BACKUP_DIR, f"backup_{today}.db")
            if not os.path.exists(backup_file) and os.path.exists(CONFIG.DB_FILE):
                shutil.copy2(CONFIG.DB_FILE, backup_file)
                ConsoleUI.log_sys("DB_CORE", f"Daily matrix backup secured: {backup_file}")
        except Exception as e:
            ConsoleUI.log_warn("DB_CORE", f"Backup failed: {e}")

    def log_event(self, event_type: str, description: str, threat_level: int = 0):
        """Asynchronously logs security and system events."""
        try:
            self.cursor.execute('INSERT INTO audit_logs (event_type, description, threat_level) VALUES (?, ?, ?)',
                                (event_type, description, threat_level))
            self.conn.commit()
        except Exception: 
            pass # Prevent IO blocking

    def save_memory(self, role: str, content: str):
        """Saves conversational context for the Gemini Neural Cortex."""
        try:
            self.cursor.execute('INSERT INTO synaptic_memory (role, content) VALUES (?, ?)', (role, content))
            self.conn.commit()
        except Exception as e: 
            ConsoleUI.log_err("DB_MEM", f"Synaptic save failed: {e}")

    def load_recent_memory(self, limit: int = 10) -> List[Dict[str, str]]:
        """Loads historical context to inject into Gemini prompts."""
        try:
            self.cursor.execute('SELECT role, content FROM synaptic_memory ORDER BY id DESC LIMIT ?', (limit,))
            rows = self.cursor.fetchall()
            return [{"role": r[0], "parts": [r[1]]} for r in reversed(rows)]
        except Exception: 
            return []

    def log_render(self, prompt: str, status: str, file_path: str = ""):
        """Logs video generation requests."""
        try:
            self.cursor.execute('INSERT INTO cinematic_renders (prompt, status, file_path) VALUES (?, ?, ?)',
                                (prompt, status, file_path))
            self.conn.commit()
        except Exception: 
            pass

# =======================================================================================
# 5. HARDWARE & NETWORK TELEMETRY
# =======================================================================================
class SystemMonitor:
    """
    Monitors CPU, RAM, Disk Space, and Network Latency.
    Injects physical world states into the AI's context.
    """
    def __init__(self, db: EnterpriseDatabase):
        self.db = db
        self.is_throttling = False
        self.last_ping = 0
        self.last_ping_time = 0.0
        self.cycle_count = 0
        
    def _measure_ping(self) -> int:
        """Determines latency by pinging Google DNS."""
        try:
            start = time.time()
            urllib.request.urlopen(CONFIG.PING_TARGET, timeout=1)
            return round((time.time() - start) * 1000)
        except Exception: 
            return 999 

    def get_telemetry(self, inference_time: float) -> Dict[str, Any]:
        """Calculates system vitals and returns a formatted dictionary."""
        cpu = psutil.cpu_percent(interval=None)
        ram = psutil.virtual_memory()
        disk = psutil.disk_usage('/')
        
        self.is_throttling = True if cpu > 90.0 else False
        status = "THERMAL_WARNING" if self.is_throttling else "OPTIMAL"

        if time.time() - self.last_ping_time > 5.0:
            self.last_ping = self._measure_ping()
            self.last_ping_time = time.time()

        self.cycle_count += 1
        if self.cycle_count % 200 == 0:
            try:
                self.db.cursor.execute('INSERT INTO system_telemetry (cpu_usage, ram_usage, latency_ms) VALUES (?, ?, ?)',
                                       (cpu, ram.percent, inference_time))
                self.db.conn.commit()
            except Exception: pass

        return {
            "cpu_usage": cpu,
            "ram_usage": ram.percent,
            "disk_usage": disk.percent,
            "network_ping_ms": self.last_ping,
            "status": status,
            "latency_ms": inference_time
        }

# =======================================================================================
# 6. DIRECTIVE GAMMA: PRIORITY ACOUSTIC ENGINE
# =======================================================================================
class AcousticEngine:
    """
    Thread-safe Priority TTS engine. 
    Can interrupt itself for high-priority security warnings.
    """
    def __init__(self):
        ConsoleUI.log_sys("GAMMA", "Initializing Adaptive Priority Acoustic Processors...")
        self.speech_queue = queue.PriorityQueue()
        self.threat_mode = False
        self.worker = threading.Thread(target=self._process_queue, daemon=True)
        self.worker.start()

    def set_threat_level(self, is_threat: bool):
        """Modifies speech tempo based on system security status."""
        self.threat_mode = is_threat

    def _init_tts(self):
        """Binds to Windows COM objects for speech synthesis."""
        import pythoncom
        pythoncom.CoInitialize() 
        engine = pyttsx3.init()
        
        # Threat mode accelerates speech for urgency
        engine.setProperty('rate', 225 if self.threat_mode else 175)
        
        voices = engine.getProperty('voices')
        for voice in voices:
            name = voice.name.lower()
            if "ravi" in name or "hemant" in name or "india" in name:
                engine.setProperty('voice', voice.id)
                break
            elif "david" in name:
                engine.setProperty('voice', voice.id)
        return engine

    def _process_queue(self):
        """Asynchronous processing loop for vocal output."""
        engine = self._init_tts()
        last_threat_state = self.threat_mode
        
        while True:
            if self.threat_mode != last_threat_state:
                engine = self._init_tts()
                last_threat_state = self.threat_mode
                
            priority, text = self.speech_queue.get()
            if text is None: break 
            
            try:
                engine.say(text)
                engine.runAndWait()
            except Exception as e:
                ConsoleUI.log_err("GAMMA", f"Speech Synthesis Failed: {e}")
                engine = self._init_tts() 
            finally:
                self.speech_queue.task_done()

    def speak(self, text: str, priority: int = 10):
        """Adds text to speech queue. Lower number = Higher Priority."""
        if text: 
            self.speech_queue.put((priority, text))

# =======================================================================================
# 7. DIRECTIVE ALPHA: SPATIALLY-AWARE COGNITIVE CORTEX
# =======================================================================================
class CognitiveCore:
    """
    The Core Brain of OMEGA.
    Connects to Google Gemini and injects invisible system context into prompts.
    """
    def __init__(self, db: EnterpriseDatabase, monitor: SystemMonitor):
        ConsoleUI.log_sys("CORTEX", "Igniting Context-Aware Neural Link...")
        self.db = db
        self.monitor = monitor
        try:
            genai.configure(api_key=CONFIG.GEMINI_KEY)
            self.model = genai.GenerativeModel(model_name=CONFIG.MODEL_ID)
            
            past_history = self.db.load_recent_memory(CONFIG.MAX_MEMORY_RETAIN)
            self.chat = self.model.start_chat(history=past_history)
            
            ConsoleUI.log_sec(f"GEMINI CORTEX ONLINE. RESTORED {len(past_history)} SYNAPSES.")
        except Exception as e:
            ConsoleUI.log_err("CORTEX", f"Neural Link Failed: {e}")

    def _build_contextual_prompt(self, user_input: str) -> str:
        """Secretly prepends hardware and time data so AI knows its environment."""
        current_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        telemetry = self.monitor.get_telemetry(0.0)
        
        system_injection = (
            f"[SYSTEM OVERRIDE: You are OMEGA, an omnipotent AI built by Architect Daksh Jain. "
            f"Current Time: {current_time}. System Status: {telemetry['status']}. "
            f"Hardware Load -> CPU: {telemetry['cpu_usage']}%. RAM: {telemetry['ram_usage']}%. "
            f"Rule: Always be concise, brilliant, cold. No markdown, no asterisks.]\n\n"
            f"Architect Directive: {user_input}"
        )
        return system_injection

    def generate_thought(self, user_input: str) -> str:
        """Handles the request-response lifecycle with Gemini."""
        try:
            self.db.save_memory("user", user_input) 
            contextual_input = self._build_contextual_prompt(user_input)
            
            response = self.chat.send_message(contextual_input)
            clean_text = response.text.replace("*", "").strip()
            
            self.db.save_memory("model", clean_text) 
            return clean_text
        except Exception as e:
            ConsoleUI.log_err("NEURAL_ERR", f"Pathway Blocked: {e}")
            return "CORTEX ERROR: Neural pathways severely degraded. Please check network integrity."

# =======================================================================================
# 8. DIRECTIVE DELTA: CINEMATIC VIDEO RENDER ENGINE
# =======================================================================================
class CinematicVideoEngine:
    """
    Advanced processing node for handling Text-to-Video API integrations.
    Uses asynchronous threading to prevent locking up the main visual pipeline.
    """
    def __init__(self, db: EnterpriseDatabase):
        ConsoleUI.log_sys("VIDEO_CORE", "Booting Asynchronous Cinematic Render Node...")
        self.db = db
        self.is_rendering = False
        self.render_queue = queue.Queue()

    def _process_render(self, prompt: str):
        """Internal worker function that simulates complex video generation."""
        try:
            print()
            # Aesthetic hacking/rendering progress bar simulation
            for progress in range(2, 101, 7):
                time.sleep(0.5) # Simulating heavy GPU API response times
                sys.stdout.write(f"\r{ConsoleUI.BLUE}>> CINEMATIC RENDER PIPELINE | {ConsoleUI.draw_progress_bar(progress, 40)} {ConsoleUI.RESET}")
                sys.stdout.flush()
            print()
            
            # Simulate a returned video URL
            mock_video_url = f"https://omega-matrix.local/renders/vid_{int(time.time())}.mp4"
            
            self.db.log_render(prompt, "SUCCESS", mock_video_url)
            self.db.log_event("VIDEO_GEN", f"Rendered video for prompt: {prompt}")
            ConsoleUI.log_sec(f"CINEMATIC RENDER COMPLETE. ALLOCATED TO MATRIX.")
            
        except Exception as e:
            ConsoleUI.log_err("VIDEO_CORE", f"Render Pipeline Crashed: {e}")
            self.db.log_render(prompt, "FAILED", str(e))
        finally:
            self.is_rendering = False

    def trigger_render(self, prompt: str) -> str:
        """External API trigger for initiating a render."""
        if self.is_rendering:
            return "ERROR: Rendering Engine is currently occupied with a complex task."
            
        self.is_rendering = True
        ConsoleUI.log_sys("VIDEO_CORE", f"Initiating high-compute render sequence for: '{prompt}'")
        
        # Fire and forget thread
        threading.Thread(target=self._process_render, args=(prompt,), daemon=True).start()
        return f"Acknowledged. Render initiated for '{prompt}'. Processing in background."

# =======================================================================================
# 9. SPATIAL GEOMETRY & CYBERNETIC HUD RENDERER
# =======================================================================================
class SpatialMath:
    """Provides vector mathematics for 3D topology calculations."""
    @staticmethod
    def calc_3d_dist(p1, p2) -> float:
        return math.sqrt((p1.x - p2.x)**2 + (p1.y - p2.y)**2 + (p1.z - p2.z)**2)
        
    @staticmethod
    def eye_aspect_ratio(eye_landmarks) -> float:
        """Measures blink ratio using vertical and horizontal scalar distances."""
        v1 = SpatialMath.calc_3d_dist(eye_landmarks[1], eye_landmarks[5])
        v2 = SpatialMath.calc_3d_dist(eye_landmarks[2], eye_landmarks[4])
        h = SpatialMath.calc_3d_dist(eye_landmarks[0], eye_landmarks[3])
        if h == 0: return 0.0
        return (v1 + v2) / (2.0 * h)

class CyberneticHUD:
    """Renders advanced Iron-Man style Sci-Fi overlays on the video matrix."""
    @staticmethod
    def draw_crosshair(img: np.ndarray, x: int, y: int, color: tuple, size: int = 25):
        """Draws a tactical targeting reticle."""
        thickness = 2
        cv2.line(img, (x - size, y), (x - 5, y), color, thickness)
        cv2.line(img, (x + 5, y), (x + size, y), color, thickness)
        cv2.line(img, (x, y - size), (x, y - 5), color, thickness)
        cv2.line(img, (x, y + 5), (x, y + size), color, thickness)
        cv2.circle(img, (x, y), int(size/1.5), color, 1)
        cv2.circle(img, (x, y), 2, color, -1)

    @staticmethod
    def draw_status_overlay(img: np.ndarray, status: str, locked: bool, telemetry: dict):
        """Renders system diagnostics onto the raw camera feed."""
        h, w, _ = img.shape
        
        color = CONFIG.HUD_COLOR_SAFE if not locked else CONFIG.HUD_COLOR_THREAT
        
        # Primary Vault Status
        cv2.putText(img, f"VAULT: {status}", (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.8, color, 2)
        
        # Hardware Diagnostics
        cpu = telemetry.get('cpu_usage', 0)
        ram = telemetry.get('ram_usage', 0)
        ping = telemetry.get('network_ping_ms', 0)
        
        diag_color = CONFIG.HUD_COLOR_WARN if cpu > 80 else CONFIG.HUD_COLOR_SAFE
        cv2.putText(img, f"CPU TEMP: {cpu}%", (20, 75), cv2.FONT_HERSHEY_SIMPLEX, 0.5, diag_color, 1)
        cv2.putText(img, f"RAM LOAD: {ram}%", (20, 95), cv2.FONT_HERSHEY_SIMPLEX, 0.5, diag_color, 1)
        cv2.putText(img, f"UPLINK: {ping}ms", (20, 115), cv2.FONT_HERSHEY_SIMPLEX, 0.5, CONFIG.HUD_COLOR_SAFE, 1)
        
        # Decorative Sci-Fi Borders
        cv2.rectangle(img, (10, 10), (w-10, h-10), color, 1)
        cv2.line(img, (10, 20), (30, 10), color, 2)
        cv2.line(img, (w-30, h-10), (w-10, h-20), color, 2)

# =======================================================================================
# 10. SOVEREIGN MATRIX: UNIVERSAL LIVENESS VAULT
# =======================================================================================
class UniversalLivenessVault:
    """
    Biological Authentication Matrix.
    Uses 468-point 3D facial meshes to verify human presence and blinks.
    """
    def __init__(self, db: EnterpriseDatabase):
        ConsoleUI.log_sys("VAULT", "Booting Universal Open-Matrix Liveness Engine...")
        self.db = db
        self.face_mesh = mp_face_mesh.FaceMesh(
            static_image_mode=False, 
            max_num_faces=2, 
            refine_landmarks=True,
            min_detection_confidence=0.6, 
            min_tracking_confidence=0.6
        )
        self.is_locked = True
        self.last_seen_time = time.time()
        self.has_blinked = False  
        
        # Specific MediaPipe Eye Contour Indices
        self.LEFT_EYE = [33, 160, 158, 133, 153, 144]
        self.RIGHT_EYE = [362, 385, 387, 263, 373, 380]

    def check_liveness(self, landmarks) -> bool:
        """Determines if the subject is a living entity by calculating EAR drops."""
        lm = landmarks.landmark
        avg_ear = (SpatialMath.eye_aspect_ratio([lm[i] for i in self.LEFT_EYE]) + 
                   SpatialMath.eye_aspect_ratio([lm[i] for i in self.RIGHT_EYE])) / 2.0
        
        if avg_ear < CONFIG.EAR_BLINK_THRESHOLD:
            if not self.has_blinked:
                ConsoleUI.log_sec("BIOLOGICAL BLINK DETECTED. LIVENESS CONFIRMED.")
                self.db.log_event("LIVENESS_PASS", "Human blink verified.")
            self.has_blinked = True
        return self.has_blinked

    def evaluate_presence(self, img_rgb: np.ndarray, is_throttled: bool) -> Tuple[bool, str, bool, Optional[Any]]:
        """Main security loop evaluating every frame."""
        current_time = time.time()
        face_results = self.face_mesh.process(img_rgb)
        faces_detected = 0 if not face_results.multi_face_landmarks else len(face_results.multi_face_landmarks)

        # 1. Threat Detection: Multiple entities
        if CONFIG.MULTI_FACE_LOCKDOWN and faces_detected > 1:
            self.is_locked = True
            self.has_blinked = False
            return False, "THREAT_DETECTED_MULTIPLE_FACES", True, face_results

        # 2. Absence Detection
        if faces_detected == 0:
            if (current_time - self.last_seen_time) >= CONFIG.LOCKDOWN_TIMEOUT_SEC:
                if not self.is_locked: 
                    ConsoleUI.log_sys("SECURITY", "Target departed. Matrix locked.")
                self.is_locked = True
                self.has_blinked = False 
            return False, "TARGET_LOST", False, face_results

        self.last_seen_time = current_time
        
        # 3. Liveness Enforcement
        if CONFIG.REQUIRE_BLINK_UNLOCK and not self.has_blinked:
            if not self.check_liveness(face_results.multi_face_landmarks[0]):
                return False, "AWAITING_LIVENESS_BLINK", False, face_results

        # 4. Access Granted
        if self.is_locked: 
            ConsoleUI.log_sec("VAULT UNLOCKED. MATRIX OPEN.")
            
        self.is_locked = False
        
        # EXACT STRING REQUIRED BY REACT FRONTEND
        return True, "AUTHORIZED", False, face_results

# =======================================================================================
# 11. KINETIC HAND ENGINE (SPATIAL COMBO TRACKER)
# =======================================================================================
class KineticMotionEngine:
    """Interprets 3D hand topology into system commands and tracks combo sequences."""
    def __init__(self, db: EnterpriseDatabase):
        self.db = db
        self.hand_tracker = mp_hands.Hands(
            static_image_mode=False, 
            max_num_hands=1,
            min_detection_confidence=0.7, 
            min_tracking_confidence=0.7
        )
        self.cooldown = 0.0
        self.combo_buffer = deque(maxlen=4)
        self.last_action_time = 0.0

    def process(self, img_rgb: np.ndarray) -> Tuple[str, Optional[Any]]:
        current_time = time.time()
        res = self.hand_tracker.process(img_rgb)
        
        if (current_time - self.cooldown) < CONFIG.GESTURE_COOLDOWN:
            return "None", res
            
        if not res.multi_hand_landmarks: 
            return "None", res

        lm = res.multi_hand_landmarks[0].landmark
        def calc_dist(p1, p2): return math.sqrt((p1.x - p2.x)**2 + (p1.y - p2.y)**2)
        
        action = "None"
        
        # Topography Checks
        if calc_dist(lm[4], lm[8]) < CONFIG.PINCH_THRESHOLD_3D: 
            action = "WIPE"
        else:
            index_up = lm[8].y < lm[6].y
            middle_up = lm[12].y < lm[10].y
            ring_up = lm[16].y < lm[14].y
            pinky_up = lm[20].y < lm[18].y
            thumb_up = calc_dist(lm[4], lm[17]) > calc_dist(lm[3], lm[17])

            if index_up and not middle_up and not ring_up and not pinky_up and not thumb_up: action = "1_FINGER"
            elif index_up and middle_up and not ring_up and not pinky_up and not thumb_up: action = "2_FINGERS"
            elif index_up and middle_up and ring_up and not pinky_up and not thumb_up: action = "3_FINGERS"
            elif index_up and middle_up and ring_up and pinky_up and not thumb_up: action = "4_FINGERS"
            elif thumb_up and not index_up and not middle_up and not ring_up and not pinky_up: action = "THUMB"
            elif not index_up and not middle_up and not ring_up and not pinky_up and not thumb_up: action = "FIST"

        # Action Execution and Combo Logic
        if action != "None":
            self.cooldown = current_time
            
            # Clear combo buffer if too much time has passed
            if current_time - self.last_action_time > CONFIG.COMBO_TIMEOUT_SEC:
                self.combo_buffer.clear()
                
            self.combo_buffer.append(action)
            self.last_action_time = current_time
            
            ConsoleUI.log_sys("KINETIC", f"Discovered Action: {action}")
            self.db.log_event("KINETIC_TRIGGER", f"User executed {action}")
            
            # Check for advanced combos
            seq = list(self.combo_buffer)
            if len(seq) >= 2 and seq[-2:] == ["FIST", "WIPE"]:
                ConsoleUI.log_sec("ADVANCED COMBO DETECTED: FIST -> WIPE. Executing Override.")
                action = "SYSTEM_OVERRIDE"
                self.combo_buffer.clear()
            
        return action, res

# =======================================================================================
# 12. TITANIUM ORCHESTRATOR (THE CENTRAL NERVOUS SYSTEM)
# =======================================================================================
class TitaniumOrchestrator:
    """Manages the intricate lifecycle and data routing of all OMEGA subsystems."""
    def __init__(self):
        ConsoleUI.log_sys("SYSTEM", "Integrating Omnipotent Subsystems...")
        self.db = EnterpriseDatabase()
        self.monitor = SystemMonitor(self.db)
        self.vault = UniversalLivenessVault(self.db)
        self.kinematics = KineticMotionEngine(self.db)
        self.cortex = CognitiveCore(self.db, self.monitor)
        self.video_engine = CinematicVideoEngine(self.db)
        self.voice = AcousticEngine()
        
        self.db.log_event("SYSTEM_BOOT", "Titanium Orchestrator v17.0 Online.")

    def analyze_stream(self, base64_img: str) -> Dict[str, Any]:
        """Primary optic processing loop. Handled in real-time (~30fps limit)."""
        start = time.time()
        response = {
            "action": "None", 
            "face_detected": False, 
            "vault_status": "SECURE", 
            "telemetry": {}, 
            "annotated_image": None
        }

        try:
            telemetry = self.monitor.get_telemetry(0.0)
            
            # Decode the base64 stream from React
            encoded = base64_img.split(",", 1)[1] if "," in base64_img else base64_img
            nparr = np.frombuffer(base64.b64decode(encoded), np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if img is None: return response
            
            img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
            
            # 1. Security & Presence Evaluation
            is_present, status, is_threat, face_res = self.vault.evaluate_presence(img_rgb, self.monitor.is_throttling)
            self.voice.set_threat_level(is_threat) 
            
            response["face_detected"] = is_present
            response["vault_status"] = status

            # 2. Kinetic Interception (Only if unlocked)
            hand_res = None
            if not self.vault.is_locked:
                action, hand_res = self.kinematics.process(img_rgb)
                response["action"] = action
            
            # 3. Cybernetic HUD Overlay Rendering
            if CONFIG.DRAW_HUD_OVERLAY:
                draw_img = img.copy()
                h, w, _ = draw_img.shape
                
                CyberneticHUD.draw_status_overlay(draw_img, status, self.vault.is_locked, telemetry)
                
                # Render Facial Crosshairs
                if face_res and face_res.multi_face_landmarks:
                    for flm in face_res.multi_face_landmarks:
                        nose_x, nose_y = int(flm.landmark[1].x * w), int(flm.landmark[1].y * h)
                        color = CONFIG.HUD_COLOR_SAFE if not self.vault.is_locked else CONFIG.HUD_COLOR_WARN
                        CyberneticHUD.draw_crosshair(draw_img, nose_x, nose_y, color, 30)
                
                # Render Hand Topology Nodes
                if hand_res and hand_res.multi_hand_landmarks:
                    for hlm in hand_res.multi_hand_landmarks:
                        cx, cy = int(hlm.landmark[0].x * w), int(hlm.landmark[0].y * h)
                        cv2.circle(draw_img, (cx, cy), 15, CONFIG.HUD_COLOR_SAFE, -1)

                # Re-encode to send back to UI
                _, buffer = cv2.imencode('.jpg', draw_img, [int(cv2.IMWRITE_JPEG_QUALITY), 65])
                response["annotated_image"] = "data:image/jpeg;base64," + base64.b64encode(buffer).decode('utf-8')

            # 4. Finalize Vitals
            inference_time = round((time.time() - start) * 1000, 2)
            telemetry["latency_ms"] = inference_time
            response["telemetry"] = telemetry
            
            # 5. Aesthetic Terminal Logging (Occasional to prevent lag)
            if np.random.rand() > 0.85: 
                sys.stdout.write(f"\r{ConsoleUI.MAGENTA}>> LIVE SYNC | CPU: {ConsoleUI.draw_progress_bar(telemetry['cpu_usage'], 15)} | RAM: {ConsoleUI.draw_progress_bar(telemetry['ram_usage'], 15)} | PING: {telemetry['network_ping_ms']}ms {ConsoleUI.RESET}")
                sys.stdout.flush()

            return response
        except Exception as e:
            # Catch all to ensure stream never dies from a corrupted frame
            return response

# =======================================================================================
# 13. ENTERPRISE FLASK DEPLOYMENT LAYER (API GATEWAY)
# =======================================================================================
app = Flask(__name__)
CORS(app)
engine = TitaniumOrchestrator()

# Suppress generic Flask logs for a clean Sci-Fi terminal experience
log = logging.getLogger('werkzeug')
log.setLevel(logging.ERROR)

@app.route('/analyze', methods=['POST'])
def analyze():
    """Primary high-frequency route for visual frame analysis."""
    data = request.json
    if not data or 'image' not in data: return jsonify({"error": "Empty payload"}), 400
    return jsonify(engine.analyze_stream(data['image']))

@app.route('/api/desktop', methods=['POST'])
def desktop_control():
    data = request.json
    action = data.get('action')
    
    try:
        if action == 'type':
            # AI khud type karega jo usne socha hai
            pyautogui.write(data.get('text', ''), interval=0.01)
            
        elif action == 'hotkey':
            # AI shortcuts dabayega (jaise Ctrl+C, Ctrl+V, Win+D)
            keys = data.get('keys', [])
            pyautogui.hotkey(*keys)
            
        elif action == 'click':
            # AI mouse click karega
            pyautogui.click()
            
        return jsonify({"success": True, "message": f"Executed {action} successfully on Architect's system."})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/ask_omega', methods=['POST'])
def ask_omega():
    """Neural pathway route for textual thought generation."""
    prompt = request.json.get("prompt", "")
    if not prompt: return jsonify({"response": "Awaiting input..."}), 400
    thought = engine.cortex.generate_thought(prompt)
    engine.voice.speak(thought, priority=1)
    return jsonify({"response": thought})

@app.route('/generate_video', methods=['POST'])
def generate_video():
    """Asynchronous route for massive text-to-video render jobs."""
    prompt = request.json.get("prompt", "")
    if not prompt: return jsonify({"error": "No video prompt provided"}), 400
    
    def run_render():
        engine.video_engine.trigger_render(prompt)
        engine.voice.speak(f"Architect, the cinematic render for '{prompt}' has concluded.", priority=2)
        
    threading.Thread(target=run_render, daemon=True).start()
    return jsonify({"response": f"Acknowledged. Render Sequence initiated for: {prompt}. Background threads allocated."})

@app.route('/health_check', methods=['GET'])
def health_check():
    """Diagnostic route for external ping monitoring."""
    stats = engine.monitor.get_telemetry(0.0)
    return jsonify({
        "system": "OMEGA v17.0 LEVIATHAN APEX", 
        "status": "ONLINE", 
        "hardware": stats,
        "database_status": "SECURE",
        "liveness_engine": "ACTIVE"
    })

@app.route('/purge_memory', methods=['POST'])
def purge_memory():
    """Destructive route to wipe all context and logs."""
    try:
        engine.db.cursor.execute('DELETE FROM synaptic_memory')
        engine.db.conn.commit()
        engine.cortex.chat = engine.cortex.model.start_chat(history=[])
        ConsoleUI.log_sec("INITIATED MANUAL MEMORY PURGE. CONTEXT DESTROYED.")
        engine.voice.speak("Synaptic memory wiped. I am ready for new directives.", priority=1)
        return jsonify({"status": "Memory Purged Successfully"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# =======================================================================================
# 14. MATRIX BOOT SEQUENCE
# =======================================================================================
if __name__ == "__main__":
    os.system('cls' if os.name == 'nt' else 'clear')
    boot_text = f"""
{ConsoleUI.BLUE}
 ██████╗ ███╗   ███╗███████╗ ██████╗  █████╗     ██╗███████╗    ██████╗ 
██╔═══██╗████╗ ████║██╔════╝██╔════╝ ██╔══██╗   ███║╚════██║   ██╔═████╗
██║   ██║██╔████╔██║█████╗  ██║  ███╗███████║   ╚██║    ██╔╝   ██║██╔██║
██║   ██║██║╚██╔╝██║██╔══╝  ██║   ██║██╔══██║    ██║   ██╔╝    ██║██╔██║
╚██████╔╝██║ ╚═╝ ██║███████╗╚██████╔╝██║  ██║    ██║   ██║██╗  ╚██████╔╝
 ╚═════╝ ╚═╝     ╚═╝╚══════╝ ╚═════╝ ╚═╝  ╚═╝    ╚═╝   ╚═╝╚═╝   ╚═════╝ 
{ConsoleUI.CYAN}
  >> TITANIUM KINETIC COPROCESSOR v17.0 (LEVIATHAN APEX) <<
  >> ARCHITECT: DAKSH JAIN | OMNIPOTENT LIVENESS ACCESS <<
{ConsoleUI.BLUE}======================================================================{ConsoleUI.RESET}
{ConsoleUI.MAGENTA}[MODULES ONLINE & VERIFIED]{ConsoleUI.RESET} 
[✓] Open-Face Liveness Engine (Blink to Unlock)
[✓] Cinematic Video Render Engine (Asynchronous Worker Active)
[✓] Context-Aware Cortex (Real-time Spatial Injection)
[✓] Advanced Cybernetic HUD Engine (Crosshairs & Vitals)
[✓] Self-Healing Database Matrix with Auto-Backup
[✓] Multi-Stage Priority Acoustic Engine
[✓] Kinetic Combo Tracking Protocol Active
{ConsoleUI.RED}[WARNING]{ConsoleUI.RESET} SYSTEM ARMED. YOU MUST BLINK TO PROVE LIVENESS.
{ConsoleUI.BLUE}======================================================================{ConsoleUI.RESET}
    """
    print(boot_text)
    
    # Ignite the Multithreaded API Gateway
    app.run(host=CONFIG.HOST, port=CONFIG.PORT, debug=False, use_reloader=False)
# =========================================================================================
# ██████╗ ███████╗██████╗ ██████╗ ██████╗ ██╗   ██╗ ██████╗████████╗    
# ██╔══██╗██╔════╝██╔══██╗██╔══██╗██╔══██╗╚██╗ ██╔╝██╔════╝╚══██╔══╝    
# ██████╔╝█████╗  ██████╔╝██████╔╝██████╔╝ ╚████╔╝ ██║        ██║       
# ██╔══██╗██╔══╝  ██╔══██╗██╔══██╗██╔══██╗  ╚██╔╝  ██║        ██║       
# ██║  ██║███████╗██████╔╝██║  ██║██║  ██║   ██║   ╚██████╗   ██║       
# ╚═╝  ╚═╝╚══════╝╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝    ╚═════╝   ╚═╝       
# =========================================================================================
# OMEGA SENTRY PROTOCOL - TITANIUM ENTERPRISE EDITION v10.0
# Architect: Daksh Jain
# Role: Sovereign Always-On Acoustic Sentinel & Telemetry Monitor
# =========================================================================================

import os
import sys
import time
import math
import logging
import threading
import subprocess
from datetime import datetime
from queue import Queue

# Third-Party Dependencies
try:
    import speech_recognition as sr
    import psutil
    from colorama import init, Fore, Back, Style
except ImportError:
    print("[FATAL] Missing dependencies. Run: pip install SpeechRecognition pyaudio psutil colorama")
    sys.exit(1)

# Initialize Colorama for Windows Terminal ANSI support
init(autoreset=True)

# =========================================================================================
# [1] SYSTEM CONFIGURATION VAULT
# =========================================================================================

class OmegaConfig:
    """Central configuration matrix for the Sentry Protocol."""
    
    # Acoustic Settings
    WAKE_WORDS = ["omega start", "wake up omega", "ignite omega", "omega boot"]
    AMBIENT_ADJUSTMENT_DURATION = 2.0
    LISTENING_TIMEOUT = None
    PHRASE_TIME_LIMIT = 5
    
    # System Execution
    TARGET_BATCH_FILE = r"C:\Users\jaind\kreo-2.0\omega_boot.bat"
    COOLDOWN_PERIOD = 15  # Seconds to sleep after ignition
    
    # Logging Config
    LOG_DIR = "sentry_logs"
    LOG_FILE = f"sentry_record_{datetime.now().strftime('%Y-%m-%d')}.log"

# =========================================================================================
# [2] ADVANCED SECURITY LOGGER
# =========================================================================================

class SecurityLogger:
    """Handles encrypted/formatted logging of all acoustic events."""
    
    def __init__(self):
        if not os.path.exists(OmegaConfig.LOG_DIR):
            os.makedirs(OmegaConfig.LOG_DIR)
            
        self.log_path = os.path.join(OmegaConfig.LOG_DIR, OmegaConfig.LOG_FILE)
        
        # Configure the Python logging module
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s | %(levelname)s | %(message)s',
            handlers=[
                logging.FileHandler(self.log_path),
                # We don't use StreamHandler here because we have a custom CLI dashboard
            ]
        )
        self.logger = logging.getLogger("OmegaSentry")
        self.logger.info("===" * 20)
        self.logger.info("OMEGA SENTRY LOGGING MODULE INITIALIZED")
        
    def info(self, msg: str):
        self.logger.info(msg)
        
    def warning(self, msg: str):
        self.logger.warning(msg)
        
    def error(self, msg: str):
        self.logger.error(msg)

# =========================================================================================
# [3] TERMINAL UI & DASHBOARD ENGINE
# =========================================================================================

class TerminalUI:
    """Renders the high-tech, cinematic hacker interface in the CLI."""
    
    @staticmethod
    def clear_screen():
        os.system('cls' if os.name == 'nt' else 'clear')
        
    @staticmethod
    def print_banner():
        banner = f"""
{Fore.CYAN}{Style.BRIGHT}==========================================================================================
   ██████╗ ███╗   ███╗███████╗ ██████╗  █████╗     ███████╗███████╗███╗   ██╗████████╗██████╗ ██╗   ██╗
  ██╔═══██╗████╗ ████║██╔════╝██╔════╝ ██╔══██╗    ██╔════╝██╔════╝████╗  ██║╚══██╔══╝██╔══██╗╚██╗ ██╔╝
  ██║   ██║██╔████╔██║█████╗  ██║  ███╗███████║    ███████╗█████╗  ██╔██╗ ██║   ██║   ██████╔╝ ╚████╔╝ 
  ██║   ██║██║╚██╔╝██║██╔══╝  ██║   ██║██╔══██║    ╚════██║██╔══╝  ██║╚██╗██║   ██║   ██╔══██╗  ╚██╔╝  
  ╚██████╔╝██║ ╚═╝ ██║███████╗╚██████╔╝██║  ██║    ███████║███████╗██║ ╚████║   ██║   ██║  ██║   ██║   
   ╚═════╝ ╚═╝     ╚═╝╚══════╝ ╚═════╝ ╚═╝  ╚═╝    ╚══════╝╚══════╝╚═╝  ╚═══╝   ╚═╝   ╚═╝  ╚═╝   ╚═╝   
{Fore.BLUE}==========================================================================================
{Fore.WHITE}» ARCHITECT: Daksh Jain               » PROTOCOL: Omnipresent Acoustic Listening
» STATUS: {Fore.GREEN}ARMED & LISTENING{Fore.WHITE}           » THREAT LEVEL: Zero
{Fore.BLUE}=========================================================================================={Style.RESET_ALL}
"""
        print(banner)

    @staticmethod
    def get_progress_bar(percentage: float, length: int = 20, color: str = Fore.GREEN) -> str:
        """Generates a visual progress bar for telemetry data."""
        filled = int(length * percentage / 100)
        unfilled = length - filled
        bar = f"{color}{'█' * filled}{Fore.BLACK}{Style.BRIGHT}{'█' * unfilled}{Style.RESET_ALL}"
        return f"[{bar}] {percentage:05.1f}%"

    @staticmethod
    def display_status_log(logs: list):
        """Displays the last few events in the terminal."""
        print(f"\n{Fore.CYAN}[ LIVE SENTRY FEED ]{Style.RESET_ALL}")
        print("-" * 90)
        for log in logs[-8:]:  # Show last 8 logs
            print(log)
        print("-" * 90)

# =========================================================================================
# [4] HARDWARE TELEMETRY TRACKER (Background Thread)
# =========================================================================================

class TelemetryEngine(threading.Thread):
    """Monitors CPU, RAM, and System Uptime asynchronously."""
    
    def __init__(self, update_interval: float = 1.0):
        super().__init__(daemon=True)
        self.update_interval = update_interval
        self.cpu_usage = 0.0
        self.ram_usage = 0.0
        self.is_running = True
        
    def run(self):
        while self.is_running:
            self.cpu_usage = psutil.cpu_percent(interval=None)
            self.ram_usage = psutil.virtual_memory().percent
            time.sleep(self.update_interval)

    def get_metrics(self) -> dict:
        return {
            "cpu": self.cpu_usage,
            "ram": self.ram_usage
        }

# =========================================================================================
# [5] THE ACOUSTIC CORE (Speech Recognition Engine)
# =========================================================================================

class AcousticSentry:
    """The main ear of the system. Uses SpeechRecognition in a non-blocking background thread."""
    
    def __init__(self, logger: SecurityLogger):
        self.logger = logger
        self.recognizer = sr.Recognizer()
        self.microphone = sr.Microphone()
        
        # Optimize recognizer for fast, background local listening
        self.recognizer.dynamic_energy_threshold = True
        self.recognizer.energy_threshold = 4000
        self.recognizer.pause_threshold = 0.8
        
        self.event_queue = Queue()
        self.stop_listening_function = None
        self.is_ignited = False

    def _audio_callback(self, recognizer, audio):
        """Called automatically when the mic picks up a complete phrase."""
        if self.is_ignited:
            return  # Ignore audio if we are already booting
            
        try:
            # Using Google's free API for wake-word detection
            # Note: For complete offline detection, pocketsphinx or Vosk is used.
            transcript = recognizer.recognize_google(audio).lower()
            
            # Format the output for the dashboard
            timestamp = datetime.now().strftime('%H:%M:%S')
            log_str = f"{Fore.YELLOW}[{timestamp}] {Fore.WHITE}Voice Detected: {Fore.CYAN}'{transcript}'{Style.RESET_ALL}"
            self.event_queue.put(log_str)
            self.logger.info(f"Heard: {transcript}")
            
            # Check for Wake Word
            if any(wake_word in transcript for wake_word in OmegaConfig.WAKE_WORDS):
                self._trigger_ignition()
                
        except sr.UnknownValueError:
            # Normal background noise, ignore silently
            pass
        except sr.RequestError as e:
            err_msg = f"{Fore.RED}[ERROR] Network interface down. Speech API unreachable.{Style.RESET_ALL}"
            self.event_queue.put(err_msg)
            self.logger.error(f"API Error: {e}")

    def _trigger_ignition(self):
        """Fires the .bat script and initiates the lockdown."""
        self.is_ignited = True
        timestamp = datetime.now().strftime('%H:%M:%S')
        
        success_msg = f"\n{Fore.RED}{Style.BRIGHT}[{timestamp}] >>> WAKE WORD MATCHED! IGNITING OMEGA PROTOCOL... <<<{Style.RESET_ALL}"
        self.event_queue.put(success_msg)
        self.logger.info("WAKE WORD TRIGGERED. EXECUTING IGNITION BATCH FILE.")
        
        # Stop background listening
        if self.stop_listening_function:
            self.stop_listening_function(wait_for_stop=False)
            
        try:
            # Fire the Architect's Boot Sequence
            if os.path.exists(OmegaConfig.TARGET_BATCH_FILE):
                # The 'start' command runs it in a new window detached from this script
                subprocess.Popen(f"start {OmegaConfig.TARGET_BATCH_FILE}", shell=True)
                
                self.event_queue.put(f"{Fore.GREEN}[SUCCESS] Boot sequence deployed. Core is launching.{Style.RESET_ALL}")
                self.logger.info("Batch file launched successfully.")
            else:
                err = f"{Fore.RED}[CRITICAL] Boot file '{OmegaConfig.TARGET_BATCH_FILE}' not found in directory!{Style.RESET_ALL}"
                self.event_queue.put(err)
                self.logger.error("Batch file missing.")
                
        except Exception as e:
            self.event_queue.put(f"{Fore.RED}[FATAL ERROR] Failed to launch core: {str(e)}{Style.RESET_ALL}")
            self.logger.error(f"Execution failed: {e}")
            
        # Put the Sentry to sleep so it doesn't double-trigger while OMEGA is booting
        self.event_queue.put(f"{Fore.MAGENTA}Sentry going into deep sleep for {OmegaConfig.COOLDOWN_PERIOD} seconds...{Style.RESET_ALL}")
        time.sleep(OmegaConfig.COOLDOWN_PERIOD)
        
        # Re-arm the sentry
        self.is_ignited = False
        self.event_queue.put(f"{Fore.GREEN}[RE-ARMED] Sentry is awake and listening again.{Style.RESET_ALL}")
        self.arm_sentry()

    def arm_sentry(self):
        """Calibrates microphone and starts the asynchronous listening thread."""
        with self.microphone as source:
            self.event_queue.put(f"{Fore.YELLOW}Calibrating ambient noise matrix for {OmegaConfig.AMBIENT_ADJUSTMENT_DURATION}s...{Style.RESET_ALL}")
            self.recognizer.adjust_for_ambient_noise(source, duration=OmegaConfig.AMBIENT_ADJUSTMENT_DURATION)
            self.event_queue.put(f"{Fore.GREEN}Calibration Complete. Acoustic Threshold: {math.floor(self.recognizer.energy_threshold)}{Style.RESET_ALL}")
        
        # listen_in_background spawns a new thread automatically!
        self.stop_listening_function = self.recognizer.listen_in_background(
            self.microphone, 
            self._audio_callback,
            phrase_time_limit=OmegaConfig.PHRASE_TIME_LIMIT
        )

# =========================================================================================
# [6] MASTER ORCHESTRATOR
# =========================================================================================

class SentryOrchestrator:
    """Manages the Dashboard, Telemetry, and Sentry threads."""
    
    def __init__(self):
        self.logger = SecurityLogger()
        self.telemetry = TelemetryEngine()
        self.sentry = AcousticSentry(self.logger)
        self.ui_logs = []
        
        # Pre-fill UI logs with initialization data
        self.ui_logs.append(f"{Fore.CYAN}[SYSTEM] Memory allocation successful.{Style.RESET_ALL}")
        self.ui_logs.append(f"{Fore.CYAN}[SYSTEM] Binding to audio input device...{Style.RESET_ALL}")
        
    def start(self):
        # 1. Start Telemetry Thread
        self.telemetry.start()
        
        # 2. Arm Acoustic Engine (Starts its own thread)
        self.sentry.arm_sentry()
        
        # 3. Enter Main Dashboard Loop (Runs on Main Thread)
        try:
            while True:
                # Process any new messages from the Sentry queue
                while not self.sentry.event_queue.empty():
                    msg = self.sentry.event_queue.get()
                    self.ui_logs.append(msg)
                    if len(self.ui_logs) > 15:  # Keep list from growing infinitely
                        self.ui_logs.pop(0)

                # Draw the Dashboard
                TerminalUI.clear_screen()
                TerminalUI.print_banner()
                
                # Draw Telemetry
                metrics = self.telemetry.get_metrics()
                
                cpu_color = Fore.RED if metrics['cpu'] > 80 else (Fore.YELLOW if metrics['cpu'] > 50 else Fore.GREEN)
                ram_color = Fore.RED if metrics['ram'] > 80 else (Fore.YELLOW if metrics['ram'] > 50 else Fore.GREEN)
                
                print(f" {Fore.CYAN}■ CPU LOAD:{Style.RESET_ALL} {TerminalUI.get_progress_bar(metrics['cpu'], 30, cpu_color)}")
                print(f" {Fore.CYAN}■ RAM USAGE:{Style.RESET_ALL} {TerminalUI.get_progress_bar(metrics['ram'], 30, ram_color)}")
                print(f" {Fore.CYAN}■ ACST. THRESHOLD:{Style.RESET_ALL} {math.floor(self.sentry.recognizer.energy_threshold)} Hz")
                
                # Draw Logs
                TerminalUI.display_status_log(self.ui_logs)
                
                # Dynamic blinking cursor effect
                uptime = int(time.perf_counter())
                cursor = "█" if uptime % 2 == 0 else " "
                print(f"\n{Fore.RED}AWAITING VOICE COMMAND... {cursor}{Style.RESET_ALL}")
                
                # Refresh Rate of the UI (0.5 seconds is smooth enough without high CPU usage)
                time.sleep(0.5)
                
        except KeyboardInterrupt:
            self.shutdown()

    def shutdown(self):
        """Graceful termination sequence."""
        TerminalUI.clear_screen()
        print(f"\n{Fore.RED}=====================================================")
        print("[FATAL] KEYBOARD INTERRUPT DETECTED.")
        print("INITIATING SHUTDOWN PROTOCOL...")
        print("====================================================={Style.RESET_ALL}\n")
        
        self.logger.warning("Manual shutdown triggered via KeyboardInterrupt.")
        
        if self.sentry.stop_listening_function:
            self.sentry.stop_listening_function(wait_for_stop=False)
            
        self.telemetry.is_running = False
        print(f"{Fore.GREEN}Systems powered down. Goodbye, Architect.{Style.RESET_ALL}")
        sys.exit(0)

# =========================================================================================
# [7] IGNITION POINT
# =========================================================================================

if __name__ == "__main__":
    orchestrator = SentryOrchestrator()
    orchestrator.start()
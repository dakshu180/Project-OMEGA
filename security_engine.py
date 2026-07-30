import sys
import os
import cv2
import glob
import datetime
import json
from deepface import DeepFace

# ---------------------------------------------------------------------
# CLASS 1: OMEGA SYSTEM LOGGER & MEMORY
# ---------------------------------------------------------------------
class SystemLogger:
    """Handles all persistent memory, event logging, and terminal UI."""
    def __init__(self):
        self.memory_file = "omega_titan_memory.json"
        self.log_file = "omega_titan_system.log"
        self._initialize_memory()

    def _initialize_memory(self):
        if not os.path.exists(self.memory_file):
            data = {
                "architect": "Daksh Jain", 
                "core_version": "OMEGA v1.0",
                "total_interactions": 0,
                "security_breaches": 0
            }
            with open(self.memory_file, "w") as f: 
                json.dump(data, f, indent=4)
                
    def log(self, tag, message):
        timestamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        log_entry = f"[{timestamp}] [{tag}] {message}"
        print(f">>> {log_entry}")
        with open(self.log_file, "a", encoding="utf-8") as f:
            f.write(log_entry + "\n")

    def print_ui_header(self):
        os.system('cls' if os.name == 'nt' else 'clear')
        print("""
        =========================================================
          ██████╗ ███╗   ███╗███████╗ ██████╗  █████╗ 
         ██╔═══██╗████╗ ████║██╔════╝██╔════╝ ██╔══██╗
         ██║   ██║██╔████╔██║█████╗  ██║  ███╗███████║
         ██║   ██║██║╚██╔╝██║██╔══╝  ██║   ██║██╔══██║
         ╚██████╔╝██║ ╚═╝ ██║███████╗╚██████╔╝██║  ██║
          ╚═════╝ ╚═╝     ╚═╝╚══════╝ ╚═════╝ ╚═╝  ╚═╝
        =========================================================
          SOVEREIGN INTELLECT ACTIVE | MAXIMUM SECURITY OVERRIDE
          ARCHITECT: DAKSH JAIN
        =========================================================
        """)

# ---------------------------------------------------------------------
# CLASS 2: BIOMETRIC SECURITY GATEWAY
# ---------------------------------------------------------------------
class SecurityGateway:
    """Handles deep facial recognition using the original biometric engine."""
    def __init__(self, logger):
        self.logger = logger
        # Looks for any image file starting with "owner" (e.g., owner.jpg, owner.png)
        self.master_faces = glob.glob("owner.*")

    def verify_architect(self):
        self.logger.log("SECURITY", "Engaging Biometric Matrix...")
        if not self.master_faces:
            self.logger.log("FATAL", "Master biometric key missing from root directory.")
            return False
            
        cap = cv2.VideoCapture(0)
        self.logger.log("SECURITY", "Optics online. Scanning facial geometry...")
        
        # Fast-flush for the camera buffer to clear old frames
        for _ in range(15): 
            cap.read() 
        
        ret, frame = cap.read()
        cap.release()
        
        if not ret: 
            self.logger.log("ERROR", "Optical sensor malfunction.")
            return False

        temp_scan = "temp_auth_scan.jpg"
        cv2.imwrite(temp_scan, frame)
        
        try:
            self.logger.log("SECURITY", "Cross-referencing neural facial database...")
            
            # The DeepFace verification code
            verification = DeepFace.verify(img1_path=temp_scan, img2_path=self.master_faces[0], enforce_detection=False)
            
            if os.path.exists(temp_scan): 
                os.remove(temp_scan)
            
            if verification['verified']:
                self.logger.log("SECURITY", "IDENTITY CONFIRMED. Access granted to Architect.")
                return True
            else:
                self.logger.log("WARNING", "UNAUTHORIZED ENTITY DETECTED. Locking core.")
                return False
                
        except Exception as e:
            if os.path.exists(temp_scan): 
                os.remove(temp_scan)
            self.logger.log("ERROR", f"Biometric engine failure: {e}")
            return False

# ---------------------------------------------------------------------
# EXECUTION TRIGGER (The Bridge to Node.js)
# ---------------------------------------------------------------------
if __name__ == "__main__":
    # Initialize the systems
    omega_logger = SystemLogger()
    gateway = SecurityGateway(omega_logger)
    
    # Run the face scan
    is_authorized = gateway.verify_architect()
    
    # Send the exact signal back to the Node.js server
    if is_authorized:
        print("RESULT:SUCCESS")
        sys.exit(0) # Code 0 = All Good
    else:
        print("RESULT:FAILED")
        sys.exit(1) # Code 1 = Access Denied
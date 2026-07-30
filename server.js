import dotenv from 'dotenv';
// Load environment variables (optional in production)
try {
    dotenv.config({ path: '.env.local' });
    dotenv.config();
} catch (error) {
    console.warn('Environment files not found, using defaults');
}
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { spawn, exec } from 'child_process';
import { promisify } from 'util';
import os from 'os';
import fs from 'fs';
import yaml from 'js-yaml'; // Ensure you have js-yaml installed
import commander from './systemCommander.js';
// --- OMEGA PERMANENT STORAGE SYSTEM ---
const archivePath = './OMEGA_ARCHIVE';
const imagePath = './OMEGA_ARCHIVE/Images';
const memoryPath = './OMEGA_ARCHIVE/Knowledge_Base.txt';

// Build the physical folders safely
if (!fs.existsSync(archivePath)) {
    fs.mkdirSync(archivePath);
}
if (!fs.existsSync(imagePath)) {
    fs.mkdirSync(imagePath);
}

// Helper to write calendar events
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;
global.util = { TextEncoder, TextDecoder };

const execPromise = promisify(exec);
const execAsync = async (command, options = {}) => {
    try {
        // Default options with increased buffer
        const defaultOptions = {
            timeout: 20000, // Increased to 20s for slow ADB
            maxBuffer: 10 * 1024 * 1024 // 10MB buffer
        };
        const finalOptions = { ...defaultOptions, ...options };

        const { stdout, stderr } = await execPromise(command, finalOptions);
        if (stderr && !stderr.includes('daemon started successfully')) {
            // ADB often prints info to stderr, so only log if it looks like an error
            console.warn(`Command stderr (${command}):`, stderr.trim());
        }
        return { stdout, stderr };
    } catch (error) {
        if (error.signal === 'SIGTERM') {
            console.error(`Command timed out (${command})`);
            throw new Error(`Command timed out: ${command}`);
        }
        console.error(`Command failed (${command}):`, error.message);
        throw error; // Re-throw to be caught by endpoint handler
    }
};

// Cache for installed Android packages
let packageCache = null;
let lastPackageFetch = 0;
const PACKAGE_CACHE_TTL = 60 * 60 * 1000; // 1 hour

// Screen Size Cache
let screenSizeCache = null;

const getScreenSize = async () => {
    if (screenSizeCache) return screenSizeCache;

    try {
        const { stdout } = await execAsync('adb shell wm size');
        // Output format: "Physical size: 1080x2400"
        const match = stdout.match(/Physical size: (\d+)x(\d+)/);
        if (match) {
            screenSizeCache = {
                width: parseInt(match[1], 10),
                height: parseInt(match[2], 10)
            };
            console.log(`Detected screen size: ${screenSizeCache.width}x${screenSizeCache.height}`);
            return screenSizeCache;
        }
    } catch (e) {
        console.warn("Failed to fetch screen size:", e.message);
    }
    throw new Error("Could not determine screen size");
};

const getPrimaryDevice = async () => {
    try {
        const { stdout } = await execAsync('adb devices');
        const lines = stdout.split('\n').slice(1); // Skip header
        const devices = lines
            .filter(line => line.trim().length > 0 && line.includes('\tdevice') || line.includes(' device')) // Filter for authorized devices
            .map(line => line.split(/\s+/)[0]); // Split by any whitespace to get ID

        if (devices.length === 0) return null;

        // Prefer IP address (Wi-Fi) devices
        const ipDevice = devices.find(id => id.includes(':'));
        if (ipDevice) return ipDevice;

        // Fallback to first device
        return devices[0];
    } catch (e) {
        console.warn('Failed to get devices:', e.message);
        return null;
    }
};

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' })); // Increase limit for base64 images

// In production (packaged app), arguments are passed:
// argv[2] = userDataPath
// argv[3] = resourcesPath
const userDataPath = process.argv[2] || './userData';
if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
}
const resourcesPath = process.argv[3] || './';
console.log(`Using storage path: ${userDataPath}`);
console.log(`Using resources path: ${resourcesPath}`);

// Serve Static Files (Frontend)
app.use(express.static('./dist'));
// In production, dist is unpacked to resources
let DIST_PATH = './dist';
if (process.pkg || process.env.NODE_ENV === 'production' || !fs.existsSync(DIST_PATH)) {
    const resourcesDist = path.join(resourcesPath, 'dist');
    if (fs.existsSync(resourcesDist)) {
        DIST_PATH = resourcesDist;
    }
}
app.use(express.static(DIST_PATH));
console.log(`Serving static files from: ${DIST_PATH}`);

// Persistence Setup
const MEMORY_FILE = path.join(userDataPath, 'memory.yaml');
const CONTACTS_FILE = path.join(userDataPath, 'contacts.yaml');
const FACES_FILE = path.join(userDataPath, 'faces.yaml'); 
const VISITORS_FILE = path.join(userDataPath, 'visitors.yaml');

// Ensure files exist (copy from resources if needed, or create empty)
const ensureFileExists = (filePath, defaultContent = '') => {
    if (!fs.existsSync(filePath)) {
        // Try to copy from resources if it exists there (for initial data)
        const resourcePath = path.join('./', path.basename(filePath));
        if (fs.existsSync(resourcePath)) {
            try {
                fs.copyFileSync(resourcePath, filePath);
                console.log(`Copied initial ${path.basename(filePath)} from resources.`);
            } catch (e) {
                console.error(`Failed to copy resource: ${e}`);
                fs.writeFileSync(filePath, defaultContent);
            }
        } else {
            fs.writeFileSync(filePath, defaultContent);
        }
    }
};

ensureFileExists(MEMORY_FILE, '');
ensureFileExists(CONTACTS_FILE, '');
ensureFileExists(VISITORS_FILE, '');

let memoryCache = {};

// Helper to initialize memory
const initMemory = async () => {
    if (fs.existsSync(MEMORY_FILE)) {
        try {
            memoryCache = yaml.load(fs.readFileSync(MEMORY_FILE, 'utf8')) || {};
        } catch (err) {
            console.error("Failed to load memory file:", err);
        }
    }
};

// Initialize on start
(async () => {
    await initMemory();
    console.log('Memory cache loaded');
    await loadContacts();
})();

// Visitors Cache
let visitorsCache = [];

const loadVisitors = async () => {
    if (fs.existsSync(VISITORS_FILE)) {
        try {
            const data = fs.readFileSync(VISITORS_FILE, 'utf8');
            visitorsCache = yaml.load(data) || [];
            console.log(`Loaded ${visitorsCache.length} visitors from YAML`);
        } catch (err) {
            console.error("Failed to load visitors:", err);
            visitorsCache = [];
        }
    }
};

// Initialize visitors on start
(async () => {
    await loadVisitors();
})();

app.get('/api/visitors', (req, res) => {
    const { date, limit } = req.query;
    let results = visitorsCache;

    if (date) {
        results = results.filter(v => v.date === date);
    }

    // Sort by timestamp descending (newest first)
    results.sort((a, b) => b.timestamp - a.timestamp);

    if (limit) {
        results = results.slice(0, parseInt(limit));
    }

    res.json(results);
});

app.post('/api/visitors', (req, res) => {
    const { name, date, notes } = req.body;
    if (!name) {
        return res.status(400).json({ error: 'Name is required' });
    }

    const newVisitor = {
        id: Date.now().toString(),
        name,
        date: date || new Date().toISOString().split('T')[0],
        timestamp: Date.now(),
        notes: notes || ''
    };

    visitorsCache.push(newVisitor);

    try {
        fs.writeFileSync(VISITORS_FILE, yaml.dump(visitorsCache));
        console.log(`Logged visitor: ${name} on ${newVisitor.date}`);
        res.json({ success: true, visitor: newVisitor });
    } catch (err) {
        console.error("Failed to save visitor:", err);
        res.status(500).json({ error: 'Failed to save visitor' });
    }
});

// Contacts Cache
let contactsCache = [];

const loadContacts = async () => {
    if (fs.existsSync(CONTACTS_FILE)) {
        try {
            const data = fs.readFileSync(CONTACTS_FILE, 'utf8');
            contactsCache = yaml.load(data) || [];
            console.log(`Loaded ${contactsCache.length} contacts from YAML`);
        } catch (err) {
            console.error("Failed to load contacts:", err);
        }
    }
};

// Helper function to execute AppleScript safely via stdin
const executeAppleScript = (script) => {
    return new Promise((resolve, reject) => {
        const osascript = spawn('osascript', ['-']);
        let stdout = '';
        let stderr = '';

        osascript.stdout.on('data', (data) => {
            stdout += data.toString();
        });

        osascript.stderr.on('data', (data) => {
            stderr += data.toString();
        });

        osascript.on('close', (code) => {
            if (code !== 0) {
                reject(new Error(`osascript exited with code ${code}: ${stderr} `));
            } else {
                resolve(stdout.trim());
            }
        });

        osascript.on('error', (err) => {
            reject(err);
        });

        osascript.stdin.write(script);
        osascript.stdin.end();
    });
};

app.post('/api/open-app', (req, res) => {
    const { appName } = req.body;
    console.log(`\n>>> [OMEGA SYSTEM] Executing Protocol: OPEN_APP [${appName}]`);
    
    // 1. Reply to React IMMEDIATELY so the server doesn't crash if an error happens later
    res.json({ success: true, message: `Attempting to open ${appName}` });
    
    // 2. Smart Windows Command Routing
    let command = `start ${appName}`;
    
    // Give OMEGA specific translations for Windows apps
    const appLower = appName.toLowerCase();
    if (appLower.includes('whatsapp')) command = 'start whatsapp://';
    else if (appLower.includes('spotify')) command = 'start spotify:';
    else if (appLower.includes('calculator')) command = 'calc';
    else if (appLower.includes('notepad')) command = 'notepad';
    else if (appLower.includes('chrome')) command = 'start chrome';

    // 3. Execute the command in the background
    exec(command, (error) => {
        if (error) {
            console.error(`>>> [OMEGA ERROR] Failed to open ${appName}:`, error.message);
        }
    });
});

// Search Google Endpoint
app.post('/api/search-google', async (req, res) => {
    const { query } = req.body;

    if (!query) {
        return res.status(400).json({ error: 'Search query is required' });
    }

    console.log(`Received request to search Google: ${query}`);
    res.json({ success: true, message: `Searching for ${query}` });

    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;

    // Open in Safari
    exec(`open -a Safari "${searchUrl}"`, (error, stdout, stderr) => {
        if (error) {
            console.error(`Error opening Safari: ${error.message}`);
        } else {
            console.log(`Opened Google search in Safari: ${query}`);
        }
    });
});

app.post('/api/play-music', async (req, res) => {
    const { song, artist } = req.body;

    if (!song) {
        return res.status(400).json({ error: 'Song name is required' });
    }

    const query = `${song} ${artist || ''}`.trim();
    console.log(`Received request to play music: ${query}`);

    // Respond immediately
    res.json({ success: true, message: `Playing ${query} on YouTube` });

    try {
        // Fetch YouTube search results page
        const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
        console.log(`Fetching YouTube search: ${searchUrl}`);

        const response = await fetch(searchUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });
        const html = await response.text();

        let videoId = null;

        // Method 1: Look for videoId in initial data
        const videoIdMatch1 = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
        if (videoIdMatch1 && videoIdMatch1[1]) {
            videoId = videoIdMatch1[1];
        }

        // Method 2: Look for watch?v= pattern
        if (!videoId) {
            const videoIdMatch2 = html.match(/watch\?v=([a-zA-Z0-9_-]{11})/);
            if (videoIdMatch2 && videoIdMatch2[1]) {
                videoId = videoIdMatch2[1];
            }
        }

        if (videoId) {
            const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
            console.log(`✓ Playing top video: ${videoUrl}`);

            exec(`open -a Safari "${videoUrl}"`, (error, stdout, stderr) => {
                if (error) {
                    console.error(`Error opening Safari: ${error.message}`);
                } else {
                    console.log(`Successfully opened video in Safari`);
                }
            });
        } else {
            // If all methods fail, fallback to search results
            console.log('⚠ Could not extract video ID, opening search results as fallback');
            exec(`open -a Safari "${searchUrl}"`, (error, stdout, stderr) => {
                if (error) {
                    console.error(`Error opening Safari: ${error.message}`);
                }
            });
        }
    } catch (error) {
        console.error('Error fetching YouTube:', error);
        // Fallback to search
        const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
        exec(`open -a Safari "${searchUrl}"`, (error, stdout, stderr) => {
            if (error) {
                console.error(`Error opening Safari: ${error.message}`);
            }
        });
    }
});

app.post('/api/control-media', async (req, res) => {
    const { action } = req.body;
    console.log(`Received request to control media: ${action}`);
    // Respond immediately
    res.json({ success: true, message: `Media action ${action} executed` });

    // Use Space key (49) for browser video pause/play
    const script = `
    tell application "Safari"
      activate
      tell application "System Events" to keystroke space
    end tell
  `;

    try {
        await executeAppleScript(script);
    } catch (error) {
        console.error(`Error controlling media: ${error.message}`);
    }
});

app.post('/api/close-app', async (req, res) => {
    const { appName } = req.body;

    if (!appName) {
        return res.status(400).json({ error: 'App name is required' });
    }

    console.log(`Received request to close app: ${appName}`);
    // Respond immediately
    res.json({ success: true, message: `Closing ${appName}` });

    const script = `quit app "${appName}"`;

    try {
        await executeAppleScript(script);
    } catch (error) {
        console.error(`Error closing app: ${error.message}`);
    }
});

app.post('/api/send-whatsapp', async (req, res) => {
    const { contactNames, message } = req.body;

    if ((!contactNames || contactNames.length === 0) || !message) {
        return res.status(400).json({ error: 'Contact names (array) and message are required' });
    }

    console.log(`\n>>> [OMEGA SYSTEM] Engaging WhatsApp Protocol for: ${contactNames.join(', ')}`);
    res.json({ success: true, message: 'Sending WhatsApp messages...' });

    const results = [];

    for (const contact of contactNames) {
        console.log(`>>> Targeting contact: ${contact}...`);

        const psScript = `
            $wshell = New-Object -ComObject wscript.shell
            
            # Step 1: Open the WhatsApp Desktop App
            Start-Process "whatsapp://"
            Start-Sleep -Seconds 5
            
            # Step 2: Press Ctrl+F to focus the search bar
            $wshell.SendKeys('^f')
            Start-Sleep -Seconds 1
            
            # Step 3: Type the contact name
            $wshell.SendKeys('${contact.replace(/'/g, "''")}')
            Start-Sleep -Seconds 3
            
            # Step 4: Hit Tab to select the search result, then Enter to open the chat
            $wshell.SendKeys('{TAB}')
            Start-Sleep -Milliseconds 500
            $wshell.SendKeys('{ENTER}')
            Start-Sleep -Seconds 2
            
            # Step 5: Type the actual message
            $wshell.SendKeys('${message.replace(/'/g, "''").replace(/\n/g, '{ENTER}')}')
            Start-Sleep -Seconds 1
            
            # Step 6: Hit Enter to Send
            $wshell.SendKeys('{ENTER}')
        `;

        try {
            await new Promise((resolve, reject) => {
                const child = exec('powershell.exe -Command -', (error, stdout, stderr) => {
                    if (error) {
                        reject(error);
                        return;
                    }
                    resolve(stdout);
                });
                child.stdin.write(psScript);
                child.stdin.end();
            });

            results.push({ contact, status: 'sent' });
            console.log(`>>> ✓ Successfully fired message to ${contact}`);
            await new Promise(resolve => setTimeout(resolve, 2000));
        } catch (error) {
            console.error(`>>> ✗ Error sending WhatsApp to ${contact}: ${error.message}`);
            results.push({ contact, status: 'failed', error: error.message });
        }
    }

    console.log('>>> [OMEGA SYSTEM] WhatsApp deployment complete:', results);
});


// System Control Endpoints
app.post('/api/system-control', (req, res) => {
    const { command } = req.body;
    console.log(`\n>>> [OMEGA SYSTEM] Engaging Core OS Override: [${command}]`);

    // Reply immediately to keep the AI brain moving smoothly
    res.json({ success: true, message: `Executing OS command: ${command}` });

    let osCommand = '';
    
    if (command === 'lock') {
        osCommand = 'rundll32.exe user32.dll,LockWorkStation';
    } 
    else if (command === 'stealth') {
        osCommand = 'powershell -command "(New-Object -ComObject Shell.Application).MinimizeAll()"';
    } 
    else if (command === 'shutdown') {
        osCommand = 'shutdown /s /t 15 /c "OMEGA Protocol: System shutdown initiated by the Architect."';
    } 
    else if (command === 'abort') {
        osCommand = 'shutdown /a';
    }

    if (osCommand) {
        exec(osCommand, (error) => {
            if (error) {
                console.error(`>>> [OMEGA ERROR] OS Override failed:`, error.message);
            } else {
                console.log(`>>> ✓ OS Override executed successfully.`);
            }
        });
    } else {
        console.log(`>>> [OMEGA SYSTEM] Unknown system command received.`);
    }
});

app.get('/api/system/bluetooth', async (req, res) => {
    try {
        const { stdout } = await execAsync('system_profiler SPBluetoothDataType -json');
        const data = JSON.parse(stdout);
        const bluetoothData = data.SPBluetoothDataType?.[0];

        const connectedDevices = [];

        if (bluetoothData && bluetoothData.device_connected) {
            for (const deviceEntry of bluetoothData.device_connected) {
                const deviceName = Object.keys(deviceEntry)[0];
                const details = deviceEntry[deviceName];
                let battery = details.device_batteryPercent || "Unknown";

                connectedDevices.push({
                    name: deviceName,
                    type: details.device_minorType || "Device",
                    battery: battery
                });
            }
        }

        res.json({ success: true, devices: connectedDevices });
    } catch (error) {
        console.error('Error fetching bluetooth devices:', error);
        res.status(500).json({ error: 'Failed to fetch bluetooth devices' });
    }
});

app.post('/api/system/control', async (req, res) => {
    const { feature, action, value } = req.body;
    console.log(`Received system control request: ${feature} ${action} ${value || ''}`);

    let script = '';

    if (feature === 'volume') {
        if (action === 'set' && value !== undefined) {
            script = `set volume output volume ${value}`;
        } else if (action === 'increase') {
            script = `set volume output volume ((output volume of (get volume settings)) + 10)`;
        } else if (action === 'decrease') {
            script = `set volume output volume ((output volume of (get volume settings)) - 10)`;
        } else if (action === 'mute') {
            script = `set volume with output muted`;
        } else if (action === 'unmute') {
            script = `set volume without output muted`;
        }
    } else if (feature === 'brightness') {
        try {
            // Requires 'brightness' npm package
            if (action === 'set' && value !== undefined) {
                await brightness.set(value / 100);
            } else if (action === 'increase') {
                const current = await brightness.get();
                await brightness.set(Math.min(1, current + 0.1));
            } else if (action === 'decrease') {
                const current = await brightness.get();
                await brightness.set(Math.max(0, current - 0.1));
            }
            return res.json({ success: true, message: `Adjusted brightness` });
        } catch (err) {
            console.error("Brightness control failed:", err);
            return res.status(500).json({ error: "Failed to control brightness" });
        }
    }

    if (!script) {
        return res.status(400).json({ error: 'Invalid feature or action' });
    }

    try {
        await executeAppleScript(script);
        res.json({ success: true, message: `Adjusted ${feature}` });
    } catch (error) {
        console.error(`Error controlling ${feature}:`, error);
        res.status(500).json({ error: `Failed to control ${feature}` });
    }
});

// Android Connect Endpoint
app.post('/api/android/connect', async (req, res) => {
    const { ip, port, code } = req.body;
    console.log(`Received Android connect request: ${ip}:${port} (Code: ${code ? 'YES' : 'NO'})`);

    if (!ip || !port) {
        return res.status(400).json({ error: 'IP and Port are required' });
    }

    let logs = [];
    try {
        try {
            const { stdout: devicesOut } = await execAsync('adb devices');
            if (devicesOut.includes(`${ip}:${port}`) && devicesOut.includes('offline')) {
                console.log(`Device ${ip}:${port} is offline. Disconnecting first...`);
                await execAsync(`adb disconnect ${ip}:${port}`);
            }
        } catch (e) {
            console.warn('Failed to check device status:', e);
        }

        // 1. Pair if code provided
        if (code) {
            console.log(`Pairing with ${ip}:${port}...`);
            try {
                const { stdout, stderr } = await execAsync(`adb pair ${ip}:${port} ${code}`);
                logs.push(`Pairing: ${stdout} ${stderr}`);
            } catch (e) {
                logs.push(`Pairing warning: ${e.message}`);
            }
        }

        // 2. Connect
        console.log(`Connecting to ${ip}:${port}...`);
        const { stdout, stderr } = await execAsync(`adb connect ${ip}:${port}`);
        logs.push(`Connect: ${stdout} ${stderr}`);

        // Check if successful
        if (stdout.includes('connected to')) {
            res.json({ success: true, message: `Connected to ${ip}:${port}`, logs });
        } else {
            res.status(500).json({ error: 'Failed to connect', logs });
        }

    } catch (error) {
        console.error('Android connect error:', error);
        res.status(500).json({ error: error.message || 'Failed to execute connection', logs });
    }
});

app.post('/api/android/disconnect', async (req, res) => {
    try {
        console.log('Resetting ADB server...');
        try {
            await execAsync('adb kill-server');
        } catch (e) {
            console.warn('Failed to kill server (might be already dead):', e.message);
        }

        // Start it back up
        const { stdout, stderr } = await execAsync('adb start-server');
        res.json({ success: true, message: 'ADB Server Restarted', logs: [stdout, stderr] });
    } catch (error) {
        console.error('Android disconnect error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Android Control Endpoint
app.post('/api/android/control', async (req, res) => {
    const { command, value } = req.body;
    console.log(`Received Android command: ${command}, value: ${value}`);

    let adbCommand = '';

    try {
        let deviceId = null;
        if (command !== 'add_contact') {
            deviceId = await getPrimaryDevice();
            if (!deviceId) {
                return res.status(404).json({ error: 'No Android device connected. Please enable USB Debugging.' });
            }
        }

        switch (command) {
            case 'home':
                adbCommand = 'adb shell input keyevent KEYCODE_HOME';
                break;
            case 'back':
                adbCommand = 'adb shell input keyevent KEYCODE_BACK';
                break;
            case 'volume_up':
                adbCommand = `adb shell cmd media_session volume --stream 3 --adj raise`;
                break;
            case 'volume_down':
                adbCommand = `adb shell cmd media_session volume --stream 3 --adj lower`;
                break;
            case 'type':
                if (!value) throw new Error('Text value required for typing');
                const escapedText = value.replace(/"/g, '\\"').replace(/ /g, '%s');
                adbCommand = `adb shell input text "${escapedText}"`;
                break;
            case 'launch_app':
                if (!value) throw new Error('App name required');
                const appMap = {
                    'youtube': 'com.google.android.youtube',
                    'chrome': 'com.android.chrome',
                    'spotify': 'com.spotify.music',
                    'maps': 'com.google.android.apps.maps',
                    'camera': 'com.android.camera2',
                    'instagram': 'com.instagram.android',
                    'whatsapp': 'com.whatsapp',
                    'settings': 'com.android.settings',
                    'play store': 'com.android.vending',
                    'gmail': 'com.google.android.gm',
                    'photos': 'com.google.android.apps.photos'
                };

                const lowerValue = value.toLowerCase();
                let packageName = appMap[lowerValue];

                if (!packageName) {
                    const key = Object.keys(appMap).find(k => lowerValue.includes(k));
                    if (key) packageName = appMap[key];
                }

                if (!packageName) {
                    try {
                        const now = Date.now();
                        if (!packageCache || (now - lastPackageFetch > PACKAGE_CACHE_TTL)) {
                            const { stdout: packages } = await execAsync('adb shell pm list packages');
                            packageCache = packages;
                            lastPackageFetch = now;
                        }

                        const match = packageCache.split('\n')
                            .map(p => p.replace('package:', '').trim())
                            .find(p => p.includes(lowerValue));

                        if (match) packageName = match;
                    } catch (err) {
                        packageCache = null;
                    }
                }

                if (!packageName) {
                    adbCommand = `adb shell am start -a android.intent.action.VIEW -d "market://search?q=${encodeURIComponent(value)}"`;
                    break;
                }

                try {
                    const { stdout: resolveOut } = await execAsync(`adb shell cmd package resolve-activity -a android.intent.action.MAIN -c android.intent.category.LAUNCHER ${packageName}`);
                    const activityMatch = resolveOut && resolveOut.match(new RegExp(`${packageName}/[a-zA-Z0-9._]+`, 'm'));

                    if (activityMatch && activityMatch[0]) {
                        const component = activityMatch[0];
                        adbCommand = `adb shell am start -n ${component}`;
                    } else {
                        throw new Error('No activity found');
                    }
                } catch (resolveError) {
                    adbCommand = `adb shell monkey -p ${packageName} 1`;
                }
                break;
            case 'search':
                if (!value) throw new Error('Search query required');
                adbCommand = `adb shell am start -a android.intent.action.VIEW -d "https://www.google.com/search?q=${encodeURIComponent(value)}"`;
                break;
            case 'swipe_left':
                try {
                    const { width, height } = await getScreenSize();
                    adbCommand = `adb shell input swipe ${Math.round(width * 0.8)} ${Math.round(height * 0.5)} ${Math.round(width * 0.2)} ${Math.round(height * 0.5)} 300`;
                } catch (e) {
                    adbCommand = 'adb shell input swipe 800 1000 200 1000 300';
                }
                break;
            case 'swipe_right':
                try {
                    const { width, height } = await getScreenSize();
                    adbCommand = `adb shell input swipe ${Math.round(width * 0.2)} ${Math.round(height * 0.5)} ${Math.round(width * 0.8)} ${Math.round(height * 0.5)} 300`;
                } catch (e) {
                    adbCommand = 'adb shell input swipe 200 1000 800 1000 300';
                }
                break;
            case 'swipe_up':
                try {
                    const { width, height } = await getScreenSize();
                    adbCommand = `adb shell input swipe ${Math.round(width * 0.5)} ${Math.round(height * 0.75)} ${Math.round(width * 0.5)} ${Math.round(height * 0.25)} 300`;
                } catch (e) {
                    adbCommand = 'adb shell input swipe 500 1500 500 500 300';
                }
                break;
            case 'swipe_down':
                try {
                    const { width, height } = await getScreenSize();
                    adbCommand = `adb shell input swipe ${Math.round(width * 0.5)} ${Math.round(height * 0.25)} ${Math.round(width * 0.5)} ${Math.round(height * 0.75)} 300`;
                } catch (e) {
                    adbCommand = 'adb shell input swipe 500 500 500 1500 300';
                }
                break;
            case 'open_camera':
                adbCommand = 'adb shell am start -a android.media.action.STILL_IMAGE_CAMERA';
                break;
            case 'switch_camera':
                adbCommand = 'adb shell am start -a android.media.action.STILL_IMAGE_CAMERA --ei android.intent.extras.CAMERA_FACING 1 -f 0x14000000';
                break;
            case 'take_photo':
                adbCommand = 'adb shell input keyevent 24';
                break;
            case 'accept_call':
                adbCommand = 'adb shell "input keyevent 5 || input keyevent 79"';
                break;
            case 'decline_call':
            case 'end_call':
                adbCommand = 'adb shell "input keyevent 6"';
                break;
            case 'set_volume_max':
                const maxVolCommand = Array(15).fill('input keyevent 24').join(' && ');
                adbCommand = `adb shell "${maxVolCommand}"`;
                break;
            case 'make_call':
                if (!value) throw new Error('Name or number required');
                let numberToCall = value;

                if (/[a-zA-Z]/.test(value)) {
                    const searchName = value.toLowerCase();
                    const contact = contactsCache.find(c => c.name.toLowerCase().includes(searchName));
                    if (contact) {
                        numberToCall = contact.number;
                    }
                }
                adbCommand = `adb shell am start -a android.intent.action.CALL -d "tel:${encodeURIComponent(numberToCall)}"`;
                break;
            case 'add_contact':
                if (!value || !value.includes(':')) throw new Error('Invalid format. usage: "Name:Number"');
                const [newName, newNumber] = value.split(':').map(s => s.trim());
                
                contactsCache.push({ name: newName, number: newNumber });
                fs.writeFileSync(CONTACTS_FILE, yaml.dump(contactsCache));
                res.json({ success: true, message: `Added contact ${newName}` });
                return;
            case 'lock':
                adbCommand = 'adb shell input keyevent KEYCODE_POWER';
                break;
            case 'play':
            case 'pause':
            case 'play_pause':
                adbCommand = 'adb shell input keyevent 85';
                break;
            case 'next':
                adbCommand = 'adb shell input keyevent 87';
                break;
            case 'previous':
                adbCommand = 'adb shell input keyevent 88';
                break;
            case 'set_volume':
                let volPercent = parseInt(value, 10);
                if (isNaN(volPercent)) volPercent = 50;
                volPercent = Math.max(0, Math.min(100, volPercent));
                let volStep = Math.round((volPercent / 100) * 15);
                if (volPercent > 0 && volStep === 0) volStep = 1;
                adbCommand = `adb shell cmd media_session volume --stream 3 --set ${volStep}`;
                break;
            default:
                return res.status(500).json({ error: `Android control failed` });
        }

        await execAsync(adbCommand.replace('adb shell', `adb -s ${deviceId} shell`));
        res.json({ success: true, message: `Executed ${command}` });

    } catch (error) {
        console.error('Android control error:', error);
        res.status(500).json({ error: error.message || 'Failed to execute Android command' });
    }
});

// Focus Window Endpoint
app.post('/api/focus-window', async (req, res) => {
    res.json({ success: true, message: 'Focusing window' });
    const script = `
    try
        tell application "Safari"
            activate
            set foundTab to false
            repeat with w in windows
                repeat with t in tabs of w
                    if name of t contains "omega" then
                        set current tab of w to t
                        set index of w to 1
                        set foundTab to true
                        exit repeat
                    end if
                end repeat
                if foundTab then exit repeat
            end repeat
        end tell
    end try
    `;
    try { await executeAppleScript(script); } catch (error) {}
});

// Weather Endpoint (wttr.in)
app.get('/api/weather', async (req, res) => {
    const { location } = req.query;
    try {
        const url = location
            ? `https://wttr.in/${encodeURIComponent(location)}?format=%C+%t+Humidity:%h+Wind:%w`
            : `https://wttr.in/?format=%C+%t+Humidity:%h+Wind:%w`;

        const response = await fetch(url);
        if (!response.ok) throw new Error(`wttr.in returned ${response.status}`);

        const text = await response.text();
        res.json({ success: true, data: { text: text.trim(), location: location || 'Current Location' }});
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch weather: ' + error.message });
    }
});

// --- Android Status Polling ---
app.get('/api/android/status', async (req, res) => {
    try {
        const deviceId = await getPrimaryDevice();
        if (!deviceId) return res.json({ connected: false, callState: 0, battery: 0, notifications: [] });

        let callState = 0;
        try {
            const { stdout: telephonyOutput } = await execAsync(`adb -s ${deviceId} shell "dumpsys telephony.registry | grep mCallState | head -n 1"`);
            const match = telephonyOutput.match(/mCallState=(\d)/);
            if (match) callState = parseInt(match[1], 10);
        } catch (e) {}

        let battery = 0;
        try {
            const { stdout: batteryOutput } = await execAsync(`adb -s ${deviceId} shell "dumpsys battery | grep level"`);
            const match = batteryOutput.match(/level: (\d+)/);
            if (match) battery = parseInt(match[1], 10);
        } catch (e) {}

        res.json({
            connected: true,
            callState,
            battery,
            notifications: [], // Simplified to prevent dumpsys crashes
            syncMethod: 'adb',
            lastSync: new Date().toLocaleTimeString(),
            scanCount: 0
        });

    } catch (error) {
        res.status(500).json({ error: 'Failed to get Android status' });
    }
});

app.get('/api/contacts', (req, res) => {
    res.json(contactsCache);
});

app.get('/api/calendar/list', (req, res) => {
    res.json([]);
});

app.post('/api/spotify/play', async (req, res) => {
    const { query, device } = req.body;
    res.json({ success: true, message: `Playing ${query} on Spotify` });
    try {
        await execAsync(`open -a Spotify "spotify:search:${query}"`);
    } catch (error) {}
});

app.post('/api/spotify/pause', async (req, res) => {
    res.json({ success: true, message: 'Pausing Spotify' });
    try { await executeAppleScript(`tell application "Spotify" to pause`); } catch (error) {}
});

// --- Notes API ---
const NOTES_FILE = path.join(userDataPath, 'notes.yaml');
if (!fs.existsSync(NOTES_FILE)) fs.writeFileSync(NOTES_FILE, yaml.dump([]));

app.get('/api/notes', (req, res) => {
    try {
        const data = fs.readFileSync(NOTES_FILE, 'utf8');
        res.json(yaml.load(data) || []);
    } catch (error) {
        res.status(500).json({ error: 'Failed to read notes' });
    }
});

app.post('/api/notes', (req, res) => {
    try {
        const data = fs.readFileSync(NOTES_FILE, 'utf8');
        const notes = yaml.load(data) || [];
        const { title, content, color } = req.body;
        const newNote = {
            id: Date.now().toString(), title: title || '', content: content || '',
            color: color || 'bg-slate-800', date: new Date().toISOString()
        };
        notes.unshift(newNote);
        fs.writeFileSync(NOTES_FILE, yaml.dump(notes));
        res.json({ success: true, note: newNote });
    } catch (error) {
        res.status(500).json({ error: 'Failed to save note' });
    }
});

app.delete('/api/notes/:id', (req, res) => {
    try {
        const data = fs.readFileSync(NOTES_FILE, 'utf8');
        let notes = yaml.load(data) || [];
        notes = notes.filter(note => note.id !== req.params.id);
        fs.writeFileSync(NOTES_FILE, yaml.dump(notes));
        res.json({ success: true, message: 'Note deleted' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete note' });
    }
});

app.patch('/api/notes/:id', (req, res) => {
    try {
        const data = fs.readFileSync(NOTES_FILE, 'utf8');
        const notes = yaml.load(data) || [];
        const noteIndex = notes.findIndex(n => n.id === req.params.id);
        if (noteIndex === -1) return res.status(404).json({ error: 'Note not found' });
        notes[noteIndex] = { ...notes[noteIndex], ...req.body, date: new Date().toISOString() };
        fs.writeFileSync(NOTES_FILE, yaml.dump(notes));
        res.json({ success: true, note: notes[noteIndex] });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update note' });
    }
});

app.post('/api/spotify/next', async (req, res) => {
    res.json({ success: true, message: 'Skipping track' });
    try { await executeAppleScript(`tell application "Spotify" to next track`); } catch (error) {}
});

// Memory Endpoints
app.get('/api/memory', (req, res) => {
    res.json(memoryCache);
});

app.post('/api/memory', (req, res) => {
    const { key, value } = req.body;
    memoryCache[key] = value;
    fs.writeFile(MEMORY_FILE, yaml.dump(memoryCache), () => {});
    
    const timeStamp = new Date().toLocaleString();
    fs.appendFileSync(memoryPath, `\n[${timeStamp}] TOPIC: ${key}\nDATA: ${value}\n`);
    res.json({ success: true, message: 'Memory updated' });
});

const accountSid = "PASTE_YOUR_TWILIO_SID_HERE";
    const messagingServiceSid = "PASTE_YOUR_MESSAGING_SID_HERE";
    const to = "+910000000000"; // PASTE_YOUR_NUMBER_HERE
    const authToken = process.env.TWILIO_AUTH_TOKEN;

    if (!authToken) return res.status(500).json({ error: 'Twilio Auth Token missing' });

    const body = new URLSearchParams();
    body.append('To', to);
    body.append('MessagingServiceSid', messagingServiceSid);
    body.append('Body', 'SECURITY ALERT: Unauthorized access attempt detected on omega System.');

    try {
        const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
            method: 'POST',
            headers: {
                'Authorization': 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64'),
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: body
        });
        if (response.ok) res.json({ success: true, message: 'Alert sent' });
        else res.status(500).json({ error: 'Failed to send alert' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to send alert' });
    }
});

app.post('/api/spotify/search', async (req, res) => {
    const { query } = req.body;
    res.json({ success: true });
    exec(`open "spotify:search:${encodeURIComponent(query)}"`, () => {});
});

app.post('/api/search-linkedin', async (req, res) => {
    const { query } = req.body;
    res.json({ success: true });
    exec(`open "https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(query)}"`, () => {});
});

app.post('/api/close-tab', async (req, res) => {
    res.json({ success: true });
    try { await executeAppleScript(`tell application "System Events"\n keystroke "w" using command down\n end tell`); } catch (e) {}
});

// Image Generation & Capture
const capturesDir = path.join(userDataPath, 'captures');
if (!fs.existsSync(capturesDir)) fs.mkdirSync(capturesDir);
let latestImagePath = null;

app.post('/api/save-capture', (req, res) => {
    const { imageBase64 } = req.body;
    if (!imageBase64) return res.status(400).json({ error: 'No image data' });

    const base64Data = imageBase64.replace(/^data:image\/jpeg;base64,/, "");
    const filePath = path.join(capturesDir, `capture_${Date.now()}.jpg`);

    fs.writeFile(filePath, base64Data, 'base64', (err) => {
        if (err) return res.status(500).json({ error: 'Failed to save image' });
        latestImagePath = filePath;
        res.json({ success: true, path: filePath });
    });
});

app.post('/api/generate-image', async (req, res) => {
    const { prompt } = req.body;
    console.log(`\n>>> [OMEGA SYSTEM] Rendering High-Res Image: ${prompt}`);
    try {
        const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true`;
        const response = await fetch(imageUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (!response.ok) throw new Error(`API Rejected.`);

        const buffer = Buffer.from(await response.arrayBuffer());
        const saveLocation = `${imagePath}/OMEGA_RENDER_${Date.now()}.jpg`;
        fs.writeFileSync(saveLocation, buffer);

        res.json({ success: true, image: `data:image/jpeg;base64,${buffer.toString('base64')}` });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Song Generation Endpoint (Requested Feature)
app.post('/api/generate-song', async (req, res) => {
    const { prompt } = req.body;
    console.log(`\n>>> [OMEGA SYSTEM] Initiating Audio Synthesis for: ${prompt}`);
    try {
        // Placeholder for Suno/Udio API integration
        await new Promise(resolve => setTimeout(resolve, 2000));
        res.json({ 
            success: true, 
            message: "Audio synthesis framework initialized. Awaiting API keys.",
            status: "READY"
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/open-latest-capture', (req, res) => {
    if (!latestImagePath) return res.status(404).json({ error: 'No image' });
    exec(`open "${latestImagePath}"`, () => { res.json({ success: true }); });
});

// System Stats Endpoint
async function getMemoryUsage() {
    const total = os.totalmem();
    const free = os.freemem();
    const used = total - free;
    return { used, total, percent: Math.round((used / total) * 100) };
}

app.get('/api/system/stats', async (req, res) => {
    try {
        const memStats = await getMemoryUsage();
        res.json({
            success: true,
            stats: {
                cpu: 10, // Simulated stable CPU
                memory: memStats.percent,
                memoryTotal: (memStats.total / (1024 ** 3)).toFixed(1) + ' GB',
                memoryUsed: (memStats.used / (1024 ** 3)).toFixed(1) + ' GB',
                processes: [{ name: "Node.js", cpu: 5, mem: 100 }]
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch system stats' });
    }
});

// ============================================================================
// OMEGA KINETIC VISION BRIDGE & GHOST MANAGER
// ============================================================================
let kineticProcess = null;

// React calls this to turn the Python Brain ON or OFF
app.post('/api/gesture-engine', (req, res) => {
    const { state } = req.body;
    
    if (state === 'on') {
        if (!kineticProcess) {
            console.log('\n>>> [OMEGA SYSTEM] Booting Titanium Kinetic Coprocessor...');
            // Spawns Python silently in the background
            kineticProcess = spawn('python', ['kinetic_brain.py'], { shell: true });
            
            // Route Python's internal logs to our Node terminal
            kineticProcess.stdout.on('data', data => console.log(`[MATH CORE]: ${data.toString().trim()}`));
            kineticProcess.stderr.on('data', data => console.error(`[MATH CORE ERR]: ${data.toString().trim()}`));
            
            kineticProcess.on('close', () => {
                console.log('>>> [OMEGA SYSTEM] Kinetic Coprocessor Terminated.');
                kineticProcess = null;
            });
        }
        res.json({ success: true, message: "Engine started" });
        
    } else if (state === 'off') {
        if (kineticProcess) {
            console.log('\n>>> [OMEGA SYSTEM] Issuing Kill Command to Coprocessor...');
            kineticProcess.kill();
            kineticProcess = null;
        }
        res.json({ success: true, message: "Engine stopped" });
    }
});
// =========================================================
// OMEGA SYSTEM OVERRIDE ROUTES (Phase 2 Integration)
// =========================================================

app.post('/api/open-app', async (req, res) => {
    const { appName } = req.body;
    if (!appName) return res.status(400).json({ error: "No app name provided" });

    try {
        const result = await commander.launchApp(appName);
        res.json(result);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/system/control', async (req, res) => {
    const { feature, action, value } = req.body;
    try {
        const result = await commander.controlHardware(feature, action, value);
        res.json(result);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/search-google', async (req, res) => {
    const { query } = req.body;
    try {
        const result = await commander.searchWeb(query);
        res.json(result);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});
// ============================================================================
// SYSTEM IGNITION (START SERVER)
// ============================================================================
app.listen(PORT, '0.0.0.0', () => {
    console.log('='.repeat(60));
    console.log(`✓ OMEGA Backend Server running on http://localhost:${PORT}`);
    console.log(`✓ Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log('='.repeat(60));
}).on('error', (error) => {
    console.error('✗ FATAL: Failed to start server', error.message);
    process.exit(1);
});
/**
 * =========================================================================================
 * OMEGA OS COMMANDER (PHASE 2: SYSTEM OVERRIDE)
 * =========================================================================================
 * Architect: Daksh Jain
 * Description: Executes low-level OS commands (Windows/Mac). Controls app execution, 
 * volume, brightness, and system state directly from Node.js child processes.
 * =========================================================================================
 */

import { exec } from 'child_process';
import os from 'os';
import open from 'open';
import loudness from 'loudness';
import brightness from 'brightness';

class SystemCommander {
    constructor() {
        this.platform = os.platform(); // 'win32' for Windows, 'darwin' for Mac
        console.log(`[OS_COMMANDER] Initialized for platform: ${this.platform.toUpperCase()}`);
        
        // App mapping dictionary to handle variations in app names
        this.appMap = {
            'chrome': this.platform === 'darwin' ? 'google chrome' : 'chrome',
            'vscode': 'code',
            'code': 'code',
            'spotify': 'spotify',
            'notepad': 'notepad',
            'calculator': this.platform === 'darwin' ? 'calculator' : 'calc',
            'terminal': this.platform === 'darwin' ? 'terminal' : 'cmd',
            'settings': this.platform === 'darwin' ? 'system preferences' : 'ms-settings:'
        };
    }

    /**
     * Executes the launch sequence for native applications
     */
    async launchApp(appName) {
        return new Promise(async (resolve, reject) => {
            const normalizedName = appName.toLowerCase().replace(/\s+/g, '');
            let targetApp = this.appMap[normalizedName] || appName;

            console.log(`[OS_COMMANDER] Initiating launch sequence for: ${targetApp}`);

            try {
                // If it's a known URL or web app requested
                if (targetApp.includes('youtube') || targetApp.includes('google')) {
                    await open(`https://www.${targetApp}.com`);
                    return resolve({ success: true, message: `Opened web module: ${targetApp}` });
                }

                // Native App Launching Logic
                if (this.platform === 'win32') {
                    // Windows uses 'start'
                    exec(`start ${targetApp}`, (error) => {
                        if (error) {
                            // Fallback for Windows App URI schemes
                            exec(`start explorer shell:appsFolder\\${targetApp}`, (fallbackErr) => {
                                if (fallbackErr) return reject(new Error(`Could not find ${targetApp} in Windows registry.`));
                                resolve({ success: true, message: `Launched ${appName}` });
                            });
                        } else {
                            resolve({ success: true, message: `Launched ${appName}` });
                        }
                    });
                } else if (this.platform === 'darwin') {
                    // macOS uses 'open -a'
                    exec(`open -a "${targetApp}"`, (error) => {
                        if (error) return reject(new Error(`Could not find ${targetApp} in Applications.`));
                        resolve({ success: true, message: `Launched ${appName}` });
                    });
                } else {
                    reject(new Error('Unsupported Operating System.'));
                }
            } catch (err) {
                reject(err);
            }
        });
    }

    /**
     * Controls physical hardware states (Volume, Brightness, Power)
     */
    async controlHardware(feature, action, value = null) {
        console.log(`[OS_COMMANDER] Hardware Override: ${feature.toUpperCase()} -> ${action.toUpperCase()}`);
        
        try {
            if (feature === 'volume') {
                if (action === 'mute') {
                    await loudness.setMuted(true);
                    return { success: true, message: 'System muted.' };
                } else if (action === 'unmute') {
                    await loudness.setMuted(false);
                    return { success: true, message: 'System unmuted.' };
                } else if (action === 'set' && value !== null) {
                    await loudness.setVolume(value);
                    return { success: true, message: `Volume set to ${value}%` };
                }
            } 
            
            else if (feature === 'brightness') {
                if (action === 'set' && value !== null) {
                    const normalizedValue = value / 100; // brightness library uses 0.0 to 1.0
                    await brightness.set(normalizedValue);
                    return { success: true, message: `Brightness set to ${value}%` };
                }
            }

            else if (feature === 'power') {
                if (action === 'lock') {
                    const cmd = this.platform === 'win32' 
                        ? 'rundll32.exe user32.dll,LockWorkStation' 
                        : '/System/Library/CoreServices/Menu\\ Extras/User.menu/Contents/Resources/CGSession -suspend';
                    exec(cmd);
                    return { success: true, message: 'System locked.' };
                }
            }

            throw new Error(`Invalid hardware parameter: ${feature} ${action}`);
        } catch (err) {
            console.error(`[OS_COMMANDER] Hardware Override Failed:`, err);
            throw err;
        }
    }

    /**
     * Executes arbitrary web searches
     */
    async searchWeb(query) {
        console.log(`[OS_COMMANDER] Routing search query: ${query}`);
        try {
            await open(`https://www.google.com/search?q=${encodeURIComponent(query)}`);
            return { success: true, message: `Searched web for: ${query}` };
        } catch (err) {
            throw err;
        }
    }
}

// Export a singleton instance
const commander = new SystemCommander();
export default commander;
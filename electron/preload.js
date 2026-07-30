const { contextBridge, ipcRenderer, shell } = require('electron');

contextBridge.exposeInMainWorld('electron', {
    authenticate: () => ipcRenderer.invoke('auth-biometric'),
    openExternal: (url) => shell.openExternal(url),
    onDeepLinkAuth: (callback) => ipcRenderer.on('deep-link-auth', (_event, token) => callback(token))
});

window.addEventListener('DOMContentLoaded', () => {
    const replaceText = (selector, text) => {
        const element = document.getElementById(selector)
        if (element) element.innerText = text
    }

    for (const dependency of ['chrome', 'node', 'electron']) {
        replaceText(`${dependency}-version`, process.versions[dependency])
    }
})

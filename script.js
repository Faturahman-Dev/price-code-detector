// Mapping kode harga
const codeMapping = {
    'T': '1',
    'K': '2',
    'S': '3',
    'Y': '4',
    'A': '5',
    'F': '6',
    'R': '7',
    'I': '8',
    'L': '9',
    'P': '0',
    'E': '00',
    'N': '000'
};

// DOM Elements
const kodeInput = document.getElementById('kodeInput');
const translateBtn = document.getElementById('translateBtn');
const clearBtn = document.getElementById('clearBtn');
const copyBtn = document.getElementById('copyBtn');
const speakBtn = document.getElementById('speakBtn');
const saveBtn = document.getElementById('saveBtn');
const resultText = document.getElementById('resultText');
const charCount = document.getElementById('charCount');
const digitCount = document.getElementById('digitCount');
const legendGrid = document.getElementById('legendGrid');
const historyList = document.getElementById('historyList');
const notification = document.getElementById('notification');
const menuBtn = document.getElementById('menuBtn');
const closeMenu = document.getElementById('closeMenu');
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('overlay');
const installBtn = document.querySelector('.install-btn-header');
const installPrompt = document.getElementById('installPrompt');
const installConfirm = document.getElementById('installConfirm');
const installCancel = document.getElementById('installCancel');
const offlineIndicator = document.getElementById('offlineIndicator');

// Settings elements
const notifToggle = document.getElementById('notifToggle');
const soundToggle = document.getElementById('soundToggle');
const autoSaveToggle = document.getElementById('autoSaveToggle');
const darkModeToggle = document.getElementById('darkModeToggle');
const clearHistoryBtn = document.getElementById('clearHistory');
const resetSettingsBtn = document.getElementById('resetSettings');

// State
let currentResult = '';
let history = [];
let deferredPrompt = null;

// Initialize
function initApp() {
    loadSettings();
    loadHistory();
    initializeLegend();
    setupEventListeners();
    checkNetworkStatus();
    setupServiceWorker();
    
    // Focus on input
    kodeInput.focus();
    
    // Check if app is installed
    checkIfInstalled();
}

// Load settings from localStorage
function loadSettings() {
    const settings = JSON.parse(localStorage.getItem('kodeHargaSettings')) || {
        notifications: true,
        sound: true,
        autoSave: true,
        darkMode: false
    };
    
    notifToggle.checked = settings.notifications;
    soundToggle.checked = settings.sound;
    autoSaveToggle.checked = settings.autoSave;
    darkModeToggle.checked = settings.darkMode;
    
    if (settings.darkMode) {
        document.body.classList.add('dark-mode');
    }
}

// Save settings to localStorage
function saveSettings() {
    const settings = {
        notifications: notifToggle.checked,
        sound: soundToggle.checked,
        autoSave: autoSaveToggle.checked,
        darkMode: darkModeToggle.checked
    };
    
    localStorage.setItem('kodeHargaSettings', JSON.stringify(settings));
    
    // Apply dark mode
    if (settings.darkMode) {
        document.body.classList.add('dark-mode');
    } else {
        document.body.classList.remove('dark-mode');
    }
    
    showNotification('Pengaturan disimpan', 'success');
}

// Load history from localStorage
function loadHistory() {
    history = JSON.parse(localStorage.getItem('kodeHargaHistory')) || [];
    renderHistory();
}

// Save history to localStorage
function saveToHistory(kode, hasil) {
    if (!autoSaveToggle.checked) return;
    
    const historyItem = {
        kode,
        hasil,
        timestamp: new Date().toISOString()
    };
    
    history.unshift(historyItem);
    
    // Keep only last 50 items
    if (history.length > 50) {
        history = history.slice(0, 50);
    }
    
    localStorage.setItem('kodeHargaHistory', JSON.stringify(history));
    renderHistory();
}

// Render history list
function renderHistory() {
    if (history.length === 0) {
        historyList.innerHTML = `
            <div class="empty-history">
                <i class="fas fa-history fa-3x"></i>
                <p>Belum ada riwayat</p>
            </div>
        `;
        return;
    }
    
    let html = '';
    history.forEach((item, index) => {
        const time = new Date(item.timestamp).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit'
        });
        
        html += `
            <div class="history-item">
                <div class="history-content">
                    <span class="history-code">${item.kode}</span>
                    <span class="history-result">${item.hasil}</span>
                </div>
                <div class="history-time">
                    <i class="far fa-clock"></i>
                    ${time}
                    <button class="btn-small" onclick="deleteHistoryItem(${index})" style="margin-left: auto;">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    });
    
    historyList.innerHTML = html;
}

// Delete history item
function deleteHistoryItem(index) {
    if (confirm('Hapus item ini dari riwayat?')) {
        history.splice(index, 1);
        localStorage.setItem('kodeHargaHistory', JSON.stringify(history));
        renderHistory();
        showNotification('Item dihapus', 'info');
    }
}

// Clear all history
function clearAllHistory() {
    if (history.length === 0) {
        showNotification('Riwayat sudah kosong', 'info');
        return;
    }
    
    if (confirm('Hapus semua riwayat?')) {
        history = [];
        localStorage.removeItem('kodeHargaHistory');
        renderHistory();
        showNotification('Semua riwayat dihapus', 'success');
    }
}

// Initialize legend
function initializeLegend() {
    const legendItems = [];
    
    for (const [char, value] of Object.entries(codeMapping)) {
        const legendItem = document.createElement('div');
        legendItem.className = 'legend-item';
        legendItem.innerHTML = `
            <div class="legend-char">${char}</div>
            <div class="legend-value">= ${value}</div>
        `;
        legendItem.addEventListener('click', () => {
            kodeInput.value += char;
            translateCode();
            showNotification(`Huruf ${char} ditambahkan`, 'info');
        });
        legendItems.push(legendItem);
    }
    
    legendGrid.append(...legendItems);
}

// Translate kode
function translateCode() {
    const input = kodeInput.value.trim().toUpperCase();
    
    if (!input) {
        resultText.textContent = '-';
        copyBtn.disabled = true;
        speakBtn.disabled = true;
        saveBtn.disabled = true;
        updateCounts(0, 0);
        resetLegendHighlight();
        return;
    }
    
    let result = '';
    let validChars = [];
    
    // Terjemahkan setiap karakter
    for (let char of input) {
        if (codeMapping[char]) {
            result += codeMapping[char];
            validChars.push(char);
        } else {
            // Karakter tidak valid
            showNotification(`Karakter "${char}" tidak dikenali!`, 'error');
            resultText.textContent = 'ERROR';
            resultText.style.color = 'var(--danger)';
            copyBtn.disabled = true;
            speakBtn.disabled = true;
            saveBtn.disabled = true;
            updateCounts(input.length, 0);
            resetLegendHighlight();
            return;
        }
    }
    
    // Tampilkan hasil
    currentResult = result;
    resultText.textContent = result;
    resultText.style.color = 'var(--primary)';
    copyBtn.disabled = false;
    speakBtn.disabled = false;
    saveBtn.disabled = false;
    
    // Update counts
    updateCounts(input.length, result.length);
    
    // Highlight legend
    highlightLegend(validChars);
    
    // Auto-save to history
    if (autoSaveToggle.checked) {
        saveToHistory(input, result);
    }
    
    // Play success sound if enabled
    if (soundToggle.checked) {
        playSuccessSound();
    }
}

// Update karakter dan digit count
function updateCounts(chars, digits) {
    charCount.textContent = `${chars} huruf`;
    digitCount.textContent = `${digits} angka`;
}

// Highlight legend items
function highlightLegend(chars) {
    resetLegendHighlight();
    
    const legendItems = legendGrid.querySelectorAll('.legend-item');
    legendItems.forEach(item => {
        const char = item.querySelector('.legend-char').textContent;
        if (chars.includes(char)) {
            item.classList.add('active');
        }
    });
}

// Reset legend highlight
function resetLegendHighlight() {
    const legendItems = legendGrid.querySelectorAll('.legend-item');
    legendItems.forEach(item => {
        item.classList.remove('active');
    });
}

// Clear input
function clearInput() {
    kodeInput.value = '';
    resultText.textContent = '-';
    copyBtn.disabled = true;
    speakBtn.disabled = true;
    saveBtn.disabled = true;
    updateCounts(0, 0);
    resetLegendHighlight();
    kodeInput.focus();
    showNotification('Input dibersihkan', 'info');
}

// Copy hasil ke clipboard
async function copyResult() {
    try {
        await navigator.clipboard.writeText(currentResult);
        showNotification('Hasil disalin!', 'success');
        
        // Play copy sound if enabled
        if (soundToggle.checked) {
            playCopySound();
        }
    } catch (err) {
        showNotification('Gagal menyalin', 'error');
    }
}

// Speak result using SpeechSynthesis
function speakResult() {
    if (!('speechSynthesis' in window)) {
        showNotification('Browser tidak mendukung text-to-speech', 'error');
        return;
    }
    
    const utterance = new SpeechSynthesisUtterance(currentResult);
    utterance.lang = 'id-ID';
    utterance.rate = 0.8;
    
    speechSynthesis.speak(utterance);
    showNotification('Membacakan hasil...', 'info');
}

// Save result manually
function saveResult() {
    const input = kodeInput.value.trim().toUpperCase();
    if (input && currentResult) {
        saveToHistory(input, currentResult);
        showNotification('Hasil disimpan ke riwayat', 'success');
    }
}

// Play success sound
function playSuccessSound() {
    const audio = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEAQB8AAEAfAAABAAgAZGF0YQ');
    // Simple beep sound
    const context = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = context.createOscillator();
    const gainNode = context.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(context.destination);
    
    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    gainNode.gain.setValueAtTime(0.3, context.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.1);
    
    oscillator.start(context.currentTime);
    oscillator.stop(context.currentTime + 0.1);
}

// Play copy sound
function playCopySound() {
    const context = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = context.createOscillator();
    const gainNode = context.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(context.destination);
    
    oscillator.frequency.value = 1200;
    oscillator.type = 'sine';
    gainNode.gain.setValueAtTime(0.3, context.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.05);
    
    oscillator.start(context.currentTime);
    oscillator.stop(context.currentTime + 0.05);
}

// Show notification
function showNotification(message, type) {
    if (!notifToggle.checked && type !== 'error') return;
    
    notification.textContent = message;
    notification.className = 'notification';
    
    // Set warna berdasarkan type
    switch(type) {
        case 'success':
            notification.style.background = 'var(--success)';
            break;
        case 'error':
            notification.style.background = 'var(--danger)';
            break;
        case 'warning':
            notification.style.background = 'var(--warning)';
            break;
        default:
            notification.style.background = 'var(--primary)';
    }
    
    notification.classList.add('show');
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

// Check network status
function checkNetworkStatus() {
    const updateOnlineStatus = () => {
        if (navigator.onLine) {
            offlineIndicator.classList.remove('show');
        } else {
            offlineIndicator.classList.add('show');
            showNotification('Anda sedang offline', 'warning');
        }
    };
    
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    
    updateOnlineStatus();
}

// Setup service worker
function setupServiceWorker() {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js')
                .then(registration => {
                    console.log('Service Worker terdaftar dengan scope:', registration.scope);
                })
                .catch(error => {
                    console.log('Service Worker gagal:', error);
                });
        });
    }
}

// Check if app is installed
function checkIfInstalled() {
    if (window.matchMedia('(display-mode: standalone)').matches) {
        installBtn.style.display = 'none';
    }
}

// Setup event listeners
function setupEventListeners() {
    // Main functionality
    translateBtn.addEventListener('click', translateCode);
    clearBtn.addEventListener('click', clearInput);
    copyBtn.addEventListener('click', copyResult);
    speakBtn.addEventListener('click', speakResult);
    saveBtn.addEventListener('click', saveResult);
    
    // Quick buttons
    document.querySelectorAll('.quick-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            kodeInput.value = this.dataset.code;
            translateCode();
        });
    });
    
    // Keyboard shortcuts
    kodeInput.addEventListener('input', function() {
        if (this.value.trim()) {
            translateCode();
        } else {
            resultText.textContent = '-';
            copyBtn.disabled = true;
            speakBtn.disabled = true;
            saveBtn.disabled = true;
            updateCounts(0, 0);
            resetLegendHighlight();
        }
    });
    
    kodeInput.addEventListener('keyup', function(e) {
        if (e.key === 'Enter') {
            translateCode();
        }
        if (e.key === 'Escape') {
            clearInput();
        }
    });
    
    // Menu and navigation
    menuBtn.addEventListener('click', () => {
        sidebar.style.left = '0';
        overlay.classList.add('active');
    });
    
    closeMenu.addEventListener('click', closeSidebar);
    overlay.addEventListener('click', closeSidebar);
    
    // Sidebar menu items
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.dataset.section;
            navigateToSection(section);
            closeSidebar();
        });
    });
    
    // Bottom navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.dataset.section;
            navigateToSection(section);
        });
    });
    
    // Settings
    notifToggle.addEventListener('change', saveSettings);
    soundToggle.addEventListener('change', saveSettings);
    autoSaveToggle.addEventListener('change', saveSettings);
    darkModeToggle.addEventListener('change', saveSettings);
    
    clearHistoryBtn.addEventListener('click', clearAllHistory);
    resetSettingsBtn.addEventListener('click', () => {
        if (confirm('Reset semua pengaturan ke default?')) {
            localStorage.removeItem('kodeHargaSettings');
            loadSettings();
            showNotification('Pengaturan direset', 'success');
        }
    });
    
    // PWA installation
    installBtn.addEventListener('click', showInstallPrompt);
    installConfirm.addEventListener('click', installApp);
    installCancel.addEventListener('click', hideInstallPrompt);
    
    // Listen for beforeinstallprompt event
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        installBtn.style.display = 'flex';
    });
    
    // App installed event
    window.addEventListener('appinstalled', () => {
        installBtn.style.display = 'none';
        hideInstallPrompt();
        showNotification('Aplikasi berhasil diinstal!', 'success');
    });
}

// Navigate to section
function navigateToSection(sectionId) {
    // Hide all sections
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Show selected section
    document.getElementById(`${sectionId}Section`).classList.add('active');
    
    // Update active nav items
    document.querySelectorAll('.nav-item, .menu-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.section === sectionId) {
            item.classList.add('active');
        }
    });
}

// Close sidebar
function closeSidebar() {
    sidebar.style.left = '-280px';
    overlay.classList.remove('active');
}

// Show install prompt
function showInstallPrompt() {
    if (deferredPrompt) {
        installPrompt.classList.add('show');
    } else {
        showNotification('Aplikasi sudah dapat diinstal melalui menu browser', 'info');
    }
}

// Hide install prompt
function hideInstallPrompt() {
    installPrompt.classList.remove('show');
}

// Install app
async function installApp() {
    if (!deferredPrompt) return;
    
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
        console.log('User accepted the install prompt');
    } else {
        console.log('User dismissed the install prompt');
    }
    
    deferredPrompt = null;
    hideInstallPrompt();
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);

// Prevent pull-to-refresh on mobile
document.addEventListener('touchmove', function(e) {
    if (e.touches.length !== 1) return;
    e.preventDefault();
}, { passive: false });
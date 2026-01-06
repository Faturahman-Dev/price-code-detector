// PWA Features

// Register Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        navigator.serviceWorker.register('service-worker.js')
            .then(function(registration) {
                console.log('ServiceWorker registration successful with scope: ', registration.scope);
            })
            .catch(function(err) {
                console.log('ServiceWorker registration failed: ', err);
            });
    });
}

// Detect if app is running in standalone mode
function isRunningStandalone() {
    return (window.matchMedia('(display-mode: standalone)').matches) || 
           (window.navigator.standalone) || 
           (document.referrer.includes('android-app://'));
}

// Add to Home Screen functionality
let deferredPrompt;

window.addEventListener('beforeinstallprompt', (e) => {
    // Prevent Chrome 67 and earlier from automatically showing the prompt
    e.preventDefault();
    // Stash the event so it can be triggered later
    deferredPrompt = e;
    
    // Show install button
    const installBtn = document.querySelector('.install-btn-header');
    if (installBtn) {
        installBtn.style.display = 'flex';
    }
    
    // Show custom install prompt after 5 seconds
    setTimeout(() => {
        if (deferredPrompt && !isRunningStandalone()) {
            showInstallPrompt();
        }
    }, 5000);
});

// Handle app installed event
window.addEventListener('appinstalled', (evt) => {
    console.log('Aplikasi diinstal');
    deferredPrompt = null;
    
    // Hide install button
    const installBtn = document.querySelector('.install-btn-header');
    if (installBtn) {
        installBtn.style.display = 'none';
    }
    
    // Hide install prompt
    hideInstallPrompt();
    
    // Show success notification
    if (window.showNotification) {
        window.showNotification('Aplikasi berhasil diinstal!', 'success');
    }
});

// Check network status for PWA
function updateOnlineStatus() {
    const offlineIndicator = document.getElementById('offlineIndicator');
    if (offlineIndicator) {
        if (navigator.onLine) {
            offlineIndicator.classList.remove('show');
        } else {
            offlineIndicator.classList.add('show');
        }
    }
}

window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);

// Initialize
updateOnlineStatus();

// Export functions for use in other files
window.showInstallPrompt = function() {
    const installPrompt = document.getElementById('installPrompt');
    if (installPrompt) {
        installPrompt.classList.add('show');
    }
};

window.hideInstallPrompt = function() {
    const installPrompt = document.getElementById('installPrompt');
    if (installPrompt) {
        installPrompt.classList.remove('show');
    }
};

window.installApp = async function() {
    if (deferredPrompt) {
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
};

// Check if app is installed
if (isRunningStandalone()) {
    console.log('App is running in standalone mode');
    const installBtn = document.querySelector('.install-btn-header');
    if (installBtn) {
        installBtn.style.display = 'none';
    }
}

// Prevent default browser behavior for PWA
if (window.history && window.history.pushState) {
    window.history.pushState(null, null, window.location.href);
    window.onpopstate = function(event) {
        window.history.go(1);
    };
}
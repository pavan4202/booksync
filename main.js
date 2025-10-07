document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('file-input');
    const audioPlayer = document.getElementById('audio-player');
    const createSessionBtn = document.getElementById('create-session-btn');
    const joinSessionBtn = document.getElementById('join-session-btn');
    const mySignalText = document.getElementById('my-signal');
    const remoteSignalText = document.getElementById('remote-signal');
    const connectionStatus = document.getElementById('connection-status');
    const notificationArea = document.getElementById('notification-area');

    let peer = null;
    let seeking = false;

    // --- Notifications ---
    function showNotification(message, duration = 3000) {
        notificationArea.textContent = message;
        notificationArea.style.display = 'block';
        if (duration > 0) {
            setTimeout(() => {
                notificationArea.style.display = 'none';
            }, duration);
        }
    }

    // --- Peer Connection Setup ---
    function setupPeer(initiator) {
        if (peer) {
            peer.destroy();
        }

        peer = new SimplePeer({
            initiator: initiator,
            trickle: false,
        });

        peer.on('error', (err) => console.error('peer error', err));

        peer.on('connect', () => {
            connectionStatus.textContent = 'Connected';
            connectionStatus.className = 'connected';
            createSessionBtn.disabled = true;
            joinSessionBtn.disabled = true;
            remoteSignalText.disabled = true;
        });

        peer.on('close', () => {
            connectionStatus.textContent = 'Disconnected';
            connectionStatus.className = 'disconnected';
            createSessionBtn.disabled = false;
            joinSessionBtn.disabled = false;
            remoteSignalText.disabled = false;
            peer = null;
        });

        peer.on('signal', (data) => {
            const signalData = JSON.stringify(data);
            mySignalText.value = signalData;
            navigator.clipboard.writeText(signalData);
            const message = initiator ? 'Offer copied to clipboard! Send it to your friend.' : 'Answer copied to clipboard! Send it back to your friend.';
            showNotification(message);
        });

        peer.on('data', (data) => {
            const message = JSON.parse(data.toString());
            seeking = true; // Prevent sending seek event back
            switch (message.type) {
                case 'PLAY':
                    audioPlayer.play();
                    break;
                case 'PAUSE':
                    audioPlayer.pause();
                    break;
                case 'SEEK':
                    audioPlayer.currentTime = message.time;
                    break;
                case 'NEW_SONG':
                    showNotification(`Your friend selected: ${message.name}. Please select the same file.`, 0);
                    break;
            }
            // Reset seeking flag after a short delay
            setTimeout(() => seeking = false, 500);
        });
    }

    createSessionBtn.addEventListener('click', () => {
        setupPeer(true);
    });

    joinSessionBtn.addEventListener('click', () => {
        if (!peer) {
            setupPeer(false);
        }
        try {
            peer.signal(JSON.parse(remoteSignalText.value));
        } catch (err) {
            console.error('Invalid signal data', err);
            showNotification('Invalid signal data. Please check the value you pasted.');
        }
    });


    // --- Player Logic ---
    function sendSyncData(data) {
        if (peer && peer.connected) {
            try {
                peer.send(JSON.stringify(data));
            } catch (error) {
                console.error('Error sending data: ', error);
            }
        }
    }

    fileInput.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (file) {
            audioPlayer.src = URL.createObjectURL(file);
            notificationArea.style.display = 'none'; // Hide song change notification
            sendSyncData({ type: 'NEW_SONG', name: file.name });
        }
    });

    audioPlayer.addEventListener('play', () => {
        if (!seeking) sendSyncData({ type: 'PLAY' });
    });

    audioPlayer.addEventListener('pause', () => {
        if (!seeking) sendSyncData({ type: 'PAUSE' });
    });

    audioPlayer.addEventListener('seeked', () => {
        if (!seeking) sendSyncData({ type: 'SEEK', time: audioPlayer.currentTime });
    });

    // Register service worker for PWA
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js')
            .then(reg => console.log('Service worker registered', reg))
            .catch(err => console.error('Service worker not registered', err));
    }
});
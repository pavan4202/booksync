// --- Utility Functions ---
function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

const appConfig = {
    data() {
        return {
            // Player state
            audioSrc: null,
            trackTitle: '',
            trackArtist: '',
            artworkSrc: '',
            isPlaying: false,
            playbackTime: 0,
            trackDuration: 0,
            mode: 'music', // 'music' or 'audiobook'
            playbackRate: 1,
            playbackRates: [1, 1.25, 1.5, 2, 0.75],

            // Playlist state
            playlist: [], // Will hold file handles
            currentTrackIndex: -1,

            // Connection state
            peer: null,
            connected: false,
            ws: null,
            roomName: '',
            joinRoomName: '',
            connectionStep: 'initial', // 'initial', 'waiting'

            // UI State
            showConnectionModal: false,
            notification: '',
            copyButtonText: 'Copy',
            seeking: false,
        };
    },
    computed: {
        connectionStatus() {
            return this.connected ? 'Connected' : 'Disconnected';
        },
        connectionClass() {
            return this.connected ? 'connected' : 'disconnected';
        },
        displayTitle() {
            return this.trackTitle || (this.playlist[this.currentTrackIndex]?.name.replace(/\.[^/.]+$/, "")) || 'No track selected';
        },
        displayArtist() {
            return this.trackArtist || (this.playlist.length > 0 ? 'Local Folder' : '');
        },
        audioFileName() {
            return this.playlist[this.currentTrackIndex]?.name || '';
        }
    },
    methods: {
        formatTime,
        setMode(mode) {
            this.mode = mode;
            this.resetPlayerState();
        },
        resetPlayerState() {
            if (this.$refs.audioPlayer) this.$refs.audioPlayer.pause();
            this.audioSrc = null;
            this.trackTitle = '';
            this.trackArtist = '';
            this.artworkSrc = '';
            this.isPlaying = false;
            this.playbackTime = 0;
            this.trackDuration = 0;
            this.playbackRate = 1;
            this.playlist = [];
            this.currentTrackIndex = -1;
            if (this.$refs.audioPlayer) this.$refs.audioPlayer.playbackRate = 1;
        },
        async selectFolder() {
            if (!window.showDirectoryPicker) {
                this.notification = 'Folder selection is not supported by your browser.';
                return;
            }
            try {
                const dirHandle = await window.showDirectoryPicker();
                const audioFiles = [];
                for await (const entry of dirHandle.values()) {
                    if (entry.kind === 'file' && entry.name.match(/\.(mp3|wav|ogg|aac|flac|m4a)$/i)) {
                        audioFiles.push(entry);
                    }
                }
                if (audioFiles.length > 0) {
                    this.playlist = audioFiles.sort((a, b) => a.name.localeCompare(b.name));
                    this.playTrack(0);
                } else {
                    this.notification = 'No audio files found in the selected folder.';
                }
            } catch (err) {
                console.error('Error selecting folder:', err);
            }
        },
        async playTrack(index) {
            if (index < 0 || index >= this.playlist.length) return;

            this.currentTrackIndex = index;
            const fileHandle = this.playlist[index];
            const file = await fileHandle.getFile();

            // Reset track-specific info
            this.trackTitle = '';
            this.trackArtist = '';
            this.artworkSrc = '';
            this.isPlaying = false;
            this.playbackTime = 0;

            this.audioSrc = URL.createObjectURL(file);
            this.sendSyncData({ type: 'CHANGE_TRACK', index });

            window.jsmediatags.read(file, {
                onSuccess: (tag) => {
                    const { title, artist, picture } = tag.tags;
                    this.trackTitle = title || '';
                    this.trackArtist = artist || '';
                    if (picture) {
                        const base64String = btoa(String.fromCharCode.apply(null, picture.data));
                        this.artworkSrc = `data:${picture.format};base64,${base64String}`;
                    }
                },
                onError: (error) => { console.log('No metadata found for this track.'); }
            });
            this.$nextTick(() => {
                this.$refs.audioPlayer.play();
            });
        },
        nextTrack() {
            if (this.playlist.length === 0) return;
            const newIndex = (this.currentTrackIndex + 1) % this.playlist.length;
            this.playTrack(newIndex);
        },
        previousTrack() {
            if (this.playlist.length === 0) return;
            const newIndex = (this.currentTrackIndex - 1 + this.playlist.length) % this.playlist.length;
            this.playTrack(newIndex);
        },
        togglePlayPause() {
            const audioPlayer = this.$refs.audioPlayer;
            if (!audioPlayer.src) return;
            if (this.isPlaying) audioPlayer.pause();
            else audioPlayer.play();
        },
        updateProgress() {
            const audioPlayer = this.$refs.audioPlayer;
            this.playbackTime = audioPlayer.currentTime;
            this.trackDuration = audioPlayer.duration || 0;
        },
        seek(event) {
            this.$refs.audioPlayer.currentTime = event.target.value;
        },
        skip(seconds) {
            this.$refs.audioPlayer.currentTime += seconds;
            this.sendSyncData({ type: 'SEEK', time: this.$refs.audioPlayer.currentTime });
        },
        changeSpeed() {
            const currentIndex = this.playbackRates.indexOf(this.playbackRate);
            const nextIndex = (currentIndex + 1) % this.playbackRates.length;
            const newRate = this.playbackRates[nextIndex];
            this.playbackRate = newRate;
            this.$refs.audioPlayer.playbackRate = newRate;
            this.sendSyncData({ type: 'CHANGE_SPEED', rate: newRate });
        },
        sendSyncData(data) {
            if (this.peer && this.connected) {
                try {
                    this.peer.send(JSON.stringify(data));
                } catch (error) { console.error('Error sending data: ', error); }
            }
        },
        handlePlay() {
            this.isPlaying = true;
            if (!this.seeking) this.sendSyncData({ type: 'PLAY' });
        },
        handlePause() {
            this.isPlaying = false;
            if (!this.seeking) this.sendSyncData({ type: 'PAUSE' });
        },
        handleSeek() {
            if (!this.seeking) this.sendSyncData({ type: 'SEEK', time: this.$refs.audioPlayer.currentTime });
        },
        // --- New Connection Logic ---
        closeConnectionModal() {
            if (this.ws) {
                this.ws.close();
                this.ws = null;
            }
            if (this.peer) {
                this.peer.destroy();
                this.peer = null;
            }
            this.showConnectionModal = false;
            this.connectionStep = 'initial';
            this.roomName = '';
            this.joinRoomName = '';
            this.notification = '';
            this.connected = false;
        },
        copyToClipboard(text) {
            navigator.clipboard.writeText(text);
            this.copyButtonText = 'Copied!';
            setTimeout(() => this.copyButtonText = 'Copy', 2000);
        },
        setupWebSocket() {
            // Use 'ws' for local development, 'wss' for production
            const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            // Assuming server is running on the same host, port 8080
            this.ws = new WebSocket(`${wsProtocol}//${window.location.hostname}:8080`);

            this.ws.onopen = () => {
                console.log('WebSocket connected');
            };

            this.ws.onmessage = (event) => {
                const data = JSON.parse(event.data);
                switch (data.type) {
                    case 'roomCreated':
                        this.roomName = data.roomName;
                        this.connectionStep = 'waiting';
                        break;
                    case 'roomJoined':
                        this.roomName = data.roomName;
                        this.notification = `Joined room ${this.roomName}. Connecting to peer...`;
                        this.setupPeer(false); // Joiner is not the initiator
                        break;
                    case 'peerJoined':
                        this.notification = 'Peer joined. Initiating connection...';
                        this.setupPeer(true); // Creator is the initiator
                        break;
                    case 'offer':
                    case 'answer':
                    case 'candidate':
                        if (this.peer) this.peer.signal(data);
                        break;
                    case 'peerLeft':
                        this.notification = 'Peer has disconnected.';
                        this.connected = false;
                        if(this.peer) this.peer.destroy();
                        this.peer = null;
                        // Don't close the modal, stay in the room
                        this.connectionStep = 'waiting';
                        break;
                    case 'error':
                        this.notification = data.message;
                        break;
                }
            };

            this.ws.onclose = () => {
                console.log('WebSocket disconnected');
                // Don't reset everything if the peer connection is already established
                if (!this.connected) {
                    this.notification = 'Connection to server lost.';
                    this.connectionStep = 'initial';
                }
            };

            this.ws.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.notification = 'Could not connect to the signaling server.';
                this.connectionStep = 'initial';
            };
        },
        createRoom() {
            this.setupWebSocket();
            // Need to wait for the connection to be open before sending
            this.ws.onopen = () => {
                this.ws.send(JSON.stringify({ type: 'create' }));
            };
        },
        joinRoom() {
            this.setupWebSocket();
            // Need to wait for the connection to be open before sending
            this.ws.onopen = () => {
                this.ws.send(JSON.stringify({ type: 'join', roomName: this.joinRoomName.toUpperCase() }));
            };
        },
        setupPeer(initiator) {
            if (this.peer) this.peer.destroy();
            // Trickle is often better for faster connection setup
            this.peer = new SimplePeer({ initiator, trickle: true });

            this.peer.on('error', (err) => {
                console.error('peer error', err);
                this.notification = 'P2P connection error. Please try again.';
                this.closeConnectionModal();
            });

            this.peer.on('connect', () => {
                this.connected = true;
                this.notification = 'Successfully connected!';
                setTimeout(() => {
                    this.showConnectionModal = false;
                    this.notification = '';
                }, 1500);
            });

            this.peer.on('close', () => {
                if(this.connected) {
                  this.notification = 'Peer disconnected.';
                }
                this.closeConnectionModal();
            });

            this.peer.on('signal', (data) => {
                // Send signal data through the WebSocket
                if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                    // The server expects 'offer', 'answer', or 'candidate' as type
                    // SimplePeer's signal data already has a 'type' property for offer/answer
                    // and a 'candidate' property for candidates. We can just forward it.
                    this.ws.send(JSON.stringify(data));
                }
            });

            this.peer.on('data', (data) => {
                const message = JSON.parse(data.toString());
                this.seeking = true;
                const audioPlayer = this.$refs.audioPlayer;

                switch (message.type) {
                    case 'PLAY': audioPlayer.play(); break;
                    case 'PAUSE': audioPlayer.pause(); break;
                    case 'SEEK': audioPlayer.currentTime = message.time; break;
                    case 'CHANGE_SPEED':
                        this.playbackRate = message.rate;
                        audioPlayer.playbackRate = message.rate;
                        break;
                    case 'CHANGE_TRACK':
                        this.playTrack(message.index);
                        break;
                }
                setTimeout(() => this.seeking = false, 500);
            });
        }
    },
    mounted() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('sw.js')
                .then(reg => console.log('Service worker registered', reg))
                .catch(err => console.error('Service worker not registered', err));
        }
    }
};

const app = Vue.createApp(appConfig);

if (typeof QUnit === 'undefined') {
    app.mount('#app');
}
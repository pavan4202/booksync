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
            audioFileName: '',
            trackTitle: '',
            trackArtist: '',
            artworkSrc: '',
            isPlaying: false,
            playbackTime: 0,
            trackDuration: 0,
            mode: 'music', // 'music' or 'audiobook'
            playbackRate: 1,
            playbackRates: [1, 1.25, 1.5, 2, 0.75],

            // Connection state
            peer: null,
            connected: false,
            mySignal: '',
            remoteSignal: '',

            // UI State
            showConnectionModal: false,
            notification: '',
            copyButtonText: 'Copy',
            seeking: false, // Prevents event loops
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
            return this.trackTitle || this.audioFileName || 'No track selected';
        },
        displayArtist() {
            return this.trackArtist || (this.audioFileName ? 'Local File' : '');
        }
    },
    methods: {
        // --- UI & Player Methods ---
        formatTime,
        setMode(mode) {
            this.mode = mode;
            if (this.$refs.audioPlayer) this.$refs.audioPlayer.pause();
            this.audioSrc = null;
            this.audioFileName = '';
            this.trackTitle = '';
            this.trackArtist = '';
            this.artworkSrc = '';
            this.isPlaying = false;
            this.playbackTime = 0;
            this.trackDuration = 0;
            this.playbackRate = 1;
            if (this.$refs.audioPlayer) this.$refs.audioPlayer.playbackRate = 1;
        },
        openFilePicker() {
            document.getElementById('file-input').click();
        },
        handleFileChange(event) {
            const file = event.target.files[0];
            if (!file) return;

            // Reset state for new file
            this.setMode(this.mode);

            this.audioSrc = URL.createObjectURL(file);
            this.audioFileName = file.name;
            this.notification = '';
            this.sendSyncData({ type: 'NEW_SONG', name: file.name });

            // Read metadata using jsmediatags
            window.jsmediatags.read(file, {
                onSuccess: (tag) => {
                    console.log('Metadata found:', tag);
                    const { title, artist, picture } = tag.tags;
                    this.trackTitle = title || '';
                    this.trackArtist = artist || '';

                    if (picture) {
                        const base64String = btoa(String.fromCharCode.apply(null, picture.data));
                        this.artworkSrc = `data:${picture.format};base64,${base64String}`;
                    }
                },
                onError: (error) => {
                    console.log('No metadata found, falling back to filename.');
                    this.trackTitle = this.audioFileName.replace(/\.[^/.]+$/, "");
                }
            });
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
            const audioPlayer = this.$refs.audioPlayer;
            audioPlayer.currentTime += seconds;
            this.sendSyncData({ type: 'SEEK', time: audioPlayer.currentTime });
        },
        changeSpeed() {
            const currentIndex = this.playbackRates.indexOf(this.playbackRate);
            const nextIndex = (currentIndex + 1) % this.playbackRates.length;
            const newRate = this.playbackRates[nextIndex];
            this.playbackRate = newRate;
            this.$refs.audioPlayer.playbackRate = newRate;
            this.sendSyncData({ type: 'CHANGE_SPEED', rate: newRate });
        },

        // --- P2P Sync Methods ---
        sendSyncData(data) {
            if (this.peer && this.connected) {
                try {
                    this.peer.send(JSON.stringify(data));
                } catch (error) {
                    console.error('Error sending data: ', error);
                }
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

        // --- Connection (Modal) Methods ---
        copySignal(signal) {
            navigator.clipboard.writeText(signal);
            this.copyButtonText = 'Copied!';
            setTimeout(() => this.copyButtonText = 'Copy', 2000);
        },
        setupPeer(initiator) {
            if (this.peer) this.peer.destroy();

            this.peer = new SimplePeer({ initiator, trickle: false });

            this.peer.on('error', (err) => {
                console.error('peer error', err);
                this.notification = 'Connection error. Please try again.';
                this.peer = null;
            });

            this.peer.on('connect', () => {
                this.connected = true;
                this.notification = 'Successfully connected!';
                this.showConnectionModal = false;
            });

            this.peer.on('close', () => {
                this.connected = false;
                this.peer = null;
                this.mySignal = '';
                this.notification = 'Connection closed.';
            });

            this.peer.on('signal', (data) => {
                this.mySignal = JSON.stringify(data);
                if (!initiator) this.copySignal(this.mySignal);
            });

            this.peer.on('data', (data) => {
                const message = JSON.parse(data.toString());
                this.seeking = true;
                const audioPlayer = this.$refs.audioPlayer;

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
                    case 'CHANGE_SPEED':
                        this.playbackRate = message.rate;
                        audioPlayer.playbackRate = message.rate;
                        break;
                    case 'NEW_SONG':
                        this.notification = `Friend selected: ${message.name}. Please select the same file.`;
                        break;
                }
                setTimeout(() => this.seeking = false, 500);
            });
        },
        createSession() {
            this.setupPeer(true);
        },
        joinSession() {
            if (!this.remoteSignal.trim()) {
                this.notification = 'Please paste the session code.';
                return;
            }
            this.setupPeer(false);
            this.$nextTick(() => {
                try {
                    this.peer.signal(JSON.parse(this.remoteSignal));
                } catch (err) {
                    console.error('Invalid signal data', err);
                    this.notification = 'Invalid session code.';
                    this.peer = null;
                }
            });
        }
    },
    mounted() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js')
                .then(reg => console.log('Service worker registered', reg))
                .catch(err => console.error('Service worker not registered', err));
        }
    }
};

const app = Vue.createApp(appConfig);

if (typeof QUnit === 'undefined') {
    app.mount('#app');
}
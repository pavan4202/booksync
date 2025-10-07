const app = Vue.createApp({
    data() {
        return {
            audioSrc: null,
            audioFileName: '',
            peer: null,
            connected: false,
            mySignal: '',
            remoteSignal: '',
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
        }
    },
    methods: {
        handleFileChange(event) {
            const file = event.target.files[0];
            if (file) {
                this.audioSrc = URL.createObjectURL(file);
                this.audioFileName = file.name;
                this.notification = ''; // Clear song change notification
                this.sendSyncData({ type: 'NEW_SONG', name: file.name });
            }
        },
        copySignal(signal) {
            navigator.clipboard.writeText(signal);
            this.copyButtonText = 'Copied!';
            setTimeout(() => this.copyButtonText = 'Copy', 2000);
        },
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
            if (!this.seeking) this.sendSyncData({ type: 'PLAY' });
        },
        handlePause() {
            if (!this.seeking) this.sendSyncData({ type: 'PAUSE' });
        },
        handleSeek() {
            if (!this.seeking) this.sendSyncData({ type: 'SEEK', time: this.$refs.audioPlayer.currentTime });
        },
        setupPeer(initiator) {
            if (this.peer) {
                this.peer.destroy();
            }

            const p = new SimplePeer({ initiator, trickle: false });
            this.peer = p;

            p.on('error', (err) => {
                console.error('peer error', err);
                this.notification = 'Connection error. Please try again.';
                this.peer = null; // Reset peer state on error
            });

            p.on('connect', () => {
                this.connected = true;
                this.notification = 'Successfully connected!';
                setTimeout(() => this.notification = '', 3000);
            });

            p.on('close', () => {
                this.connected = false;
                this.peer = null;
                this.mySignal = '';
                this.notification = 'Connection closed.';
            });

            p.on('signal', (data) => {
                this.mySignal = JSON.stringify(data);
                if (!initiator) {
                    this.copySignal(this.mySignal);
                }
            });

            p.on('data', (data) => {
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
                this.notification = 'Please paste the session code from your friend.';
                return;
            }
            this.setupPeer(false);
            // Give Vue time to create the peer and its signal event listener
            this.$nextTick(() => {
                try {
                    this.peer.signal(JSON.parse(this.remoteSignal));
                } catch (err) {
                    console.error('Invalid signal data', err);
                    this.notification = 'Invalid session code. Please check what you pasted.';
                    this.peer = null; // Reset peer state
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
});

app.mount('#app');
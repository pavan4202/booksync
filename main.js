const app = Vue.createApp({
    data() {
        return {
            audioSrc: null,
            peer: null,
            connected: false,
            mySignal: '',
            remoteSignal: '',
            notification: '',
            copyNotification: '',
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
        showCopyNotification(message) {
            this.copyNotification = message;
            setTimeout(() => this.copyNotification = '', 3000);
        },
        handleFileChange(event) {
            const file = event.target.files[0];
            if (file) {
                this.audioSrc = URL.createObjectURL(file);
                this.notification = ''; // Clear song change notification
                this.sendSyncData({ type: 'NEW_SONG', name: file.name });
            }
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

            p.on('error', (err) => console.error('peer error', err));

            p.on('connect', () => this.connected = true);

            p.on('close', () => {
                this.connected = false;
                this.peer = null;
            });

            p.on('signal', (data) => {
                const signalData = JSON.stringify(data);
                this.mySignal = signalData;
                navigator.clipboard.writeText(signalData);
                const message = initiator ? 'Offer copied! Send it to your friend.' : 'Answer copied! Send it back.';
                this.showCopyNotification(message);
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
            if (!this.peer) {
                this.setupPeer(false);
            }
            try {
                this.peer.signal(JSON.parse(this.remoteSignal));
            } catch (err) {
                console.error('Invalid signal data', err);
                this.notification = 'Invalid signal data. Please check what you pasted.';
            }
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
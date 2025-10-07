// The application's template, copied from the latest index.html
const appTemplate = `
    <div class="mode-switcher">
        <button :class="{ active: mode === 'music' }" @click="setMode('music')">Music</button>
        <button :class="{ active: mode === 'audiobook' }" @click="setMode('audiobook')">Audiobook</button>
    </div>
    <div class="player-container">
        <div class="artwork-container">
            <img v-if="artworkSrc" :src="artworkSrc" alt="Artwork">
            <span v-else class="material-symbols-outlined">{{ mode === 'music' ? 'music_note' : 'menu_book' }}</span>
        </div>
        <div class="track-info">
            <h2 class="track-title">{{ displayTitle }}</h2>
            <p class="track-artist">{{ displayArtist }}</p>
        </div>
        <audio ref="audioPlayer" :src="audioSrc" @timeupdate="updateProgress" @loadedmetadata="updateProgress" @play="handlePlay" @pause="handlePause" @seeked="handleSeek"></audio>
        <div class="progress-bar-container">
            <input type="range" class="progress-bar" :value="playbackTime" @input="seek" min="0" :max="trackDuration">
            <div class="time-display">
                <span>{{ formatTime(playbackTime) }}</span>
                <span>{{ formatTime(trackDuration) }}</span>
            </div>
        </div>
        <div class="controls" v-if="mode === 'music'">
            <button class="control-btn" @click="openFilePicker"><span class="material-symbols-outlined">playlist_add</span></button>
            <input id="file-input" type="file" @change="handleFileChange" accept="audio/*" style="display: none;">
            <button class="control-btn main-btn" @click="togglePlayPause"><span class="material-symbols-outlined">{{ isPlaying ? 'pause' : 'play_arrow' }}</span></button>
            <button class="control-btn" @click="showConnectionModal = true"><span class="material-symbols-outlined">sync</span></button>
        </div>
        <div class="controls" v-if="mode === 'audiobook'">
            <button class="control-btn" @click="skip(-15)"><span class="material-symbols-outlined">replay_10</span></button>
            <input id="file-input-audiobook" type="file" @change="handleFileChange" accept="audio/*" style="display: none;">
            <button class="control-btn main-btn" @click="togglePlayPause"><span class="material-symbols-outlined">{{ isPlaying ? 'pause' : 'play_arrow' }}</span></button>
            <button class="control-btn" @click="skip(30)"><span class="material-symbols-outlined">forward_30</span></button>
        </div>
        <div class="shared-controls">
            <button class="control-btn" v-if="mode === 'audiobook'" @click="changeSpeed">{{ playbackRate }}x</button>
            <button class="control-btn" @click="openFilePicker"><span class="material-symbols-outlined">playlist_add</span></button>
            <button class="control-btn" @click="showConnectionModal = true"><span class="material-symbols-outlined">sync</span></button>
        </div>
    </div>
    <div class="modal-overlay" v-if="showConnectionModal" @click.self="showConnectionModal = false">
        <div class="modal-content">
            <h2>Sync Play</h2>
            <div class="status"><span class="status-dot" :class="connectionClass"></span><span>{{ connectionStatus }}</span></div>
            <div v-if="!peer">
                <button class="modal-btn" @click="createSession">Create Session</button>
                <p class="or-divider"><span>or</span></p>
                <textarea v-model="remoteSignal" placeholder="Paste friend's session code here"></textarea>
                <button class="modal-btn" @click="joinSession" :disabled="!remoteSignal">Join Session</button>
            </div>
            <div v-if="mySignal">
                <h3>Your Session Code:</h3>
                <div class="signal-wrapper">
                    <textarea :value="mySignal" readonly></textarea>
                    <button class="copy-button" @click="copySignal(mySignal)">{{ copyButtonText }}</button>
                </div>
            </div>
            <div v-if="notification" class="notification">{{ notification }}</div>
        </div>
    </div>
`;


QUnit.module('Utility Functions', function() {
  QUnit.test('formatTime should correctly format seconds', function(assert) {
    assert.strictEqual(formatTime(0), '0:00', 'formats 0 seconds');
    assert.strictEqual(formatTime(5), '0:05', 'formats single-digit seconds');
    assert.strictEqual(formatTime(59), '0:59', 'formats 59 seconds');
    assert.strictEqual(formatTime(60), '1:00', 'formats exactly 1 minute');
    assert.strictEqual(formatTime(65), '1:05', 'formats 1 minute and 5 seconds');
    assert.strictEqual(formatTime(125), '2:05', 'formats 2 minutes and 5 seconds');
    assert.strictEqual(formatTime(3599), '59:59', 'formats 59 minutes and 59 seconds');
  });
});

QUnit.module('Vue App Methods', function(hooks) {
  hooks.beforeEach(function() {
    this.originalWriteText = navigator.clipboard.writeText;
    navigator.clipboard.writeText = async () => Promise.resolve();
    this.originalJsmediatags = window.jsmediatags;

    const testConfig = { ...appConfig, template: appTemplate };
    this.vm = Vue.createApp(testConfig).mount('#app');
  });

  hooks.afterEach(function() {
    this.vm.$.appContext.app.unmount();
    navigator.clipboard.writeText = this.originalWriteText;
    window.jsmediatags = this.originalJsmediatags;
  });

  QUnit.test('setMode should change the mode and reset player state', function(assert) {
    this.vm.audioFileName = 'test.mp3';
    this.vm.isPlaying = true;
    this.vm.setMode('audiobook');
    assert.strictEqual(this.vm.mode, 'audiobook', 'Mode is set to audiobook');
    assert.strictEqual(this.vm.audioFileName, '', 'audioFileName is reset');
    assert.false(this.vm.isPlaying, 'isPlaying is reset');
  });

  QUnit.test('skip should change the currentTime on the audio player', function(assert) {
    this.vm.$refs.audioPlayer.currentTime = 30;
    this.vm.skip(15);
    assert.strictEqual(this.vm.$refs.audioPlayer.currentTime, 45, 'Correctly skips forward');
    this.vm.skip(-10);
    assert.strictEqual(this.vm.$refs.audioPlayer.currentTime, 35, 'Correctly skips backward');
  });

  QUnit.test('changeSpeed should cycle through playbackRates', function(assert) {
    assert.strictEqual(this.vm.playbackRate, 1, 'Initial playback rate is 1');
    this.vm.changeSpeed();
    assert.strictEqual(this.vm.playbackRate, 1.25, 'Rate changes to 1.25');
    this.vm.changeSpeed();
    this.vm.changeSpeed();
    this.vm.changeSpeed();
    assert.strictEqual(this.vm.playbackRate, 0.75, 'Rate changes to 0.75');
    this.vm.changeSpeed();
    assert.strictEqual(this.vm.playbackRate, 1, 'Rate cycles back to 1');
  });

  QUnit.test('handleFileChange should update state and read metadata on success', function(assert) {
    const done = assert.async();
    // Use a proper File object to satisfy URL.createObjectURL
    const mockFile = new File([""], "test.mp3", { type: "audio/mpeg" });
    const mockTags = {
        tags: {
            title: 'Test Title',
            artist: 'Test Artist',
            picture: { format: 'image/jpeg', data: [1, 2, 3] }
        }
    };
    window.jsmediatags = { read: (file, callbacks) => callbacks.onSuccess(mockTags) };

    this.vm.handleFileChange({ target: { files: [mockFile] } });

    this.vm.$nextTick(() => {
        assert.strictEqual(this.vm.trackTitle, 'Test Title', 'trackTitle is updated');
        assert.strictEqual(this.vm.trackArtist, 'Test Artist', 'trackArtist is updated');
        assert.ok(this.vm.artworkSrc.startsWith('data:image/jpeg;base64,'), 'artworkSrc is updated');
        done();
    });
  });

  QUnit.test('handleFileChange should fall back to filename on metadata error', function(assert) {
    const done = assert.async();
    const mockFile = new File([""], "no-tags.mp3", { type: "audio/mpeg" });
    window.jsmediatags = { read: (file, callbacks) => callbacks.onError(new Error('No tags')) };

    this.vm.handleFileChange({ target: { files: [mockFile] } });

    this.vm.$nextTick(() => {
        assert.strictEqual(this.vm.trackTitle, 'no-tags', 'trackTitle falls back to filename');
        assert.strictEqual(this.vm.trackArtist, '', 'trackArtist is empty');
        assert.strictEqual(this.vm.artworkSrc, '', 'artworkSrc is empty');
        done();
    });
  });
});
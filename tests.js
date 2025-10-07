// The application's template, copied from index.html
const appTemplate = `
    <div class="mode-switcher">
        <button :class="{ active: mode === 'music' }" @click="setMode('music')">Music</button>
        <button :class="{ active: mode === 'audiobook' }" @click="setMode('audiobook')">Audiobook</button>
    </div>
    <div class="player-container">
        <div class="artwork-container">
            <span class="material-symbols-outlined">{{ mode === 'music' ? 'music_note' : 'menu_book' }}</span>
        </div>
        <div class="track-info">
            <h2 class="track-title">{{ audioFileName || 'No track selected' }}</h2>
            <p class="track-artist">Local File</p>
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
    // Mock the clipboard API
    this.originalWriteText = navigator.clipboard.writeText;
    navigator.clipboard.writeText = async () => Promise.resolve();

    // Create a fresh app instance for each test with the full template
    const testConfig = { ...appConfig, template: appTemplate };
    this.vm = Vue.createApp(testConfig).mount('#app');
  });

  hooks.afterEach(function() {
    // Clean up
    this.vm.$.appContext.app.unmount();
    navigator.clipboard.writeText = this.originalWriteText;
  });

  QUnit.test('handlePlay should set isPlaying to true', function(assert) {
    this.vm.handlePlay();
    assert.true(this.vm.isPlaying, 'isPlaying is true after handlePlay is called');
  });

  QUnit.test('handlePause should set isPlaying to false', function(assert) {
    this.vm.isPlaying = true; // Set initial state
    this.vm.handlePause();
    assert.false(this.vm.isPlaying, 'isPlaying is false after handlePause is called');
  });

  QUnit.test('copySignal should update copyButtonText and revert it', function(assert) {
    const done = assert.async();
    this.vm.copySignal('test-signal');
    assert.strictEqual(this.vm.copyButtonText, 'Copied!', 'Button text changes to "Copied!"');
    setTimeout(() => {
      assert.strictEqual(this.vm.copyButtonText, 'Copy', 'Button text reverts to "Copy"');
      done();
    }, 2100);
  });

  QUnit.test('setMode should change the mode and reset player state', function(assert) {
    this.vm.audioFileName = 'test.mp3';
    this.vm.isPlaying = true;

    this.vm.setMode('audiobook');

    assert.strictEqual(this.vm.mode, 'audiobook', 'Mode is correctly set to audiobook');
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
    assert.strictEqual(this.vm.$refs.audioPlayer.playbackRate, 1, 'Audio element rate is 1');

    this.vm.changeSpeed();
    assert.strictEqual(this.vm.playbackRate, 1.25, 'Playback rate changes to 1.25');
    assert.strictEqual(this.vm.$refs.audioPlayer.playbackRate, 1.25, 'Audio element rate is 1.25');

    this.vm.changeSpeed();
    this.vm.changeSpeed();
    this.vm.changeSpeed();
    assert.strictEqual(this.vm.playbackRate, 0.75, 'Playback rate changes to 0.75');

    this.vm.changeSpeed();
    assert.strictEqual(this.vm.playbackRate, 1, 'Playback rate cycles back to 1');
  });
});
// The application's template, copied from the latest index.html
const appTemplate = `
    <div id="app-root">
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
            <audio ref="audioPlayer" :src="audioSrc" @timeupdate="updateProgress" @loadedmetadata="updateProgress" @play="handlePlay" @pause="handlePause" @seeked="handleSeek" @ended="nextTrack"></audio>
            <div class="progress-bar-container">
                <input type="range" class="progress-bar" :value="playbackTime" @input="seek" min="0" :max="trackDuration">
                <div class="time-display">
                    <span>{{ formatTime(playbackTime) }}</span>
                    <span>{{ formatTime(trackDuration) }}</span>
                </div>
            </div>
            <div class="controls" v-if="mode === 'music'">
                 <button class="control-btn" @click="previousTrack" :disabled="playlist.length === 0"><span class="material-symbols-outlined">skip_previous</span></button>
                <button class="control-btn main-btn" @click="togglePlayPause"><span class="material-symbols-outlined">{{ isPlaying ? 'pause' : 'play_arrow' }}</span></button>
                <button class="control-btn" @click="nextTrack" :disabled="playlist.length === 0"><span class="material-symbols-outlined">skip_next</span></button>
            </div>
            <div class="controls" v-if="mode === 'audiobook'">
                <button class="control-btn" @click="skip(-15)"><span class="material-symbols-outlined">replay_10</span></button>
                <button class="control-btn main-btn" @click="togglePlayPause"><span class="material-symbols-outlined">{{ isPlaying ? 'pause' : 'play_arrow' }}</span></button>
                <button class="control-btn" @click="skip(30)"><span class="material-symbols-outlined">forward_30</span></button>
            </div>
            <div class="shared-controls">
                <button class="control-btn" v-if="mode === 'audiobook'" @click="changeSpeed">{{ playbackRate }}x</button>
                <button class="control-btn" @click="selectFolder"><span class="material-symbols-outlined">folder_open</span></button>
                <button class="control-btn" @click="showConnectionModal = true"><span class="material-symbols-outlined">sync</span></button>
            </div>
        </div>
        <div class="playlist-container" v-if="playlist.length > 0">
            <h2>{{ mode === 'music' ? 'Playlist' : 'Chapters' }}</h2>
            <ul>
                <li v-for="(track, index) in playlist" :key="track.name" @click="playTrack(index)" :class="{ playing: index === currentTrackIndex }">
                    <span class="track-number">{{ index + 1 }}.</span>
                    <span class="track-name">{{ track.name }}</span>
                </li>
            </ul>
        </div>
    </div>
`;


QUnit.module('Utility Functions', function() {
  QUnit.test('formatTime should correctly format seconds', function(assert) {
    assert.strictEqual(formatTime(0), '0:00', 'formats 0 seconds');
    assert.strictEqual(formatTime(59), '0:59', 'formats 59 seconds');
    assert.strictEqual(formatTime(60), '1:00', 'formats exactly 1 minute');
    assert.strictEqual(formatTime(125), '2:05', 'formats 2 minutes and 5 seconds');
  });
});

QUnit.module('Vue App Methods', function(hooks) {
    let vm;
    hooks.beforeEach(function() {
        this.originalWriteText = navigator.clipboard.writeText;
        navigator.clipboard.writeText = async () => Promise.resolve();

        const testConfig = { ...appConfig, template: appTemplate };
        vm = Vue.createApp(testConfig).mount('#app');
        this.vm = vm;
    });

    hooks.afterEach(function() {
        this.vm.$.appContext.app.unmount();
        navigator.clipboard.writeText = this.originalWriteText;
    });

    QUnit.test('setMode should change the mode and reset player state', function(assert) {
        vm.playlist = [{}]; // Mock playlist to check if it's cleared
        vm.setMode('audiobook');
        assert.strictEqual(vm.mode, 'audiobook', 'Mode is set to audiobook');
        assert.deepEqual(vm.playlist, [], 'Playlist is cleared');
    });

    QUnit.test('changeSpeed should cycle through playbackRates', function(assert) {
        vm.$refs.audioPlayer = { playbackRate: 1 }; // Mock ref
        assert.strictEqual(vm.playbackRate, 1, 'Initial playback rate is 1');
        vm.changeSpeed();
        assert.strictEqual(vm.playbackRate, 1.25, 'Rate changes to 1.25');
    });
});

QUnit.module('Playlist Functionality', function(hooks) {
    let vm;
    hooks.beforeEach(function() {
        // Mock APIs not available in test environment
        window.jsmediatags = { read: (file, cbs) => cbs.onSuccess({tags: {}}) };

        // Mock File System Access API
        window.showDirectoryPicker = async () => {
            return {
                values: async function*() {
                    yield { kind: 'file', name: 'b.mp3' };
                    yield { kind: 'file', name: 'a.mp3' };
                    yield { kind: 'file', name: 'c.txt' }; // Should be ignored
                }
            };
        };

        const testConfig = { ...appConfig, template: appTemplate };
        vm = Vue.createApp(testConfig).mount('#app');

        // Mock getFile which is async
        vm.playlist = [
            { name: 'track1.mp3', getFile: async () => new File([], 'track1.mp3') },
            { name: 'track2.mp3', getFile: async () => new File([], 'track2.mp3') },
            { name: 'track3.mp3', getFile: async () => new File([], 'track3.mp3') }
        ];
    });

    hooks.afterEach(function() {
        vm.$.appContext.app.unmount();
    });

    QUnit.test('selectFolder should create a sorted playlist of audio files', async function(assert) {
        await vm.selectFolder();
        assert.strictEqual(vm.playlist.length, 2, 'Correct number of audio files are loaded');
        assert.strictEqual(vm.playlist[0].name, 'a.mp3', 'Playlist is sorted correctly');
        assert.strictEqual(vm.playlist[1].name, 'b.mp3', 'Playlist is sorted correctly');
        assert.strictEqual(vm.currentTrackIndex, 0, 'Playback starts from the first track');
    });

    QUnit.test('nextTrack should cycle to the next track', async function(assert) {
        vm.currentTrackIndex = 0;
        await vm.nextTrack();
        assert.strictEqual(vm.currentTrackIndex, 1, 'Moves to the next track');

        vm.currentTrackIndex = 2; // Last track
        await vm.nextTrack();
        assert.strictEqual(vm.currentTrackIndex, 0, 'Wraps around to the first track');
    });

    QUnit.test('previousTrack should cycle to the previous track', async function(assert) {
        vm.currentTrackIndex = 1;
        await vm.previousTrack();
        assert.strictEqual(vm.currentTrackIndex, 0, 'Moves to the previous track');

        vm.currentTrackIndex = 0; // First track
        await vm.previousTrack();
        assert.strictEqual(vm.currentTrackIndex, 2, 'Wraps around to the last track');
    });

    QUnit.test('playTrack should play a specific track from the playlist', async function(assert) {
        await vm.playTrack(1);
        assert.strictEqual(vm.currentTrackIndex, 1, 'Plays the specified track index');
        assert.ok(vm.audioSrc.startsWith('blob:'), 'An audio source blob is created');
    });
});
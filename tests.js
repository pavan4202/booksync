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
    // Mock the clipboard API which is not available in the test environment
    this.originalWriteText = navigator.clipboard.writeText;
    navigator.clipboard.writeText = async () => Promise.resolve();

    // Mount a new app instance before each test
    this.vm = Vue.createApp(appConfig).mount('#app');
  });

  hooks.afterEach(function() {
    // Clean up the app instance and restore the original clipboard function
    this.vm.$.appContext.app.unmount();
    navigator.clipboard.writeText = this.originalWriteText;
  });

  QUnit.test('handlePlay should set isPlaying to true', function(assert) {
    this.vm.handlePlay();
    assert.true(this.vm.isPlaying, 'isPlaying is true after handlePlay is called');
  });

  QUnit.test('handlePause should set isPlaying to false', function(assert) {
    // First set it to true
    this.vm.isPlaying = true;
    this.vm.handlePause();
    assert.false(this.vm.isPlaying, 'isPlaying is false after handlePause is called');
  });

  QUnit.test('copySignal should update copyButtonText and revert it', function(assert) {
    const done = assert.async();

    assert.strictEqual(this.vm.copyButtonText, 'Copy', 'Initial button text is "Copy"');
    this.vm.copySignal('test-signal');
    assert.strictEqual(this.vm.copyButtonText, 'Copied!', 'Button text changes to "Copied!" immediately');

    setTimeout(() => {
      assert.strictEqual(this.vm.copyButtonText, 'Copy', 'Button text reverts to "Copy" after 2 seconds');
      done();
    }, 2100);
  });
});
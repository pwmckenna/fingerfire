// Audio Detector - Microphone input for "bang" detection

export class AudioDetector {
    constructor() {
        this.audioContext = null;
        this.analyser = null;
        this.microphone = null;
        this.dataArray = null;
        this.isInitialized = false;

        // Detection settings
        this.threshold = 0.3;          // Volume threshold for triggering shot
        this.cooldown = 300;           // Milliseconds between shots
        this.lastShotTime = 0;

        // Current audio level (0-1)
        this.currentLevel = 0;

        // Callback for shot detection
        this.onShot = null;

        // Running average for better spike detection
        this.levelHistory = [];
        this.historySize = 10;
    }

    async initialize() {
        try {
            // Request microphone access
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: false
                }
            });

            // Create audio context
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

            // Create analyser node
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyser.smoothingTimeConstant = 0.3;

            // Connect microphone to analyser
            this.microphone = this.audioContext.createMediaStreamSource(stream);
            this.microphone.connect(this.analyser);

            // Create data array for frequency data
            this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);

            this.isInitialized = true;
            return true;

        } catch (error) {
            console.error('Failed to initialize audio:', error);
            return false;
        }
    }

    // Call this in the game loop to check for shots
    update() {
        if (!this.isInitialized || !this.analyser) return;

        // Get frequency data
        this.analyser.getByteFrequencyData(this.dataArray);

        // Calculate RMS (root mean square) for volume level
        let sum = 0;
        for (let i = 0; i < this.dataArray.length; i++) {
            const normalized = this.dataArray[i] / 255;
            sum += normalized * normalized;
        }
        const rms = Math.sqrt(sum / this.dataArray.length);

        this.currentLevel = rms;

        // Update history
        this.levelHistory.push(rms);
        if (this.levelHistory.length > this.historySize) {
            this.levelHistory.shift();
        }

        // Calculate average
        const average = this.levelHistory.reduce((a, b) => a + b, 0) / this.levelHistory.length;

        // Detect spike (sudden increase above average and threshold)
        const now = Date.now();
        const isSpike = rms > this.threshold && rms > average * 2;
        const cooldownPassed = now - this.lastShotTime > this.cooldown;

        if (isSpike && cooldownPassed) {
            this.lastShotTime = now;
            if (this.onShot) {
                this.onShot();
            }
            return true;
        }

        return false;
    }

    // Get current audio level (0-1) for visualization
    getLevel() {
        return this.currentLevel;
    }

    // Adjust sensitivity
    setThreshold(value) {
        this.threshold = Math.max(0.1, Math.min(0.8, value));
    }

    // Adjust cooldown between shots
    setCooldown(ms) {
        this.cooldown = Math.max(100, Math.min(1000, ms));
    }

    // Check if microphone is ready
    isReady() {
        return this.isInitialized;
    }

    destroy() {
        if (this.microphone) {
            this.microphone.disconnect();
        }
        if (this.audioContext) {
            this.audioContext.close();
        }
        this.isInitialized = false;
    }
}

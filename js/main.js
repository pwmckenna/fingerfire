// Main - Game initialization and loop

import { Renderer } from './renderer.js';
import { HandTracker } from './handTracker.js';
import { AudioDetector } from './audioDetector.js';
import { BirdSpawner } from './bird.js';
import { Game, GameState } from './game.js';
import { preRenderSprites } from './sprites.js';
import { SoundManager } from './sounds.js';

class FingerFireGame {
    constructor() {
        // DOM Elements
        this.canvas = document.getElementById('game-canvas');
        this.video = document.getElementById('webcam');

        // Screens
        this.permissionScreen = document.getElementById('permission-screen');
        this.calibrationScreen = document.getElementById('calibration-screen');
        this.gameoverScreen = document.getElementById('gameover-screen');
        this.hud = document.getElementById('hud');

        // Calibration status elements
        this.handStatus = document.getElementById('hand-status');
        this.gestureStatus = document.getElementById('gesture-status');
        this.audioStatus = document.getElementById('audio-status');

        // HUD elements
        this.scoreDisplay = document.getElementById('score');
        this.roundDisplay = document.getElementById('round');
        this.birdsDisplay = document.getElementById('birds-left');

        // Game over elements
        this.finalScore = document.getElementById('final-score');
        this.birdsHitDisplay = document.getElementById('birds-hit');

        // Buttons
        this.startBtn = document.getElementById('start-btn');
        this.restartBtn = document.getElementById('restart-btn');
        this.fullscreenBtn = document.getElementById('fullscreen-btn');

        // Core systems
        this.renderer = new Renderer(this.canvas, this.video);
        this.handTracker = new HandTracker();
        this.audioDetector = new AudioDetector();
        this.soundManager = new SoundManager();
        this.sprites = null;

        // Game objects
        this.birdSpawner = null;
        this.game = new Game();

        // Crosshair positions (support dual wield)
        this.crosshairs = [
            { x: this.canvas.width / 2, y: this.canvas.height / 2, active: false, hand: 'Left' },
            { x: this.canvas.width / 2, y: this.canvas.height / 2, active: false, hand: 'Right' }
        ];

        // Timing
        this.lastTime = 0;

        // Bind methods
        this.gameLoop = this.gameLoop.bind(this);
        this.onShot = this.onShot.bind(this);

        // Initialize
        this.init();
    }

    init() {
        // Pre-render sprites (scale 5 = bigger birds)
        this.sprites = preRenderSprites(5);
        this.renderer.setSprites(this.sprites);

        // Initialize bird spawner
        this.birdSpawner = new BirdSpawner(this.canvas.width, this.canvas.height);

        // Set up game callbacks
        this.game.onStateChange = (newState, oldState) => this.onStateChange(newState, oldState);
        this.game.onSpawnBird = (count, speed, round) => this.birdSpawner.spawnWave(count, speed, round);

        // Set up audio callback
        this.audioDetector.onShot = this.onShot;

        // Button event listeners
        this.startBtn.addEventListener('click', () => this.startGame());
        this.restartBtn.addEventListener('click', () => this.restartGame());

        // Click on canvas to pause/unpause
        this.canvas.addEventListener('click', () => this.togglePause());

        // Fullscreen toggle
        this.fullscreenBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleFullscreen();
        });

        // Handle window resize
        window.addEventListener('resize', () => {
            this.renderer.resize();
            this.birdSpawner.resize(this.canvas.width, this.canvas.height);
        });

        // Start game loop
        requestAnimationFrame(this.gameLoop);
    }

    async startGame() {
        this.permissionScreen.classList.add('hidden');
        this.calibrationScreen.classList.remove('hidden');

        // Initialize sound manager (needs user interaction first)
        this.soundManager.initialize();

        try {
            // Initialize hand tracker
            await this.handTracker.initialize(this.video);
            this.updateCalibrationStatus('hand', true);

            // Initialize audio detector
            await this.audioDetector.initialize();
            this.updateCalibrationStatus('audio', true);

            // Start the game state machine
            this.game.startGame();

        } catch (error) {
            console.error('Failed to initialize:', error);
            alert('Failed to access camera or microphone. Please grant permissions and try again.');
            this.permissionScreen.classList.remove('hidden');
            this.calibrationScreen.classList.add('hidden');
        }
    }

    restartGame() {
        this.gameoverScreen.classList.add('hidden');
        this.birdSpawner.clear();
        this.game.restart();
    }

    togglePause() {
        const result = this.game.togglePause();
        if (result !== null) {
            // Paused or unpaused successfully
        }
    }

    toggleFullscreen() {
        const container = document.getElementById('game-container');

        if (!document.fullscreenElement && !document.webkitFullscreenElement) {
            // Enter fullscreen
            if (container.requestFullscreen) {
                container.requestFullscreen();
            } else if (container.webkitRequestFullscreen) {
                container.webkitRequestFullscreen();
            }
        } else {
            // Exit fullscreen
            if (document.exitFullscreen) {
                document.exitFullscreen();
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            }
        }
    }

    updateCalibrationStatus(type, ready) {
        const element = {
            'hand': this.handStatus,
            'gesture': this.gestureStatus,
            'audio': this.audioStatus
        }[type];

        if (element) {
            if (ready) {
                element.classList.add('ready');
                element.textContent = element.textContent.replace('✗', '✓');
            } else {
                element.classList.remove('ready');
                element.textContent = element.textContent.replace('✓', '✗');
            }
        }
    }

    onStateChange(newState, oldState) {
        switch (newState) {
            case GameState.CALIBRATING:
                this.calibrationScreen.classList.remove('hidden');
                this.hud.classList.add('hidden');
                break;

            case GameState.ROUND_START:
                this.calibrationScreen.classList.add('hidden');
                this.hud.classList.remove('hidden');
                this.soundManager.playRoundStart();
                break;

            case GameState.PLAYING:
                break;

            case GameState.GAME_OVER:
                this.hud.classList.add('hidden');
                this.gameoverScreen.classList.remove('hidden');
                this.finalScore.textContent = this.game.score;
                this.birdsHitDisplay.textContent = this.game.totalBirdsHit;
                // Play victory if completed all rounds, otherwise game over
                if (this.game.round >= this.game.maxRounds) {
                    this.soundManager.playVictory();
                } else {
                    this.soundManager.playGameOver();
                }
                break;
        }
    }

    onShot() {
        if (!this.game.isPlaying()) return;
        if (!this.handTracker.hasFingerGun()) return;

        // Get all active finger gun positions
        const positions = this.handTracker.getAllFingerGunPositions(this.canvas.width, this.canvas.height);
        if (positions.length === 0) return;

        // Play gunshot sound
        this.soundManager.playShoot();

        // Check each crosshair for hits (both guns fire simultaneously)
        for (const pos of positions) {
            // Find the matching crosshair for smooth position
            const crosshair = this.crosshairs.find(c => c.active && c.hand === pos.hand) ||
                              this.crosshairs.find(c => c.active);

            const shootX = crosshair ? crosshair.x : pos.x;
            const shootY = crosshair ? crosshair.y : pos.y;

            // Trigger visual effect
            this.game.triggerShot(shootX, shootY);

            // Check for bird hit
            const hitBird = this.birdSpawner.checkHit(shootX, shootY);
            if (hitBird) {
                const points = hitBird.hit();
                this.game.birdHit(points, hitBird.x, hitBird.y);
                this.soundManager.playHit();
            }
        }
    }

    gameLoop(timestamp) {
        // Calculate delta time
        const deltaTime = timestamp - this.lastTime;
        this.lastTime = timestamp;

        // Update systems
        this.audioDetector.update();

        // Update calibration status
        if (this.game.state === GameState.CALIBRATING) {
            this.updateCalibrationStatus('gesture', this.handTracker.hasFingerGun());
        }

        // Update game state
        this.game.update(
            deltaTime,
            this.handTracker.hasFingerGun(),
            this.handTracker.hasHands(),
            this.audioDetector.isReady()
        );

        // Update birds and count escaped ones
        const escapedCount = this.birdSpawner.update(deltaTime);
        for (let i = 0; i < escapedCount; i++) {
            this.game.birdEscaped();
            this.soundManager.playEscape();
        }

        // Update crosshair positions for all finger guns
        const fingerGunPositions = this.handTracker.getAllFingerGunPositions(this.canvas.width, this.canvas.height);

        // Reset all crosshairs to inactive
        for (const crosshair of this.crosshairs) {
            crosshair.active = false;
        }

        // Update crosshairs based on detected finger guns
        for (let i = 0; i < fingerGunPositions.length && i < this.crosshairs.length; i++) {
            const pos = fingerGunPositions[i];
            const crosshair = this.crosshairs[i];

            crosshair.active = true;
            crosshair.hand = pos.hand;
            // Smooth crosshair movement
            crosshair.x += (pos.x - crosshair.x) * 0.3;
            crosshair.y += (pos.y - crosshair.y) * 0.3;
        }

        // Render
        this.render();

        // Update HUD
        this.updateHUD();

        // Continue loop
        requestAnimationFrame(this.gameLoop);
    }

    render() {
        this.renderer.clear();

        // Draw webcam background
        this.renderer.drawWebcamBackground(0.5);

        // Draw birds
        for (const bird of this.birdSpawner.birds) {
            const spriteKey = bird.getSpriteKey();
            const sprite = this.sprites[spriteKey];
            const { x, y, rotation } = bird.getPosition();
            this.renderer.drawSprite(sprite, x, y, rotation);
        }

        // Draw game effects - muzzle flashes
        for (const mf of this.game.muzzleFlashes) {
            this.renderer.drawMuzzleFlash(mf.x, mf.y, mf.frame);
        }

        // Draw hit points
        for (const hp of this.game.hitPoints) {
            this.renderer.drawHitPoints(hp.x, hp.y, hp.points, hp.frame);
        }

        // Draw round banner
        if (this.game.roundBanner) {
            this.renderer.drawRoundBanner(this.game.round, this.game.roundBanner.frame);
        }

        // Draw crosshairs for all active finger guns
        const hasAnyActive = this.crosshairs.some(c => c.active);
        for (const crosshair of this.crosshairs) {
            if (crosshair.active) {
                this.renderer.drawCrosshair(crosshair.x, crosshair.y, true, crosshair.hand);
            }
        }

        // Show dimmed crosshair if no finger guns but game is active
        if (!hasAnyActive && this.game.isActive()) {
            this.renderer.drawCrosshair(this.crosshairs[0].x, this.crosshairs[0].y, false);
        }

        // Draw finger gun indicator
        if (this.game.isActive()) {
            const activeCount = this.crosshairs.filter(c => c.active).length;
            this.renderer.drawFingerGunIndicator(
                hasAnyActive,
                this.crosshairs[0].x,
                this.crosshairs[0].y,
                activeCount
            );
        }

        // Draw audio meter
        if (this.game.isActive() && !this.game.isPaused()) {
            this.renderer.drawAudioMeter(this.audioDetector.getLevel());
        }

        // Draw pause overlay
        if (this.game.isPaused()) {
            this.renderer.drawPauseOverlay();
        }
    }

    updateHUD() {
        const data = this.game.getHUDData();
        this.scoreDisplay.textContent = data.score;
        this.roundDisplay.textContent = data.round;
        this.birdsDisplay.textContent = Math.max(0, data.birdsLeft);
    }
}

// Start the game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new FingerFireGame();
});

// Game State Machine

export const GameState = {
    TITLE: 'title',
    CALIBRATING: 'calibrating',
    ROUND_START: 'round_start',
    PLAYING: 'playing',
    PAUSED: 'paused',
    ROUND_END: 'round_end',
    GAME_OVER: 'game_over'
};

export class Game {
    constructor() {
        // Game state
        this.state = GameState.TITLE;

        // Score and progress
        this.score = 0;
        this.round = 1;
        this.maxRounds = 10;

        // Round tracking
        this.birdsPerRound = 5;
        this.birdsSpawned = 0;
        this.birdsHit = 0;
        this.birdsMissed = 0;
        this.totalBirdsHit = 0;

        // Timing
        this.stateTimer = 0;
        this.spawnTimer = 0;
        this.spawnInterval = 2000; // ms between bird spawns

        // Effects queue
        this.effects = [];

        // Muzzle flashes (array for dual wield)
        this.muzzleFlashes = [];

        // Hit points display
        this.hitPoints = [];

        // Round banner
        this.roundBanner = null;

        // Callbacks
        this.onStateChange = null;
        this.onSpawnBird = null;
    }

    // State transitions
    setState(newState) {
        const oldState = this.state;
        this.state = newState;
        this.stateTimer = 0;

        if (this.onStateChange) {
            this.onStateChange(newState, oldState);
        }

        // State entry actions
        switch (newState) {
            case GameState.ROUND_START:
                this.birdsSpawned = 0;
                this.birdsMissed = 0;
                this.roundBanner = { frame: 0 };
                break;

            case GameState.PLAYING:
                this.spawnTimer = 0;
                break;

            case GameState.ROUND_END:
                break;

            case GameState.GAME_OVER:
                break;
        }
    }

    // Main update loop
    update(deltaTime, hasFingerGun, hasHands, audioReady) {
        this.stateTimer += deltaTime;

        // Update effects
        this.updateEffects();

        switch (this.state) {
            case GameState.TITLE:
                // Waiting for start button
                break;

            case GameState.CALIBRATING:
                // Check if all systems ready
                if (hasFingerGun && audioReady) {
                    // All calibrated, start game
                    setTimeout(() => {
                        this.setState(GameState.ROUND_START);
                    }, 1000);
                }
                break;

            case GameState.ROUND_START:
                // Show round banner
                if (this.roundBanner) {
                    this.roundBanner.frame++;
                    if (this.roundBanner.frame > 120) {
                        this.roundBanner = null;
                        this.setState(GameState.PLAYING);
                    }
                }
                break;

            case GameState.PLAYING:
                // Spawn birds
                this.spawnTimer += deltaTime;
                if (this.spawnTimer >= this.spawnInterval && this.birdsSpawned < this.birdsPerRound) {
                    this.spawnTimer = 0;
                    this.birdsSpawned++;

                    if (this.onSpawnBird) {
                        // Spawn 1-2 birds at a time
                        const count = this.round > 5 ? Math.ceil(Math.random() * 2) : 1;
                        this.onSpawnBird(count, 3 + this.round * 0.3, this.round);
                    }
                }
                break;

            case GameState.ROUND_END:
                if (this.stateTimer > 2000) {
                    this.nextRound();
                }
                break;

            case GameState.GAME_OVER:
                // Waiting for restart
                break;
        }
    }

    // Called when a bird is hit
    birdHit(points, x, y) {
        this.birdsHit++;
        this.totalBirdsHit++;
        this.score += points;

        // Add hit points effect
        this.hitPoints.push({
            x, y,
            points,
            frame: 0
        });

        this.checkRoundEnd();
    }

    // Called when a bird escapes
    birdEscaped() {
        this.birdsMissed++;
        this.checkRoundEnd();
    }

    // Check if round should end
    checkRoundEnd() {
        const totalProcessed = this.birdsHit + this.birdsMissed;
        if (totalProcessed >= this.birdsPerRound && this.state === GameState.PLAYING) {
            this.setState(GameState.ROUND_END);
        }
    }

    // Move to next round
    nextRound() {
        if (this.round >= this.maxRounds) {
            this.setState(GameState.GAME_OVER);
        } else {
            this.round++;
            this.birdsHit = 0;
            this.setState(GameState.ROUND_START);
        }
    }

    // Trigger shot effect
    triggerShot(x, y) {
        this.muzzleFlashes.push({ x, y, frame: 0 });
    }

    // Update visual effects
    updateEffects() {
        // Update muzzle flashes
        this.muzzleFlashes = this.muzzleFlashes.filter(mf => {
            mf.frame++;
            return mf.frame <= 8;
        });

        // Update hit points
        this.hitPoints = this.hitPoints.filter(hp => {
            hp.frame++;
            return hp.frame < 40;
        });
    }

    // Start the game
    startGame() {
        this.score = 0;
        this.round = 1;
        this.birdsSpawned = 0;
        this.birdsHit = 0;
        this.birdsMissed = 0;
        this.totalBirdsHit = 0;
        this.muzzleFlashes = [];
        this.hitPoints = [];
        this.setState(GameState.CALIBRATING);
    }

    // Restart after game over
    restart() {
        this.startGame();
    }

    // Get current HUD data
    getHUDData() {
        return {
            score: this.score,
            round: this.round,
            maxRounds: this.maxRounds,
            birdsLeft: this.birdsPerRound - (this.birdsHit + this.birdsMissed)
        };
    }

    // Check if currently playing
    isPlaying() {
        return this.state === GameState.PLAYING;
    }

    // Check if in active game (not title or game over)
    isActive() {
        return this.state !== GameState.TITLE && this.state !== GameState.GAME_OVER;
    }

    // Toggle pause state
    togglePause() {
        if (this.state === GameState.PLAYING) {
            this.state = GameState.PAUSED;
            return true;
        } else if (this.state === GameState.PAUSED) {
            this.state = GameState.PLAYING;
            return false;
        }
        return null;
    }

    // Check if paused
    isPaused() {
        return this.state === GameState.PAUSED;
    }
}

// Bird class - Flying targets

export class Bird {
    constructor(canvasWidth, canvasHeight, speed = 3, type = 'green') {
        this.canvasWidth = canvasWidth;
        this.canvasHeight = canvasHeight;
        this.type = type;

        // Random spawn from left or right
        this.direction = Math.random() < 0.5 ? 1 : -1;

        // Position
        if (this.direction === 1) {
            this.x = -50;
        } else {
            this.x = canvasWidth + 50;
        }
        this.y = Math.random() * (canvasHeight * 0.6) + 50;

        // Velocity
        this.baseSpeed = speed;
        this.vx = this.direction * speed;
        this.vy = (Math.random() - 0.5) * 2;

        // Wobble for organic movement
        this.wobbleOffset = Math.random() * Math.PI * 2;
        this.wobbleSpeed = 0.05 + Math.random() * 0.03;
        this.wobbleAmount = 30 + Math.random() * 20;

        // Animation
        this.animationFrame = 0;
        this.animationSpeed = 0.15;
        this.frameTimer = 0;

        // State
        this.isAlive = true;
        this.isHit = false;
        this.hitTimer = 0;
        this.rotation = 0;
        this.fallSpeed = 0;

        // Hit detection (shotgun blast radius - scaled with bigger birds)
        this.hitRadius = 75;

        // Points value
        this.points = type === 'blue' ? 200 : 100;

        // Escape timer (bird flies away if not hit)
        this.escapeTimer = 0;
        this.escaped = false;
    }

    update(deltaTime) {
        if (this.isHit) {
            // Falling animation
            this.hitTimer++;
            this.fallSpeed += 0.5;
            this.y += this.fallSpeed;
            this.rotation += 0.2 * this.direction;

            // Check if fallen off screen
            if (this.y > this.canvasHeight + 100) {
                this.isAlive = false;
            }
            return;
        }

        // Normal flying movement
        this.x += this.vx;

        // Wobble up and down
        this.wobbleOffset += this.wobbleSpeed;
        this.y += Math.sin(this.wobbleOffset) * 1.5;

        // Occasionally change vertical direction
        if (Math.random() < 0.01) {
            this.vy = (Math.random() - 0.5) * 3;
        }
        this.y += this.vy;

        // Keep in bounds vertically
        if (this.y < 30) {
            this.y = 30;
            this.vy = Math.abs(this.vy);
        }
        if (this.y > this.canvasHeight * 0.7) {
            this.y = this.canvasHeight * 0.7;
            this.vy = -Math.abs(this.vy);
        }

        // Animation frame update
        this.frameTimer += this.animationSpeed;
        if (this.frameTimer >= 1) {
            this.frameTimer = 0;
            this.animationFrame = (this.animationFrame + 1) % 2;
        }

        // Check if escaped (flew off screen)
        if (this.direction === 1 && this.x > this.canvasWidth + 100) {
            this.escaped = true;
            this.isAlive = false;
        }
        if (this.direction === -1 && this.x < -100) {
            this.escaped = true;
            this.isAlive = false;
        }
    }

    // Check if a point (crosshair) hits this bird
    checkHit(x, y) {
        if (!this.isAlive || this.isHit) return false;

        const dx = this.x - x;
        const dy = this.y - y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        return distance < this.hitRadius;
    }

    // Mark bird as hit
    hit() {
        if (!this.isHit) {
            this.isHit = true;
            this.vx = 0;
            this.vy = 0;
            return this.points;
        }
        return 0;
    }

    // Get current sprite key based on state
    getSpriteKey() {
        if (this.isHit) {
            return 'birdHit';
        }

        const prefix = this.type === 'blue' ? 'blueBird' : 'bird';
        const direction = this.direction === 1 ? 'Right' : 'Left';
        const frame = this.animationFrame + 1;

        // For blue birds, we only have Right sprites, so use them
        if (this.type === 'blue') {
            return `blueBirdRight${frame}`;
        }

        return `${prefix}${direction}${frame}`;
    }

    // Get position for rendering
    getPosition() {
        return {
            x: this.x,
            y: this.y,
            rotation: this.rotation
        };
    }
}

// Bird spawner utility
export class BirdSpawner {
    constructor(canvasWidth, canvasHeight) {
        this.canvasWidth = canvasWidth;
        this.canvasHeight = canvasHeight;
        this.birds = [];
    }

    // Spawn a wave of birds
    spawnWave(count, speed, round) {
        const newBirds = [];

        for (let i = 0; i < count; i++) {
            // Increased chance of blue birds in later rounds
            const isBlue = Math.random() < (0.1 + round * 0.05);
            const type = isBlue ? 'blue' : 'green';

            // Speed increases with rounds
            const birdSpeed = speed + (round - 1) * 0.5;

            const bird = new Bird(
                this.canvasWidth,
                this.canvasHeight,
                birdSpeed,
                type
            );

            // Stagger spawn positions slightly
            bird.x += (this.direction === 1 ? -1 : 1) * i * 30;
            bird.y += (Math.random() - 0.5) * 100;

            newBirds.push(bird);
        }

        this.birds.push(...newBirds);
        return newBirds;
    }

    // Update all birds - returns count of newly escaped birds
    update(deltaTime) {
        let escapedCount = 0;

        for (const bird of this.birds) {
            const wasAlive = bird.isAlive && !bird.escaped;
            bird.update(deltaTime);

            // Count birds that just escaped this frame
            if (wasAlive && bird.escaped) {
                escapedCount++;
            }
        }

        // Remove dead birds
        this.birds = this.birds.filter(b => b.isAlive);

        return escapedCount;
    }

    // Check if shot hits any bird
    checkHit(x, y) {
        for (const bird of this.birds) {
            if (bird.checkHit(x, y)) {
                return bird;
            }
        }
        return null;
    }

    // Get all living birds
    getActiveBirds() {
        return this.birds.filter(b => b.isAlive);
    }

    // Clear all birds
    clear() {
        this.birds = [];
    }

    // Update canvas dimensions
    resize(width, height) {
        this.canvasWidth = width;
        this.canvasHeight = height;
    }
}

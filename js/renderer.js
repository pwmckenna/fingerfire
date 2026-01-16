// Renderer - Canvas drawing utilities

export class Renderer {
    constructor(canvas, videoElement) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.video = videoElement;
        this.sprites = null;

        // Resize canvas to fill window
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    setSprites(sprites) {
        this.sprites = sprites;
    }

    // Clear the canvas
    clear() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    // Draw webcam feed as background (mirrored and pixelated)
    drawWebcamBackground(alpha = 0.6) {
        if (!this.video || this.video.readyState < 2) return;

        // Create offscreen canvas for pixelation if not exists
        if (!this.pixelCanvas) {
            this.pixelCanvas = document.createElement('canvas');
            this.pixelCtx = this.pixelCanvas.getContext('2d');
        }

        // Pixelation factor (higher = more pixelated)
        const pixelSize = 16;
        const pixelWidth = Math.floor(this.canvas.width / pixelSize);
        const pixelHeight = Math.floor(this.canvas.height / pixelSize);

        this.pixelCanvas.width = pixelWidth;
        this.pixelCanvas.height = pixelHeight;

        // Draw video to small canvas (mirrored)
        this.pixelCtx.save();
        this.pixelCtx.translate(pixelWidth, 0);
        this.pixelCtx.scale(-1, 1);

        const videoAspect = this.video.videoWidth / this.video.videoHeight;
        const canvasAspect = pixelWidth / pixelHeight;

        let drawWidth, drawHeight, offsetX, offsetY;

        if (canvasAspect > videoAspect) {
            drawWidth = pixelWidth;
            drawHeight = pixelWidth / videoAspect;
            offsetX = 0;
            offsetY = (pixelHeight - drawHeight) / 2;
        } else {
            drawHeight = pixelHeight;
            drawWidth = pixelHeight * videoAspect;
            offsetX = (pixelWidth - drawWidth) / 2;
            offsetY = 0;
        }

        this.pixelCtx.drawImage(this.video, offsetX, offsetY, drawWidth, drawHeight);
        this.pixelCtx.restore();

        // Draw pixelated version to main canvas
        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        this.ctx.imageSmoothingEnabled = false;
        this.ctx.drawImage(this.pixelCanvas, 0, 0, this.canvas.width, this.canvas.height);
        this.ctx.restore();

        // Add dark overlay for better contrast
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    // Draw sky gradient background (fallback if no webcam)
    drawSkyBackground() {
        const gradient = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
        gradient.addColorStop(0, '#87CEEB');
        gradient.addColorStop(0.6, '#98D8C8');
        gradient.addColorStop(1, '#2D5016');
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    // Draw a sprite at position
    drawSprite(sprite, x, y, rotation = 0) {
        if (!sprite) return;

        this.ctx.save();
        this.ctx.translate(x, y);
        if (rotation !== 0) {
            this.ctx.rotate(rotation);
        }
        this.ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
        this.ctx.restore();
    }

    // Draw crosshair at finger position
    drawCrosshair(x, y, isActive = true, hand = null) {
        // Different colors for each hand
        let color = '#666';
        if (isActive) {
            color = hand === 'Left' ? '#e94560' : '#4ecca3'; // Red for left, Green for right
        }

        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 3;

        // Outer circle
        this.ctx.beginPath();
        this.ctx.arc(x, y, 30, 0, Math.PI * 2);
        this.ctx.stroke();

        // Cross lines
        this.ctx.beginPath();
        this.ctx.moveTo(x - 40, y);
        this.ctx.lineTo(x - 15, y);
        this.ctx.moveTo(x + 15, y);
        this.ctx.lineTo(x + 40, y);
        this.ctx.moveTo(x, y - 40);
        this.ctx.lineTo(x, y - 15);
        this.ctx.moveTo(x, y + 15);
        this.ctx.lineTo(x, y + 40);
        this.ctx.stroke();

        // Center dot
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 4, 0, Math.PI * 2);
        this.ctx.fill();

        // Hand label for dual wield
        if (isActive && hand) {
            this.ctx.font = '8px "Press Start 2P", monospace';
            this.ctx.fillStyle = color;
            this.ctx.textAlign = 'center';
            this.ctx.fillText(hand === 'Left' ? 'L' : 'R', x, y + 50);
        }
    }

    // Draw muzzle flash effect
    drawMuzzleFlash(x, y, frame) {
        const maxFrames = 8;
        const progress = frame / maxFrames;
        const size = 60 * (1 + progress);
        const alpha = 1 - progress;

        this.ctx.save();
        this.ctx.globalAlpha = alpha;

        const gradient = this.ctx.createRadialGradient(x, y, 0, x, y, size);
        gradient.addColorStop(0, '#fff');
        gradient.addColorStop(0.3, '#ffd700');
        gradient.addColorStop(0.6, '#e94560');
        gradient.addColorStop(1, 'transparent');

        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.arc(x, y, size, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.restore();

        return frame < maxFrames;
    }

    // Draw hit points floating up
    drawHitPoints(x, y, points, frame) {
        const maxFrames = 40;
        const progress = frame / maxFrames;

        this.ctx.save();
        this.ctx.globalAlpha = 1 - progress;
        this.ctx.font = '24px "Press Start 2P", monospace';
        this.ctx.fillStyle = '#ffd700';
        this.ctx.strokeStyle = '#e94560';
        this.ctx.lineWidth = 2;
        this.ctx.textAlign = 'center';

        const yOffset = -50 * progress;
        this.ctx.strokeText(`+${points}`, x, y + yOffset);
        this.ctx.fillText(`+${points}`, x, y + yOffset);

        this.ctx.restore();

        return frame < maxFrames;
    }

    // Draw round announcement
    drawRoundBanner(round, frame) {
        const maxFrames = 120;
        let alpha = 1;

        if (frame < 20) {
            alpha = frame / 20;
        } else if (frame > 80) {
            alpha = 1 - (frame - 80) / 40;
        }

        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        this.ctx.font = '48px "Press Start 2P", monospace';
        this.ctx.fillStyle = '#e94560';
        this.ctx.strokeStyle = '#0f3460';
        this.ctx.lineWidth = 4;
        this.ctx.textAlign = 'center';

        const text = `ROUND ${round}`;
        const x = this.canvas.width / 2;
        const y = this.canvas.height / 2;

        this.ctx.strokeText(text, x, y);
        this.ctx.fillText(text, x, y);

        this.ctx.restore();

        return frame < maxFrames;
    }

    // Draw "GET READY" message
    drawGetReady(frame) {
        const maxFrames = 60;
        const blink = Math.floor(frame / 10) % 2 === 0;

        if (!blink) return frame < maxFrames;

        this.ctx.save();
        this.ctx.font = '32px "Press Start 2P", monospace';
        this.ctx.fillStyle = '#4ecca3';
        this.ctx.textAlign = 'center';

        this.ctx.fillText('GET READY!', this.canvas.width / 2, this.canvas.height / 2 + 60);
        this.ctx.restore();

        return frame < maxFrames;
    }

    // Draw finger gun indicator
    drawFingerGunIndicator(detected, x, y, gunCount = 1) {
        const indicatorY = this.canvas.height - 80;
        const indicatorX = this.canvas.width - 100;

        this.ctx.save();
        this.ctx.font = '10px "Press Start 2P", monospace';
        this.ctx.textAlign = 'center';

        if (detected) {
            if (gunCount >= 2) {
                this.ctx.fillStyle = '#ffd700';
                this.ctx.fillText('DUAL WIELD!', indicatorX, indicatorY);

                // Draw two gun icons
                this.ctx.font = '18px Arial';
                this.ctx.fillText('\uD83D\uDC48 \uD83D\uDC49', indicatorX, indicatorY + 25);
            } else {
                this.ctx.fillStyle = '#4ecca3';
                this.ctx.fillText('GUN READY', indicatorX, indicatorY);

                // Draw single gun icon
                this.ctx.font = '20px Arial';
                this.ctx.fillText('\uD83D\uDC49', indicatorX, indicatorY + 25);
            }
        } else {
            this.ctx.fillStyle = '#e94560';
            this.ctx.fillText('SHOW GUN', indicatorX, indicatorY);
        }

        this.ctx.restore();
    }

    // Draw pause overlay
    drawPauseOverlay() {
        // Dim the screen
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw PAUSED text
        this.ctx.save();
        this.ctx.font = '48px "Press Start 2P", monospace';
        this.ctx.fillStyle = '#e94560';
        this.ctx.strokeStyle = '#0f3460';
        this.ctx.lineWidth = 4;
        this.ctx.textAlign = 'center';

        const x = this.canvas.width / 2;
        const y = this.canvas.height / 2;

        this.ctx.strokeText('PAUSED', x, y);
        this.ctx.fillText('PAUSED', x, y);

        // Draw instruction
        this.ctx.font = '12px "Press Start 2P", monospace';
        this.ctx.fillStyle = '#fff';
        this.ctx.fillText('Click to resume', x, y + 50);

        this.ctx.restore();
    }

    // Draw audio level meter
    drawAudioMeter(level) {
        const meterWidth = 150;
        const meterHeight = 10;
        const x = 20;
        const y = this.canvas.height - 40;

        // Background
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        this.ctx.fillRect(x, y, meterWidth, meterHeight);

        // Level bar
        const gradient = this.ctx.createLinearGradient(x, y, x + meterWidth, y);
        gradient.addColorStop(0, '#4ecca3');
        gradient.addColorStop(0.5, '#ffd700');
        gradient.addColorStop(1, '#e94560');

        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(x, y, meterWidth * Math.min(level, 1), meterHeight);

        // Border
        this.ctx.strokeStyle = '#0f3460';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(x, y, meterWidth, meterHeight);

        // Label
        this.ctx.font = '8px "Press Start 2P", monospace';
        this.ctx.fillStyle = '#fff';
        this.ctx.fillText('MIC', x, y - 5);
    }
}

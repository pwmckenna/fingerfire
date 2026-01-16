// Hand Tracker - MediaPipe Hands integration with finger gun detection

export class HandTracker {
    constructor() {
        this.hands = null;
        this.camera = null;
        this.isInitialized = false;
        this.currentResults = null;

        // Detected hands data
        this.detectedHands = [];

        // Callbacks
        this.onHandsDetected = null;
    }

    async initialize(videoElement) {
        return new Promise((resolve, reject) => {
            try {
                // Initialize MediaPipe Hands
                this.hands = new window.Hands({
                    locateFile: (file) => {
                        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
                    }
                });

                this.hands.setOptions({
                    maxNumHands: 2,
                    modelComplexity: 1,
                    minDetectionConfidence: 0.7,
                    minTrackingConfidence: 0.5
                });

                this.hands.onResults((results) => this.onResults(results));

                // Initialize camera
                this.camera = new window.Camera(videoElement, {
                    onFrame: async () => {
                        if (this.hands) {
                            await this.hands.send({ image: videoElement });
                        }
                    },
                    width: 640,
                    height: 480
                });

                this.camera.start().then(() => {
                    this.isInitialized = true;
                    resolve(true);
                }).catch(reject);

            } catch (error) {
                reject(error);
            }
        });
    }

    onResults(results) {
        this.currentResults = results;
        this.detectedHands = [];

        if (results.multiHandLandmarks) {
            for (let i = 0; i < results.multiHandLandmarks.length; i++) {
                const landmarks = results.multiHandLandmarks[i];
                const handedness = results.multiHandedness?.[i]?.label || 'Unknown';

                const handData = {
                    landmarks,
                    handedness,
                    isFingerGun: this.detectFingerGun(landmarks),
                    aimPosition: this.getAimPosition(landmarks),
                };

                this.detectedHands.push(handData);
            }
        }

        if (this.onHandsDetected) {
            this.onHandsDetected(this.detectedHands);
        }
    }

    // Detect finger gun gesture
    detectFingerGun(landmarks) {
        // Landmark indices:
        // 0: Wrist
        // 1-4: Thumb (CMC, MCP, IP, TIP)
        // 5-8: Index finger (MCP, PIP, DIP, TIP)
        // 9-12: Middle finger
        // 13-16: Ring finger
        // 17-20: Pinky

        const wrist = landmarks[0];
        const thumbTip = landmarks[4];
        const thumbIP = landmarks[3];
        const thumbMCP = landmarks[2];
        const indexTip = landmarks[8];
        const indexDIP = landmarks[7];
        const indexPIP = landmarks[6];
        const indexMCP = landmarks[5];
        const middleTip = landmarks[12];
        const middlePIP = landmarks[10];
        const ringTip = landmarks[16];
        const ringPIP = landmarks[14];
        const pinkyTip = landmarks[20];
        const pinkyPIP = landmarks[18];

        // Check if index finger is extended
        const indexExtended = this.isFingerExtended(indexMCP, indexPIP, indexDIP, indexTip);

        // Check if thumb is extended (pointing up or sideways)
        const thumbExtended = this.distance(thumbTip, thumbMCP) > this.distance(thumbIP, thumbMCP) * 1.5;

        // Check if other fingers are curled
        const middleCurled = !this.isFingerExtended(landmarks[9], middlePIP, landmarks[11], middleTip);
        const ringCurled = !this.isFingerExtended(landmarks[13], ringPIP, landmarks[15], ringTip);
        const pinkyCurled = !this.isFingerExtended(landmarks[17], pinkyPIP, landmarks[19], pinkyTip);

        // Finger gun requires: index extended, thumb somewhat extended, others curled
        return indexExtended && thumbExtended && middleCurled && ringCurled && pinkyCurled;
    }

    // Check if a finger is extended
    isFingerExtended(mcp, pip, dip, tip) {
        // A finger is extended if the tip is further from the MCP than the PIP
        const mcpToTip = this.distance(mcp, tip);
        const mcpToPip = this.distance(mcp, pip);
        const pipToDip = this.distance(pip, dip);
        const dipToTip = this.distance(dip, tip);

        // Check if finger is relatively straight
        return mcpToTip > mcpToPip * 1.5 && dipToTip > 0.02;
    }

    // Calculate distance between two landmarks
    distance(p1, p2) {
        return Math.sqrt(
            Math.pow(p1.x - p2.x, 2) +
            Math.pow(p1.y - p2.y, 2) +
            Math.pow(p1.z - p2.z, 2)
        );
    }

    // Get aim position from index finger tip
    getAimPosition(landmarks) {
        const indexTip = landmarks[8];

        // MediaPipe returns normalized coordinates (0-1)
        // We mirror the x coordinate since webcam is mirrored
        return {
            x: 1 - indexTip.x,
            y: indexTip.y
        };
    }

    // Get screen coordinates for crosshair
    getScreenPosition(canvasWidth, canvasHeight) {
        const fingerGunHands = this.detectedHands.filter(h => h.isFingerGun);

        if (fingerGunHands.length === 0) {
            return null;
        }

        // Use the first finger gun detected
        const hand = fingerGunHands[0];
        return {
            x: hand.aimPosition.x * canvasWidth,
            y: hand.aimPosition.y * canvasHeight
        };
    }

    // Check if any hand is making finger gun
    hasFingerGun() {
        return this.detectedHands.some(h => h.isFingerGun);
    }

    // Get all finger gun positions (for dual wield)
    getAllFingerGunPositions(canvasWidth, canvasHeight) {
        return this.detectedHands
            .filter(h => h.isFingerGun)
            .map(h => ({
                x: h.aimPosition.x * canvasWidth,
                y: h.aimPosition.y * canvasHeight,
                hand: h.handedness
            }));
    }

    // Check if hands are detected
    hasHands() {
        return this.detectedHands.length > 0;
    }

    destroy() {
        if (this.camera) {
            this.camera.stop();
        }
        this.isInitialized = false;
    }
}

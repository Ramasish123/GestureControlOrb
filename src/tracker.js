import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

export class HandTracker {
    constructor() {
        this.handLandmarker = null;
        this.webcamRunning = false;
        
        // Check if video element exists in DOM (for visible feed)
        const existingVideo = document.getElementById('webcam-feed');
        if (existingVideo) {
            this.video = existingVideo;
            // Ensure clear display
            this.video.style.display = 'block'; 
        } else {
            // Fallback: Create hidden element
            this.video = document.createElement('video');
            this.video.style.display = 'none'; 
            document.body.appendChild(this.video);
        }

        this.video.autoplay = true;
        this.video.playsInline = true;

        this.lastVideoTime = -1;
        this.results = undefined;
    }

    async init() {
        const vision = await FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm"
        );
        
        this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
                modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
                delegate: "GPU"
            },
            runningMode: "VIDEO",
            numHands: 2
        });
        
        await this.startWebcam();
    }

    async startWebcam() {
        const constraints = {
            video: {
                facingMode: "user",
                width: { ideal: 1280 },
                height: { ideal: 720 }
            }
        };

        try {
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.video.srcObject = stream;
            await new Promise((resolve) => {
                this.video.onloadedmetadata = () => {
                    resolve(this.video.play());
                };
            });
            this.webcamRunning = true;
            console.log("Webcam started");
        } catch (error) {
            console.error("Error accessing webcam:", error);
            throw error;
        }
    }

    detect() {
        if (!this.handLandmarker || !this.webcamRunning) return null;

        let startTimeMs = performance.now();
        if (this.video.currentTime !== this.lastVideoTime) {
            this.lastVideoTime = this.video.currentTime;
            this.results = this.handLandmarker.detectForVideo(this.video, startTimeMs);
        }
        
        return this.results;
    }
}

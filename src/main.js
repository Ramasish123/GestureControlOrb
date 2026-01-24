import { SceneManager } from './scene.js';
import { HandTracker } from './tracker.js';
import { ParticleSystem } from './particles.js';

class App {
    constructor() {
        this.sceneManager = new SceneManager();
        this.handTracker = new HandTracker();
        this.particleSystem = new ParticleSystem(this.sceneManager);
        this.loadingElement = document.getElementById('loading');
    }

    async init() {
        try {
            await this.handTracker.init();
            this.loadingElement.style.opacity = '0'; // Hide loading text
            this.animate();
        } catch (error) {
            console.error(error);
            this.loadingElement.textContent = "Error loading AI models. Check console.";
        }
    }

    animate() {
        requestAnimationFrame(this.animate.bind(this));

        const handResults = this.handTracker.detect();
        this.particleSystem.update(handResults);
        this.sceneManager.render();
    }
}

const app = new App();
app.init();

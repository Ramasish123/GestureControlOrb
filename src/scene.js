import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export class SceneManager {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.scene = new THREE.Scene();
        // Iron Man HUD often has a very dark almost blackish-blue background or transparent
        // We keep it transparent/black for the overlay feel
        
        // Setup Camera
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.z = 5;

        // Setup Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true }); // Antialias false is better for performance when using PostProcessing
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x000000, 1); // Pure Black for Iron Man feel
        this.renderer.toneMapping = THREE.ReinhardToneMapping;
        this.renderer.toneMappingExposure = 1.5;
        this.container.appendChild(this.renderer.domElement);

        // --- Post Processing ---
        this.renderScene = new RenderPass(this.scene, this.camera);
        
        // Resolution, Strength, Radius, Threshold
        this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
        this.bloomPass.threshold = 0;
        this.bloomPass.strength = 2.0; // High glow for the "Energy" look
        this.bloomPass.radius = 0.5;

        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(this.renderScene);
        this.composer.addPass(this.bloomPass);

        // --- Lights ---
        // Cool blue tech lights
        const ambientLight = new THREE.AmbientLight(0x001133, 2.0); // Blue ambient
        this.scene.add(ambientLight);

        const pointLight = new THREE.PointLight(0x00ffff, 2, 50);
        pointLight.position.set(2, 2, 5);
        this.scene.add(pointLight);

        const rimLight = new THREE.PointLight(0x0077ff, 2, 50);
        rimLight.position.set(-5, -5, 5);
        this.scene.add(rimLight);

        // Handle Resize
        window.addEventListener('resize', this.onWindowResize.bind(this));
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.composer.setSize(window.innerWidth, window.innerHeight);
    }

    render() {
        // this.renderer.render(this.scene, this.camera);
        this.composer.render();
    }
    
    add(object) {
        this.scene.add(object);
    }
}

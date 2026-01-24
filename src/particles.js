import * as THREE from 'three';

export class ParticleSystem {
    constructor(sceneManager) {
        this.sceneManager = sceneManager;
        this.particleCount = 8000;
        this.particles = new THREE.BufferGeometry();
        this.positions = new Float32Array(this.particleCount * 3);
        this.colors = new Float32Array(this.particleCount * 3);
        this.sizes = new Float32Array(this.particleCount);
        this.originalPositions = new Float32Array(this.particleCount * 3);
        
        const color = new THREE.Color();
        const blue = new THREE.Color(0x0077ff);
        const cyan = new THREE.Color(0x00ffff);
        const white = new THREE.Color(0xffffff);

        // HUD Elements
        this.hudX = document.getElementById('val-x');
        this.hudY = document.getElementById('val-y');
        this.hudZ = document.getElementById('val-z');

        for (let i = 0; i < this.particleCount; i++) {
            // Create concentric shells for "Tech" look
            // 3 Layers: Core (Dense), Inner Shell (Structured), Outer Cloud (Sparse)
            
            let r, theta, phi;
            let layerType = Math.random();

            if (layerType < 0.2) {
                // CORE: Dense, small, bright white/cyan
                r = Math.random() * 0.3;
                color.copy(white).lerp(cyan, Math.random() * 0.5);
                this.sizes[i] = 1.0;
            } else if (layerType < 0.8) {
                // INNER SHELL: The main orb structure
                r = 0.8 + (Math.random() * 0.2); 
                color.copy(cyan).lerp(blue, Math.random());
                this.sizes[i] = 0.8;
            } else {
                // OUTER FIELD: Sparse, floaty
                r = 1.2 + (Math.random() * 0.5);
                color.copy(blue);
                this.sizes[i] = 0.5;
            }

            theta = Math.random() * Math.PI * 2;
            phi = Math.acos(2 * Math.random() - 1);

            const x = r * Math.sin(phi) * Math.cos(theta);
            const y = r * Math.sin(phi) * Math.sin(theta);
            const z = r * Math.cos(phi);

            this.positions[i * 3] = x;
            this.positions[i * 3 + 1] = y;
            this.positions[i * 3 + 2] = z;

            this.originalPositions[i * 3] = x;
            this.originalPositions[i * 3 + 1] = y;
            this.originalPositions[i * 3 + 2] = z;

            this.colors[i * 3] = color.r;
            this.colors[i * 3 + 1] = color.g;
            this.colors[i * 3 + 2] = color.b;
        }

        this.particles.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.particles.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
        this.particles.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));

        const sprite = this.getSprite();

        // Custom Shader Material for better control over size and glow
        // But for simplicity and compatibility with standard PointsMaterial quirks, 
        // we'll stick to PointsMaterial but with sizeAttenuation true
        this.material = new THREE.PointsMaterial({
            size: 0.05,
            vertexColors: true,
            map: sprite,
            blending: THREE.AdditiveBlending,
            depthTest: false,
            transparent: true,
            opacity: 0.8
        });

        this.points = new THREE.Points(this.particles, this.material);
        this.sceneManager.add(this.points);

        this.currentExpansion = 1.0;
        this.targetExpansion = 1.0;
        this.rotationSpeed = 0.002;
    }

    getSprite() {
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const context = canvas.getContext('2d');
        
        // Sharper "Tech" dot
        const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
        gradient.addColorStop(0, 'rgba(255,255,255,1)');
        gradient.addColorStop(0.3, 'rgba(255,255,255,0.5)'); // Harder falloff
        gradient.addColorStop(0.4, 'rgba(0,0,0,0)'); // Sharp edge
        
        context.fillStyle = gradient;
        context.fillRect(0, 0, 32, 32);
        
        return new THREE.CanvasTexture(canvas);
    }

    update(handResults) {
        // --- Tuning Parameters ---
        const SMOOTHING = 0.08; // Lower = Smoother, Higher = More Responsive
        
        // Base Rotation (Idle animation)
        this.points.rotation.y += this.rotationSpeed;
        
        // Initialize smoothed values if not exists
        if (!this.smoothHandA) this.smoothHandA = new THREE.Vector3(0.5, 0.5, 0);
        if (!this.smoothHandB) this.smoothHandB = new THREE.Vector3(0.5, 0.5, 0);

        let activeHands = 0;

        if (handResults && handResults.landmarks && handResults.landmarks.length > 0) {
            activeHands = handResults.landmarks.length;
            
            // --- Hand 1 Processing ---
            const handA = handResults.landmarks[0];
            const rawPosA = new THREE.Vector3(handA[9].x, handA[9].y, handA[9].z); // Middle Finger MCP center
            this.smoothHandA.lerp(rawPosA, SMOOTHING);
            
            // --- Hand 2 Processing ---
            if (activeHands > 1) {
                const handB = handResults.landmarks[1];
                const rawPosB = new THREE.Vector3(handB[9].x, handB[9].y, handB[9].z);
                this.smoothHandB.lerp(rawPosB, SMOOTHING);
            }

            // HUD Updates (Primary Hand)
            if (this.hudX) this.hudX.textContent = this.smoothHandA.x.toFixed(3);
            if (this.hudY) this.hudY.textContent = this.smoothHandA.y.toFixed(3);
            if (this.hudZ) this.hudZ.textContent = this.smoothHandA.z.toFixed(3);

            // --- Interaction Logic ---
            
            // Rotation: Controlled by primary hand position relative to center
            const rotX = (this.smoothHandA.y - 0.5) * Math.PI * 2;
            const rotY = -(this.smoothHandA.x - 0.5) * Math.PI * 2;
            
            const targetQuaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, 0));
            this.points.quaternion.slerp(targetQuaternion, 0.1); // Smooth rotation

            // Expansion: 
            // 2 Hands: Distance between them defines the underlying energy field size (Iron Man Arc Beam pose)
            // 1 Hand: Pinch distance (Fine manipulation)
            
            if (activeHands > 1) {
                // Calculate distance between two smoothed hand centers
                // X/Y are 0..1, Aspect ratio matters but for rough feel simple dist is fine
                const dx = (this.smoothHandA.x - this.smoothHandB.x);
                const dy = (this.smoothHandA.y - this.smoothHandB.y);
                const dist = Math.sqrt(dx*dx + dy*dy);
                
                // Map Distance to Expansion
                // Close hands (0.1) -> Compressed (0.5)
                // Far hands (0.8) -> Supernova (4.0)
                this.targetExpansion = 0.5 + (dist * 5.0);
                
                // Add jitter/instability when high energy (hands far apart)
                if (this.targetExpansion > 3.0) {
                     this.points.position.x = (Math.random() - 0.5) * 0.02;
                     this.points.position.y = (Math.random() - 0.5) * 0.02;
                } else {
                     this.points.position.set(0,0,0);
                }

            } else {
                // Single Hand Mode - Pinch to expand
                const thumb = new THREE.Vector3(handA[4].x, handA[4].y, handA[4].z);
                const index = new THREE.Vector3(handA[8].x, handA[8].y, handA[8].z);
                const pinchDist = thumb.distanceTo(index); // Raw distance, not smoothed pinch for responsiveness
                
                // Pinch (0.02) -> Expand (High energy concentration or simple scale?)
                // Let's invert: Open Hand (Large Pinch Dist) = Large Orb.
                // Closed Pinch (Small Dist) = Small Orb.
                this.targetExpansion = 1.0 + (pinchDist * 10.0);
                if (this.targetExpansion < 0.5) this.targetExpansion = 0.5;
            }

            // Cap limits
            if (this.targetExpansion > 5.0) this.targetExpansion = 5.0;

        } else {
            // Idle State
            this.targetExpansion = 0.8;
            if (this.hudX) {
                 this.hudX.textContent = "scanning...";
                 this.hudY.textContent = "scanning...";
                 this.hudZ.textContent = "scanning...";
            }
        }

        // Smooth expansion transition
        this.currentExpansion += (this.targetExpansion - this.currentExpansion) * 0.05; // Slower damping for heavy feel
        
        // Update Geometry
        const positions = this.particles.attributes.position.array;
        
        // Optimization: Don't create new objects in loop
        for (let i = 0; i < this.particleCount; i++) {
            const ix = i * 3;
            // Original Positions
            const ox = this.originalPositions[ix];
            const oy = this.originalPositions[ix+1];
            const oz = this.originalPositions[ix+2];

            // Breathing pulse
            const pulse = 1.0 + Math.sin(Date.now() * 0.002) * 0.02;
            const scale = this.currentExpansion * pulse;

            positions[ix] = ox * scale;
            positions[ix+1] = oy * scale;
            positions[ix+2] = oz * scale;
        }

        this.particles.attributes.position.needsUpdate = true;
    }
}

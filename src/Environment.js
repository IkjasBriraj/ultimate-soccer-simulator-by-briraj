import * as THREE from 'three';

export class Environment {
    constructor(scene) {
        this.scene = scene;
        this.pitchGroup = new THREE.Group();
        this.scene.add(this.pitchGroup);
        
        this.stadiumGroup = new THREE.Group();
        this.pitchGroup.add(this.stadiumGroup);

        this.setupSky();
        this.createPitch();
        this.createStadium('classic');
        this.createGoals();
    }

    setupSky() {
        const canvas = document.createElement('canvas');
        canvas.width = 2;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0, '#0a0a2a'); // Dark night top
        grad.addColorStop(0.5, '#201030');
        grad.addColorStop(1, '#ff6a00'); // Sunset horizon
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 2, 512);
        
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        
        this.scene.background = tex;
        this.scene.fog = new THREE.FogExp2(0xff6a00, 0.0015);
    }

    createPitch() {
        const pitchWidth = 68;
        const pitchLength = 105;

        // Striped grass texture
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#2c6b22';
        ctx.fillRect(0, 0, 1024, 1024);
        ctx.fillStyle = '#225719';
        const stripes = 20;
        const stripeH = 1024 / stripes;
        for (let i = 0; i < stripes; i++) {
            if (i % 2 === 0) ctx.fillRect(0, i * stripeH, 1024, stripeH);
        }
        
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, 1);
        tex.colorSpace = THREE.SRGBColorSpace;

        const geo = new THREE.PlaneGeometry(pitchWidth + 10, pitchLength + 10);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshStandardMaterial({ 
            map: tex,
            roughness: 0.9,
            metalness: 0.05
        });
        const pitch = new THREE.Mesh(geo, mat);
        pitch.receiveShadow = true;
        this.pitchGroup.add(pitch);

        this.createLines(pitchWidth, pitchLength);
    }

    createLines(w, l) {
        const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 3 });
        const hW = w / 2;
        const hL = l / 2;
        
        const points = [
            new THREE.Vector3(-hW, 0.02, -hL),
            new THREE.Vector3(hW, 0.02, -hL),
            new THREE.Vector3(hW, 0.02, hL),
            new THREE.Vector3(-hW, 0.02, hL),
            new THREE.Vector3(-hW, 0.02, -hL)
        ];
        this.pitchGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), lineMat));

        const midPoints = [new THREE.Vector3(-hW, 0.02, 0), new THREE.Vector3(hW, 0.02, 0)];
        this.pitchGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(midPoints), lineMat));

        const circleGeo = new THREE.RingGeometry(8.9, 9.15, 64);
        circleGeo.rotateX(-Math.PI / 2);
        const centerCircle = new THREE.Mesh(circleGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 1.0 }));
        centerCircle.position.y = 0.02;
        this.pitchGroup.add(centerCircle);
    }

    createStadium(type = 'classic') {
        // Clear previous stadium
        while(this.stadiumGroup.children.length > 0) { 
            this.stadiumGroup.remove(this.stadiumGroup.children[0]); 
        }

        if (type === 'classic') {
            const seatMat = new THREE.MeshStandardMaterial({ color: 0x11111a, roughness: 0.9 });
            const hw = 45; 
            const hl = 65; 
            
            const createStand = (w, d, px, pz, ry) => {
                const stand = new THREE.Group();
                for(let i=0; i<6; i++) {
                    const tier = new THREE.Mesh(new THREE.BoxGeometry(w, 2 + i*2.5, d), seatMat);
                    tier.position.set(0, 1 + i*1.2, -(i * d * 0.5));
                    tier.receiveShadow = true;
                    stand.add(tier);
                }
                stand.position.set(px, 0, pz);
                stand.rotation.y = ry;
                return stand;
            };

            this.stadiumGroup.add(createStand(140, 12, 0, -hl - 5, 0));
            this.stadiumGroup.add(createStand(140, 12, 0, hl + 5, Math.PI));
            this.stadiumGroup.add(createStand(160, 12, hw + 5, 0, -Math.PI/2));
            this.stadiumGroup.add(createStand(160, 12, -hw - 5, 0, Math.PI/2));

            // LED Boards
            const ledMat = new THREE.MeshBasicMaterial({ color: 0x00ff88 }); 
            const ledMatBlue = new THREE.MeshBasicMaterial({ color: 0x0088ff });
            
            const createLED = (w, px, pz, ry, mat) => {
                const led = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, 0.5), mat);
                led.position.set(px, 0.6, pz);
                led.rotation.y = ry;
                return led;
            };
            const ledGrp = new THREE.Group();
            ledGrp.add(createLED(100, hw, 0, Math.PI/2, ledMat));
            ledGrp.add(createLED(100, -hw, 0, -Math.PI/2, ledMatBlue));
            this.stadiumGroup.add(ledGrp);

            // Floodlights
            const createLightTower = (px, pz) => {
                const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1, 45), new THREE.MeshStandardMaterial({color: 0x333333}));
                pole.position.set(px, 22.5, pz);
                
                const lamp = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 1), new THREE.MeshBasicMaterial({color: 0xffffff}));
                lamp.position.set(px, 45, pz);
                lamp.lookAt(0, 0, 0);

                const spotLight = new THREE.SpotLight(0xffffee, 300);
                spotLight.position.set(px, 45, pz);
                spotLight.target.position.set(0, 0, 0);
                spotLight.castShadow = true;
                spotLight.angle = Math.PI / 5;
                spotLight.penumbra = 0.5;
                spotLight.distance = 250;
                spotLight.shadow.mapSize.width = 1024;
                spotLight.shadow.mapSize.height = 1024;

                this.stadiumGroup.add(pole, lamp, spotLight, spotLight.target);
            };

            createLightTower(-55, -75);
            createLightTower(55, -75);
            createLightTower(-55, 75);
            createLightTower(55, 75);
            
            // Subdued nighttime fog
            this.scene.fog = new THREE.FogExp2(0xff6a00, 0.0015);

        } else if (type === 'park') {
            // Bright Daytime fog
            this.scene.fog = new THREE.FogExp2(0x88ccff, 0.002);
            
            // Ambient daylight addition
            const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 2.0);
            this.stadiumGroup.add(hemiLight);

            // Simple wooden/metal fences around the pitch
            const fenceMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 1.0 });
            const makeFence = (w, d, px, pz, ry) => {
                const f = new THREE.Mesh(new THREE.BoxGeometry(w, 2, d), fenceMat);
                f.position.set(px, 1, pz);
                f.rotation.y = ry;
                return f;
            };
            this.stadiumGroup.add(makeFence(120, 0.2, 0, -60, 0));
            this.stadiumGroup.add(makeFence(120, 0.2, 0, 60, 0));
            this.stadiumGroup.add(makeFence(120, 0.2, 40, 0, Math.PI/2));
            this.stadiumGroup.add(makeFence(120, 0.2, -40, 0, Math.PI/2));

            // Populate some 3D simple trees in the background
            const treeGeo = new THREE.ConeGeometry(3, 8, 5);
            const treeMat = new THREE.MeshStandardMaterial({color: 0x115511, roughness: 0.9});
            const trunkGeo = new THREE.CylinderGeometry(0.5, 0.5, 2);
            const trunkMat = new THREE.MeshStandardMaterial({color: 0x4a2e00, roughness: 1.0});
            
            for(let i=0; i<40; i++) {
                const tree = new THREE.Group();
                const leaves = new THREE.Mesh(treeGeo, treeMat);
                leaves.position.y = 5;
                const trunk = new THREE.Mesh(trunkGeo, trunkMat);
                trunk.position.y = 1;
                tree.add(leaves, trunk);
                
                // Randomly place outside fence
                let tx, tz;
                if (Math.random() > 0.5) {
                    tx = (Math.random() - 0.5) * 160;
                    tz = (Math.random() > 0.5 ? 1 : -1) * (65 + Math.random() * 20);
                } else {
                    tz = (Math.random() - 0.5) * 120;
                    tx = (Math.random() > 0.5 ? 1 : -1) * (50 + Math.random() * 20);
                }
                tree.position.set(tx, 0, tz);
                this.stadiumGroup.add(tree);
            }
        }
    }

    createGoals() {
        const goalGroup = new THREE.Group();
        const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
        const netMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, transparent: true, opacity: 0.4, side: THREE.DoubleSide });
        
        const hw = 5.0; // Half-width (10m total)
        const gh = 3.5; // Goal height
        const netDepth = 2.5;

        const createGoal = (zPos, isHome) => {
            const goal = new THREE.Group();
            
            const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, gh), postMat);
            lp.position.set(-hw, gh/2, 0);
            const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, gh), postMat);
            rp.position.set(hw, gh/2, 0);
            const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, hw*2 + 0.2), postMat);
            cb.rotation.z = Math.PI / 2;
            cb.position.set(0, gh, 0);
            
            const netBack = new THREE.Mesh(new THREE.PlaneGeometry(hw*2, gh), netMat);
            netBack.position.set(0, gh/2, isHome ? netDepth : -netDepth);
            
            const netTop = new THREE.Mesh(new THREE.PlaneGeometry(hw*2, netDepth), netMat);
            netTop.rotation.x = Math.PI/2;
            netTop.position.set(0, gh, isHome ? netDepth/2 : -netDepth/2);

            const netLeft = new THREE.Mesh(new THREE.PlaneGeometry(netDepth, gh), netMat);
            netLeft.rotation.y = Math.PI/2;
            netLeft.position.set(-hw, gh/2, isHome ? netDepth/2 : -netDepth/2);

            const netRight = new THREE.Mesh(new THREE.PlaneGeometry(netDepth, gh), netMat);
            netRight.rotation.y = Math.PI/2;
            netRight.position.set(hw, gh/2, isHome ? netDepth/2 : -netDepth/2);

            goal.add(lp, rp, cb, netBack, netTop, netLeft, netRight);
            goal.position.z = zPos;
            return goal;
        };

        goalGroup.add(createGoal(52.5, true)); 
        goalGroup.add(createGoal(-52.5, false));
        this.pitchGroup.add(goalGroup);
    }
    
    updateWeather() {
        // Obsolete but kept for main.js compatibility
    }
}

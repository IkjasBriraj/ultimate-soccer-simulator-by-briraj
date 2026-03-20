import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export class Ball {
    constructor(physics, scene) {
        this.radius = 0.22;
        
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0,0,512,512);
        ctx.fillStyle = '#1a1a1a';
        for(let i=0; i<8; i++){
            for(let j=0; j<8; j++){
                if((i+j)%2 === 0) ctx.fillRect(i*64, j*64, 64, 64);
            }
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        
        const geo = new THREE.SphereGeometry(this.radius, 32, 32);
        const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.1 });
        
        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        scene.add(this.mesh);
        
        const shape = new CANNON.Sphere(this.radius);
        this.body = new CANNON.Body({
            mass: 0.45,
            material: physics.ballMaterial,
            shape: shape,
            linearDamping: 0.35,
            angularDamping: 0.35
        });
        this.body.position.set(0, 5, 0); 
        
        physics.addEntity(this.mesh, this.body);
        this.lastTouchedBy = null;
    }
    
    reset() {
        this.body.position.set(0, 5, 0);
        this.body.velocity.set(0, 0, 0);
        this.body.angularVelocity.set(0, 0, 0);
        this.lastTouchedBy = null;
    }
}

export class Player {
    constructor(id, team, x, z, physics, scene, teamColor, role = 'outfield') {
        this.id = id;
        this.team = team;
        this.role = role;
        this.startX = x;
        this.startZ = z;
        this.lastKickPower = 0; 
        
        this.mesh = new THREE.Group();
        this.visuals = new THREE.Group();
        this.visuals.position.y = -0.9; 
        this.mesh.add(this.visuals);
        
        // If teamColor is not provided, fallback to old logic
        let hexColor = teamColor ? teamColor : (team === 'home' ? 0x0088ff : 0xe6194B);
        if (role === 'goalkeeper') hexColor = 0x22ff00; // Bright green for GK
        
        const matBody = new THREE.MeshStandardMaterial({ color: hexColor, roughness: 0.8 });
        const matSkin = new THREE.MeshStandardMaterial({ color: 0xffccaa, roughness: 0.6 });
        
        this.torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.5, 4, 8), matBody);
        this.torso.position.y = 0.9;
        this.torso.castShadow = true;
        
        this.head = new THREE.Mesh(new THREE.SphereGeometry(0.18), matSkin);
        this.head.position.y = 1.55;
        this.head.castShadow = true;
        
        const armGeo = new THREE.CapsuleGeometry(0.08, 0.4);
        armGeo.translate(0, -0.28, 0); 
        this.leftArm = new THREE.Mesh(armGeo, matSkin);
        this.leftArm.position.set(-0.35, 1.3, 0);
        this.leftArm.castShadow = true;
        this.rightArm = new THREE.Mesh(armGeo, matSkin);
        this.rightArm.position.set(0.35, 1.3, 0);
        this.rightArm.castShadow = true;
        
        const legGeo = new THREE.CapsuleGeometry(0.1, 0.45);
        legGeo.translate(0, -0.325, 0); 
        this.leftLeg = new THREE.Mesh(legGeo, matSkin);
        this.leftLeg.position.set(-0.15, 0.6, 0);
        this.leftLeg.castShadow = true;
        this.rightLeg = new THREE.Mesh(legGeo, matSkin);
        this.rightLeg.position.set(0.15, 0.6, 0);
        this.rightLeg.castShadow = true;
        
        this.indicator = new THREE.Mesh(
            new THREE.ConeGeometry(0.15, 0.3, 4),
            new THREE.MeshBasicMaterial({ color: 0xffff00 })
        );
        this.indicator.rotation.x = Math.PI;
        this.indicator.position.y = 1.6; 
        this.indicator.visible = false;
        
        this.passArrow = new THREE.Mesh(
            new THREE.PlaneGeometry(0.5, 1),
            new THREE.MeshBasicMaterial({ color: 0x00ff88, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
        );
        this.passArrow.rotation.x = -Math.PI / 2;
        this.passArrow.geometry.translate(0, 0.5, 0); 
        this.passArrow.position.y = 0.05; 
        this.passArrow.visible = false;

        const ringGeo = new THREE.RingGeometry(0.8, 1.0, 32);
        ringGeo.rotateX(-Math.PI / 2);
        this.passRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
        this.passRing.position.y = 0.05;
        this.passRing.visible = false;

        this.visuals.add(this.torso, this.head, this.leftArm, this.rightArm, this.leftLeg, this.rightLeg);
        this.mesh.add(this.indicator);
        this.mesh.add(this.passArrow);
        this.mesh.add(this.passRing);
        scene.add(this.mesh);
        
        const shape = new CANNON.Box(new CANNON.Vec3(0.4, 0.9, 0.4));
        this.body = new CANNON.Body({
            mass: 75, 
            type: CANNON.Body.DYNAMIC,
            material: physics.pitchMaterial,
            shape: shape,
            fixedRotation: true 
        });
        this.body.position.set(x, 1.5, z); 
        physics.addEntity(this.mesh, this.body);

        this.maxStamina = 1000;
        this.stamina = 1000;
        this.speed = 22.0;    
        this.sprintSpeed = 35.0; 
        
        // Aiming mechanics
        this.kickPower = 0;
        this.maxKickPower = 150; // Massively increased max power
        this.isAiming = false;
        this.shotPowerCharge = 0; // 0 to 1
        this.chargeDir = 1;
        
        this.dribbleCooldown = 0;
        this.forceSwitchTarget = null;
        this.lastInputWasShoot = false;
        this.playerIndex = -1; // -1 means AI or unassigned
        this.side = 1; // 1 for home (Z-), -1 for away (Z+)
    }

    update(dt, input, ball, isControlled, playersList) {
        this.indicator.visible = isControlled;
        if (isControlled) this.indicator.rotation.y += dt * 3;

        this.dribbleCooldown = Math.max(0, this.dribbleCooldown - dt);

        let vx = 0, vz = 0;

        if (isControlled) {
            const pIdx = this.playerIndex >= 0 ? this.playerIndex : 0; // Default to P1 if controlled but index unknown
            
            let isSprint = input.isPlayerPressed(pIdx, 'sprint') && this.stamina > 0;
            const currentSpeed = isSprint ? this.sprintSpeed : this.speed;

            let moveX = 0, moveZ = 0;
            // Camera looks from +Z toward -Z, so forward on screen = -Z, right on screen = +X
            if (input.isPlayerPressed(pIdx, 'up')) moveZ = -1;    // Forward (toward opponent goal)
            if (input.isPlayerPressed(pIdx, 'down')) moveZ = 1;   // Backward
            if (input.isPlayerPressed(pIdx, 'left')) moveX = -1;   // Left
            if (input.isPlayerPressed(pIdx, 'right')) moveX = 1;   // Right

            if (moveX !== 0 || moveZ !== 0) {
                const mag = Math.sqrt(moveX*moveX + moveZ*moveZ);
                const speedMult = this.isAiming ? 0.25 : 1.0; 
                
                vx = (moveX / mag) * currentSpeed * speedMult * this.side;
                vz = (moveZ / mag) * currentSpeed * speedMult * this.side;
                
                this.body.velocity.set(vx, this.body.velocity.y, vz);
                if (isSprint && !this.isAiming) this.stamina = Math.max(0, this.stamina - dt * 25); 
            } else {
                this.body.velocity.set(0, this.body.velocity.y, 0);
                this.stamina = Math.min(this.maxStamina, this.stamina + dt * 80); 
            }

            // Input handling for user kicks and passing
            const isCharging = (input.isPlayerPressed(pIdx, 'shoot') || input.isPlayerPressed(pIdx, 'pass')) && !input.isPlayerPressed(pIdx, 'aimPass');
            const hasPossession = ball.lastTouchedBy === this;
            const nearBall = this.body.position.distanceTo(ball.body.position) < 2.8;

            // 1. Process Charging
            if (isCharging && (hasPossession || nearBall)) {
                if (input.isPlayerPressed(pIdx, 'shoot')) this.lastInputWasShoot = true;
                if (input.isPlayerPressed(pIdx, 'pass')) this.lastInputWasShoot = false;
                this.isAiming = true;
                this.passArrow.visible = true; // Show aim arrow during charging
                
                // Charge shot power (reaches max in 1 second)
                this.shotPowerCharge += this.chargeDir * dt * 1.5;
                if (this.shotPowerCharge > 1) {
                    this.shotPowerCharge = 1;
                    this.chargeDir = -1; 
                } else if (this.shotPowerCharge < 0) {
                    this.shotPowerCharge = 0;
                    this.chargeDir = 1;
                }
            }
            
            if (this.passTarget && !input.isPressed('KeyG')) {
                this.passTarget.passRing.visible = false; 
                this.passTarget = null;
            }

            // ALWAYS find best pass target based on movement
            if (playersList && !this.isAiming) {
                let bestScore = -Infinity;
                
                let dirX = 0, dirZ = 0;
                if (input.isPlayerPressed(pIdx, 'up')) dirX = -1;
                if (input.isPlayerPressed(pIdx, 'down')) dirX = 1;
                if (input.isPlayerPressed(pIdx, 'left')) dirZ = -1;
                if (input.isPlayerPressed(pIdx, 'right')) dirZ = 1;

                let aimDir;
                if (dirX !== 0 || dirZ !== 0) {
                    aimDir = new THREE.Vector3(dirX, 0, dirZ).normalize();
                } else {
                    aimDir = new THREE.Vector3(Math.sin(this.visuals.rotation.y), 0, Math.cos(this.visuals.rotation.y));
                }
                
                playersList.forEach(mate => {
                    if (mate.team === this.team && mate !== this) {
                        const mdx = mate.body.position.x - this.body.position.x;
                        const mdz = mate.body.position.z - this.body.position.z;
                        let dist = Math.sqrt(mdx*mdx + mdz*mdz);
                        if (dist > 0.5) {
                            const toMate = new THREE.Vector3(mdx/dist, 0, mdz/dist);
                            const dot = aimDir.dot(toMate);
                            // Score includes strong alignment preference
                            const score = (dot * 10) - (dist * 0.05);
                            if (score > bestScore) {
                                bestScore = score;
                                this.passTarget = mate;
                            }
                        }
                    }
                });

                if (this.passTarget) {
                    this.passTarget.passRing.visible = true;
                    this.passTarget.passRing.rotation.z -= dt * 2.0; // Slow pulse spin
                }
            }

            if (input.isPlayerPressed(pIdx, 'aimPass')) {
                // Smart Pass targeting UI enhancement
                if (this.passTarget) {
                    this.passArrow.visible = true;
                    const pdx = this.passTarget.body.position.x - this.body.position.x;
                    const pdz = this.passTarget.body.position.z - this.body.position.z;
                    this.passArrow.rotation.z = 0;
                    this.passArrow.rotation.y = Math.atan2(pdx, pdz);
                    const dist = Math.sqrt(pdx*pdx + pdz*pdz);
                    this.passArrow.scale.set(1, dist, 1);
                } else {
                    this.passArrow.visible = false;
                }
            } else if (this.kickPower > 0 || this.isAiming || this.passArrow.visible) {
                // 3. Process Release or Kick Trigger
                const wasPassing = this.passArrow.visible;
                
                // Check if we should actually kick (button release)
                if (!input.isPlayerPressed(pIdx, 'aimPass') && !input.isPlayerPressed(pIdx, 'shoot') && !input.isPlayerPressed(pIdx, 'pass')) {
                    this.passArrow.visible = false;
                    
                    if (wasPassing && this.passTarget) {
                        const kdx = this.passTarget.body.position.x - this.body.position.x;
                        const kdz = this.passTarget.body.position.z - this.body.position.z;
                        const dist = Math.sqrt(kdx*kdx + kdz*kdz);
                        const force = Math.min(35, Math.max(15, dist * 1.5 + 5));
                        
                        ball.body.velocity.set((kdx/dist)*force, force*0.05, (kdz/dist)*force);
                        this.lastKickPower = force;
                        this.dribbleCooldown = 0.5;
                        this.forceSwitchTarget = this.passTarget; 
                        this.passTarget = null;
                        this.isAiming = false;
                        this.shotPowerCharge = 0;
                    } else if (this.isAiming) {
                        // Regular Shoot or Pass based on E/Space release
                        const minPower = this.maxKickPower * 0.15;
                        const chargePower = this.maxKickPower * this.shotPowerCharge;
                        const finalPower = Math.max(minPower, chargePower);
                        
                        this.kickPower = finalPower; 
                        // REMOVED manual goal-targeting override to respect player's facing direction
                        this.kick(ball, this.kickPower, this.lastInputWasShoot ? 'shoot' : 'pass');
                        this.kickPower = 0;
                        this.isAiming = false;
                        this.shotPowerCharge = 0;
                    } else {
                        // Cleanup
                        this.isAiming = false;
                        this.shotPowerCharge = 0;
                    }
                } else if (this.isAiming && !hasPossession && !nearBall) {
                    // 4. Process Cancellation (Lost the ball while charging)
                    this.isAiming = false;
                    this.shotPowerCharge = 0;
                }
            } else {
                this.passArrow.visible = false;
            }
        } else {
            // Uncontrolled AI (Velocity managed by AIControllers)
            vx = this.body.velocity.x;
            vz = this.body.velocity.z;
            this.stamina = Math.min(this.maxStamina, this.stamina + dt * 10);
            this.passArrow.visible = false;
        }

        // True "Glue-to-Feet" Magnetism runs for ALL players (Controlled and AI)
        if (this.dribbleCooldown === 0) {
            const bPos = ball.body.position;
            const distToBall = this.body.position.distanceTo(bPos);
            
            // Determine if an opponent is actively controlling the ball
            const hasOpponent = ball.lastTouchedBy && ball.lastTouchedBy !== this && ball.lastTouchedBy.team !== this.team && ball.lastTouchedBy.dribbleCooldown === 0;
            const effectiveRadius = hasOpponent ? 1.5 : 2.5; // Must be tighter (1.5) to successfully tackle

            if (distToBall < effectiveRadius && bPos.y < 1.2) {
                 // Steal successful!
                 if (hasOpponent) {
                     ball.lastTouchedBy.dribbleCooldown = 1.2; // Stun the opponent from grabbing it back instantly
                 }
                 ball.lastTouchedBy = this;

                 // AI teammates with a passToPlayer target: immediately pass to them!
                 if (!isControlled && this.passToPlayer) {
                     const target = this.passToPlayer;
                     const pdx = target.body.position.x - this.body.position.x;
                     const pdz = target.body.position.z - this.body.position.z;
                     const pDist = Math.sqrt(pdx*pdx + pdz*pdz);
                     
                     if (pDist > 2) {
                         // Kick directly to the user — force scaled by distance
                         const force = Math.min(40, Math.max(15, pDist * 1.0));
                         ball.body.velocity.set(
                             (pdx / pDist) * force,
                             force * 0.03,
                             (pdz / pDist) * force
                         );
                         this.dribbleCooldown = 0.8;
                         // Don't keep dribbling — the pass is now in flight
                         return;
                     }
                 }
                 
                 const pushDir = new CANNON.Vec3(Math.sin(this.visuals.rotation.y), 0, Math.cos(this.visuals.rotation.y));
                 bPos.x = this.body.position.x + pushDir.x * 0.8;
                 bPos.z = this.body.position.z + pushDir.z * 0.8;
                 ball.body.velocity.set(vx * 1.01, ball.body.velocity.y, vz * 1.01);
                 
                 if (vx !== 0 || vz !== 0) {
                     ball.body.angularVelocity.set(vz * 3, 0, -vx * 3);
                 } else {
                     ball.body.angularVelocity.set(0, 0, 0);
                 }
            }
        }

        this.animateMesh(vx, vz, ball.body.position);
    }

    animateMesh(vx, vz, ballPos) {
        const speedMag = Math.sqrt(vx*vx + vz*vz);
        // While aiming, we want rotation to be very fast and based on current velocity (input) even if speed is low
        if (speedMag > 0.05 || (this.isAiming && speedMag > 0)) {
            const targetRot = Math.atan2(vx, vz);
            
            let diff = targetRot - this.visuals.rotation.y;
            while (diff > Math.PI) diff -= Math.PI*2;
            while (diff < -Math.PI) diff += Math.PI*2;
            
            const lerpFactor = this.isAiming ? 0.6 : 0.2; // Much faster rotation while aiming
            this.visuals.rotation.y += diff * lerpFactor;
            this.visuals.rotation.z = -diff * 0.3; 
            
            this.torso.rotation.x = Math.min(0.3, speedMag * 0.05); 
            this.head.position.z = Math.min(0.2, speedMag * 0.03); 
            
            const time = performance.now() * 0.015 * speedMag;
            this.leftLeg.rotation.x = Math.sin(time) * 0.8;
            this.rightLeg.rotation.x = Math.sin(time + Math.PI) * 0.8;
            this.leftArm.rotation.x = Math.sin(time + Math.PI) * 0.5;
            this.rightArm.rotation.x = Math.sin(time) * 0.5;
        } else if (!this.isAiming) {
            // Only auto-face the ball if NOT aiming
            this.visuals.rotation.z = 0;
            this.torso.rotation.x = 0;
            this.head.position.z = 0;
            this.leftLeg.rotation.x = 0;
            this.rightLeg.rotation.x = 0;
            this.leftArm.rotation.x = 0;
            this.rightArm.rotation.x = 0;
            
            const bx = ballPos.x - this.body.position.x;
            const bz = ballPos.z - this.body.position.z;
            const lookRot = Math.atan2(bx, bz);
            let diff = lookRot - this.visuals.rotation.y;
            while (diff > Math.PI) diff -= Math.PI*2;
            while (diff < -Math.PI) diff += Math.PI*2;
            this.visuals.rotation.y += diff * 0.1;
        }
    }

    kick(ball, power, type) {
        this.lastKickPower = 0;
        const dist = this.body.position.distanceTo(ball.body.position);
        if (dist < 2.8) { 
            this.dribbleCooldown = 0.5; 
            
            // Use AI aim direction if available (exact targeting), otherwise use visual rotation
            let dir;
            if (this.aiAimDirection) {
                dir = new CANNON.Vec3(this.aiAimDirection.x, 0, this.aiAimDirection.z);
                this.aiAimDirection = null; // Consume after use
            } else {
                dir = new CANNON.Vec3(Math.sin(this.visuals.rotation.y), 0, Math.cos(this.visuals.rotation.y));
            }
            dir.normalize();
            
            // Smooth, linear baseline speed multiplier. 60 power * 1.2 = 72 m/s hard strike.
            const force = (type === 'shoot') ? power * 1.2 : power * 0.5;
            
            // Low height force keeps the ball inside the physical crossbar!
            const heightForce = (type === 'shoot') ? force * 0.1 : force * 0.02;

            ball.body.velocity.set(dir.x * force, heightForce, dir.z * force);
            
            if (type === 'shoot') {
                 ball.body.angularVelocity.set((Math.random()-0.5)*20, (Math.random()-0.5)*20, (Math.random()-0.5)*20);
                 this.lastKickPower = force; 
            }
        }
    }
}

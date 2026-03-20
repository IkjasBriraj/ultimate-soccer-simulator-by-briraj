import * as THREE from 'three';

export class CameraManager {
    constructor(camera) {
        this.camera = camera;
        this.mode = 'broadcast'; 
        
        // Settings
        this.broadcastOffset = new THREE.Vector3(0, 30, 45);
        this.fpvOffset = new THREE.Vector3(0, 0.8, 0.2); 
        
        // Replay/Shake specifics
        this.replayTimer = 0;
        this.replayDuration = 3.0; 
        this.shakeTime = 0;
        this.side = 1; // 1 for home, -1 for away
    }

    setMode(mode) {
        if (this.mode === mode) return;
        this.mode = mode;
        if (mode === 'replay') {
            this.replayTimer = 0;
        }
    }

    triggerShake(duration = 0.5) {
        this.shakeTime = duration;
    }

    update(dt, ball, activePlayer, isGoalScored) {
        if (isGoalScored && this.mode !== 'replay') {
            this.setMode('replay');
            this.triggerShake(1.5); // Intense shake on goal
        }

        switch(this.mode) {
            case 'broadcast':
                this.updateBroadcast(ball, activePlayer);
                break;
            case 'thirdPerson':
                this.updateThirdPerson(activePlayer);
                break;
            case 'firstPerson':
                this.updateFirstPerson(activePlayer);
                break;
            case 'replay':
                this.updateReplay(dt, ball);
                break;
        }

        // Apply shake
        if (this.shakeTime > 0) {
            this.shakeTime -= dt;
            const intensity = this.shakeTime * 1.0;
            this.camera.position.x += (Math.random() - 0.5) * intensity;
            this.camera.position.y += (Math.random() - 0.5) * intensity;
            this.camera.position.z += (Math.random() - 0.5) * intensity;
        }
    }

    updateBroadcast(ball, activePlayer) {
        const bp = ball.body.position;
        
        // Blend camera focus between active player (70%) and ball (30%)
        let focusX, focusZ;
        if (activePlayer) {
            const pp = activePlayer.body.position;
            focusX = pp.x * 0.7 + bp.x * 0.3;
            focusZ = pp.z * 0.7 + bp.z * 0.3;
        } else {
            focusX = bp.x;
            focusZ = bp.z;
        }
        
        const targetX = focusX * 0.5;
        const targetZ = focusZ * 0.5 + this.broadcastOffset.z * this.side;
        
        this.camera.position.x += (targetX - this.camera.position.x) * 0.05;
        this.camera.position.y += (this.broadcastOffset.y - this.camera.position.y) * 0.05;
        this.camera.position.z += (targetZ - this.camera.position.z) * 0.05;
        
        // Look at a point between player and ball
        this.camera.lookAt(focusX, bp.y, focusZ);
    }

    updateThirdPerson(player) {
        if (!player) return;
        const pp = player.mesh.position;
        
        // Position behind and above
        const offset = new THREE.Vector3(0, 5, -10);
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.visuals.rotation.y);
        
        const targetPos = pp.clone().add(offset);
        this.camera.position.lerp(targetPos, 0.1); // Smooth follow
        
        // Look slightly ahead of the player
        const lookTarget = pp.clone().add(new THREE.Vector3(
            Math.sin(player.visuals.rotation.y) * 5,
            0,
            Math.cos(player.visuals.rotation.y) * 5
        ));
        this.camera.lookAt(lookTarget);
    }

    updateFirstPerson(player) {
        if (!player) return;
        
        const pp = player.mesh.position.clone();
        pp.y += 1.6; // head height
        
        const offset = new THREE.Vector3(0, 0, 0.2); 
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.visuals.rotation.y);
        
        this.camera.position.copy(pp).add(offset);
        
        const lookDir = new THREE.Vector3(
            Math.sin(player.visuals.rotation.y),
            -0.05, 
            Math.cos(player.visuals.rotation.y)
        );
        this.camera.lookAt(this.camera.position.clone().add(lookDir));
    }

    updateReplay(dt, ball) {
        this.replayTimer += dt;
        if (this.replayTimer > this.replayDuration) {
            this.setMode('broadcast');
            return;
        }

        const bp = ball.body.position;
        // Cinematic orbit around the ball
        const angle = this.replayTimer * Math.PI; // Half circle rotation over 3s
        const radius = 10;
        
        const cx = bp.x + Math.sin(angle) * radius;
        const cz = bp.z + Math.cos(angle) * radius;
        
        this.camera.position.set(cx, bp.y + 5, cz);
        this.camera.lookAt(bp.x, bp.y, bp.z);
    }
}

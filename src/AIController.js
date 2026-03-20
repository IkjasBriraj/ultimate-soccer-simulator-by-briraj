export class AIController {
    constructor(teamPlayers, ball, opponentGoalZ) {
        this.players = teamPlayers;
        this.ball = ball;
        this.opponentGoalZ = opponentGoalZ; 
        this.userPlayer = null; // Reference to user-controlled player (for teammate AI passing)
        
        // Field dimensions for boundary clamping
        this.fieldHalfWidth = 30;   // Stay within ±30 (pitch is ±34)
        this.fieldHalfLength = 50;  // Stay within ±50 (pitch is ±52.5)

        this.basePositions = new Map();
        for (let player of teamPlayers) {
            this.basePositions.set(player, { x: player.startX || player.body.position.x, z: player.startZ || player.body.position.z });
            player.aiState = 'idle'; // 'idle', 'chase', 'shooting', 'passing'
            player.aiTimer = 0;
            player.aiAimDirection = null;
        }
    }

    // Clamp a position to stay within pitch boundaries
    clampToField(x, z) {
        return {
            x: Math.max(-this.fieldHalfWidth, Math.min(this.fieldHalfWidth, x)),
            z: Math.max(-this.fieldHalfLength, Math.min(this.fieldHalfLength, z))
        };
    }

    update(dt) {
        if (!this.players || this.players.length === 0) return;

        let closestPlayer = null;
        let minDist = Infinity;
        const bPos = this.ball.body.position;
        
        // Anticipate ball movement
        const futureBx = bPos.x + this.ball.body.velocity.x * 0.4;
        const futureBz = bPos.z + this.ball.body.velocity.z * 0.4;

        for (let player of this.players) {
            if (player.role === 'goalkeeper') {
                const ownGoalZ = -this.opponentGoalZ;
                const distToGoalZ = Math.abs(ownGoalZ - futureBz);
                // Only allow GK to chase ball if it is within 15 meters of goal line and inside the penalty box width
                if (distToGoalZ > 15 || Math.abs(futureBx) > 15) {
                    continue; 
                }
            }

            const pPos = player.body.position;
            const dx = futureBx - pPos.x;
            const dz = futureBz - pPos.z;
            const dist = Math.sqrt(dx*dx + dz*dz);
            if (dist < minDist) {
                minDist = dist;
                closestPlayer = player;
            }
        }

        for (let player of this.players) {
            // ANY player close to the ball should try to pass to user first
            const ballDist = player.body.position.distanceTo(bPos);
            if (ballDist < 2.5 && this.userPlayer && player.aiState !== 'passing' && player.aiState !== 'shooting' && player.dribbleCooldown === 0) {
                if (this.tryPassToUser(player)) {
                    continue; // This player is now passing to user, skip normal AI
                }
            }

            if (player === closestPlayer) {
                this.updateActivePlayer(player, dt, futureBx, futureBz);
            } else {
                this.updateIdlePlayer(player, dt);
            }
        }
    }

    // Attempt to pass to the user player — returns true if pass initiated
    tryPassToUser(player) {
        if (!this.userPlayer || this.userPlayer.team !== player.team) return false;
        
        const pPos = player.body.position;
        const udx = this.userPlayer.body.position.x - pPos.x;
        const udz = this.userPlayer.body.position.z - pPos.z;
        const uDist = Math.sqrt(udx*udx + udz*udz);
        
        // Don't pass if user is too close or too far
        if (uDist < 3 || uDist > 60) return false;
        
        // Always pass to the user immediately on ball contact!
        player.aiAimDirection = { x: udx / uDist, z: udz / uDist };
        player.visuals.rotation.y = Math.atan2(udx, udz);
        
        // Kick directly — don't wait for a timer, just pass now
        const force = Math.min(35, Math.max(12, uDist * 0.8));
        const heightForce = force * 0.02;
        this.ball.body.velocity.set(
            (udx / uDist) * force,
            heightForce,
            (udz / uDist) * force
        );
        player.dribbleCooldown = 0.5;
        player.aiTimer = 0.5;
        player.aiState = 'chase';
        player.lastKickPower = 0;
        return true;
    }

    updateActivePlayer(player, dt, bx, bz) {
        const pPos = player.body.position;
        const dist = Math.sqrt((bx - pPos.x)**2 + (bz - pPos.z)**2);
        
        if (player.aiTimer > 0 && player.aiState !== 'chase') {
            player.aiTimer -= dt;
            if (player.aiTimer <= 0) {
                if (player.aiState === 'shooting') {
                    player.kick(this.ball, player.maxKickPower * 0.9, 'shoot');
                } else if (player.aiState === 'passing') {
                    player.kick(this.ball, player.maxKickPower * 0.6, 'pass');
                }
                player.aiState = 'chase';
                player.aiTimer = 0.5;
            }
            return;
        }

        player.aiTimer = Math.max(0, player.aiTimer - dt);

        if (dist > 2.0) {
            // Chase ball
            const clamped = this.clampToField(bx, bz);
            const cdx = clamped.x - pPos.x;
            const cdz = clamped.z - pPos.z;
            const cdist = Math.sqrt(cdx*cdx + cdz*cdz);
            if (cdist > 0.1) {
                const speed = player.sprintSpeed;
                player.body.velocity.set((cdx/cdist)*speed, player.body.velocity.y, (cdz/cdist)*speed);
            }
        } else if (player.aiTimer <= 0) {
            // ======= Ball Control Phase =======
            const goalX = 0;
            const goalZ = this.opponentGoalZ;
            const distToGoalLine = Math.abs(goalZ - pPos.z);

            // --- PASS TO USER (also checked here for active player) ---
            if (this.userPlayer && this.userPlayer.team === player.team) {
                const udx = this.userPlayer.body.position.x - pPos.x;
                const udz = this.userPlayer.body.position.z - pPos.z;
                const uDist = Math.sqrt(udx*udx + udz*udz);
                
                if (uDist > 3 && uDist < 60 && Math.random() < 0.50) {
                    player.aiAimDirection = { x: udx / uDist, z: udz / uDist };
                    player.body.velocity.set((udx/uDist)*player.speed, player.body.velocity.y, (udz/uDist)*player.speed);
                    player.visuals.rotation.y = Math.atan2(udx, udz);
                    player.aiTimer = 0.1;
                    player.aiState = 'passing';
                    return;
                }
            }

            // --- SHOOTING ---
            if (distToGoalLine < 40 && Math.abs(pPos.x) < 20) {
                // Shoot towards the corners of the net more often instead of straight down the middle
                const side = Math.random() > 0.5 ? 1 : -1;
                const aimX = side * (Math.random() * 3.5 + 1.0); // e.g., 1.0 to 4.5
                const aimDx = aimX - pPos.x;
                const aimDz = goalZ - pPos.z;
                const aimDist = Math.sqrt(aimDx*aimDx + aimDz*aimDz);

                player.aiAimDirection = { x: aimDx / aimDist, z: aimDz / aimDist };
                player.body.velocity.set((aimDx/aimDist)*player.speed, player.body.velocity.y, (aimDz/aimDist)*player.speed);
                player.visuals.rotation.y = Math.atan2(aimDx, aimDz);
                player.aiTimer = 0.15; 
                player.aiState = 'shooting';
                return;
            } 

            // --- PASS TO OTHER TEAMMATES ---
            let openTeammate = null;
            let bestScore = -Infinity;
            for (let mate of this.players) {
                if (mate === player) continue;
                const mateDistToGoal = Math.abs(this.opponentGoalZ - mate.body.position.z);
                const playerDistToGoal = Math.abs(this.opponentGoalZ - pPos.z);
                let score = playerDistToGoal - mateDistToGoal;
                if (score > bestScore) {
                    bestScore = score;
                    openTeammate = mate;
                }
            }
            
            const nearSideline = Math.abs(pPos.x) > 22;
            const passChance = nearSideline ? 0.15 : 0.10;

            if (openTeammate && Math.random() < passChance) { 
                const tdx = openTeammate.body.position.x - pPos.x;
                const tdz = openTeammate.body.position.z - pPos.z;
                const tDist = Math.sqrt(tdx*tdx + tdz*tdz);
                
                player.aiAimDirection = { x: tdx / tDist, z: tdz / tDist };
                player.body.velocity.set((tdx/tDist)*player.speed, player.body.velocity.y, (tdz/tDist)*player.speed);
                player.visuals.rotation.y = Math.atan2(tdx, tdz);
                player.aiTimer = 0.1;
                player.aiState = 'passing';
                return;
            }
            
            // --- DRIBBLE TOWARD GOAL ---
            // More natural dribbling path that aims direct for goal dynamically
            let targetX = pPos.x * 0.6; // Slowly drift toward center, but maintain some width
            let targetZ = goalZ;
            
            const clamped = this.clampToField(targetX, targetZ);
            const dtx = clamped.x - pPos.x;
            const dtz = clamped.z - pPos.z;
            const dDist = Math.sqrt(dtx*dtx + dtz*dtz);

            if (dDist > 0.5) {
                // Determine dribble speed - let them sprint if they have a clear path
                const dribbleSpeed = player.speed * 1.35; // Sprint aggressively towards goal
                player.body.velocity.set((dtx/dDist)*dribbleSpeed, player.body.velocity.y, (dtz/dDist)*dribbleSpeed);
            }
        }
    }

    updateIdlePlayer(player, dt) {
        const base = this.basePositions.get(player);
        if (!base) return;

        const ballX = this.ball.body.position.x;
        const ballZ = this.ball.body.position.z;
        const bVelZ = this.ball.body.velocity.z;
        const pPos = player.body.position;

        let targetX, targetZ;

        if (player.role === 'goalkeeper') {
            const ownGoalZ = -this.opponentGoalZ;
            // Goalkeeper stays slightly ahead of the goal line
            const goalLineZ = Math.sign(ownGoalZ) * (Math.abs(ownGoalZ) - 2.0); 
            // Mirror the ball's X, but stay within the posts (-4 to 4)
            targetX = Math.max(-4, Math.min(4, ballX));
            targetZ = goalLineZ;
        } else {
            let teamHasPossession = false;
            if (this.ball.lastTouchedBy) {
                teamHasPossession = (this.ball.lastTouchedBy.team === player.team);
            }

        if (this.userPlayer && teamHasPossession) {
            // === TEAMMATE ATTACK MODE: Spread out and make forward runs ===
            const goalDir = Math.sign(this.opponentGoalZ); // -1 for Home, +1 for Away
            
            // Interpolate position between base formation and ball to spread out naturally
            targetZ = base.z * 0.4 + ballZ * 0.6; 
            
            // If it's an attacking player (base.z is close to the midfield or opponent goal), push them forward for through-passes
            if (Math.abs(base.z) < 25) { 
                targetZ += goalDir * 15; // Push them 15 meters toward opponent goal
            }
            
            // Spread out laterally
            targetX = base.x;
            if (ballX > 5) {
                targetX = base.x - 5; 
            } else if (ballX < -5) {
                targetX = base.x + 5; 
            }
            
            // Don't go further forward than the opponent's penalty area
            const maxAdvance = this.opponentGoalZ - goalDir * 15; 
            if (goalDir < 0) {
                targetZ = Math.max(targetZ, maxAdvance); // -Z goal: don't go past -37.5
            } else {
                targetZ = Math.min(targetZ, maxAdvance); // +Z goal: don't go past 37.5
            }
        } else {
            // === DEFENDING / OPPONENT AI MODE: Standard positioning ===
            let shiftZ = ballZ * 0.6;
            if (Math.sign(bVelZ) !== Math.sign(this.opponentGoalZ)) {
                shiftZ += bVelZ * 0.5;
            }
            
            let shiftX = 0;
            if (ballX > 5) {
                shiftX = -4;
            } else if (ballX < -5) {
                shiftX = 4;
            }

            targetX = base.x + shiftX;
            targetZ = base.z + shiftZ;
        }
        }

        const clamped = this.clampToField(targetX, targetZ);

        const dx = clamped.x - pPos.x;
        const dz = clamped.z - pPos.z;
        const dist = Math.sqrt(dx*dx + dz*dz);
        
        if (dist > 1.5) {
            const speed = player.sprintSpeed * 0.95; // Close gaps much faster!
            player.body.velocity.set((dx / dist) * speed, player.body.velocity.y, (dz / dist) * speed);
        } else {
            player.body.velocity.set(0, player.body.velocity.y, 0);
        }
    }
}

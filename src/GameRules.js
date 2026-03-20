export class GameRules {
    constructor(ball, hudScores, onGoalCallback) {
        this.ball = ball;
        this.hudScores = hudScores;
        this.onGoalCallback = onGoalCallback;
        
        this.score = { home: 0, away: 0 };
        this.pitchWidth = 68;
        this.pitchLength = 105;
        this.goalWidth = 7.32 + 0.5; // Slightly forgiving goal width
        
        // Cooldowns to prevent constant triggering
        this.resetCooldown = 0;
        this.isGoalRecentlyScored = false;
    }

    update(dt) {
        if (this.resetCooldown > 0) {
            this.resetCooldown -= dt;
            return;
        }

        const bp = this.ball.body.position;
        const hw = this.pitchWidth / 2;
        const hl = this.pitchLength / 2;

        // Strict Goal Detection: Ball MUST be inside the net to count
        const gw = 4.8;        // Inside the left/right posts (10m wide, hw=5.0)
        const gh = 3.3;        // Under the crossbar (3.5m high)
        const goalLine = 52.7; // Just past the 52.5 line (ball radius is 0.22)
        
        const isInsideGoalNet = Math.abs(bp.x) < gw && bp.y < gh;

        // Check Goals
        // Home attacks the Away goal at -Z
        // Away attacks the Home goal at +Z
        if (bp.z > goalLine && isInsideGoalNet) {
            this.handleGoal('away'); 
        } else if (bp.z < -goalLine && isInsideGoalNet) {
            this.handleGoal('home'); 
        } 
        // Check Out of bounds
        else if (Math.abs(bp.x) > hw) {
            this.handleOutOfBounds();
        } else if (Math.abs(bp.z) > hl) {
            // Ball is past the endline (52.5). 
            // If it is between the posts and under the crossbar, let it either cross the goalLine (52.7) or bounce out.
            // If it is NOT between the posts, or NOT under the crossbar, then it's out.
            if (!isInsideGoalNet || Math.abs(bp.z) > goalLine) {
                this.handleOutOfBounds();
            }
        }
    }

    handleGoal(team) {
        this.score[team]++;
        this.hudScores[team].innerText = this.score[team];
        console.log(`GOAL for ${team.toUpperCase()}!`);
        
        if (this.onGoalCallback) {
            this.onGoalCallback(team, this.score);
        }
        
        this.isGoalRecentlyScored = true;
        this.resetCooldown = 3.0; // 3 seconds before next kickoff
        setTimeout(() => {
            this.ball.reset();
            this.isGoalRecentlyScored = false;
        }, 3000);
    }

    handleOutOfBounds() {
        console.log("Throw-in / Corner / Goal Kick needed.");
        this.resetCooldown = 1.0;
        setTimeout(() => this.ball.reset(), 1000);
    }
}

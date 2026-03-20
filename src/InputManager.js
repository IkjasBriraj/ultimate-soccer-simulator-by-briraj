export class InputManager {
    constructor() {
        this.keys = {};
        this.keyPresses = {}; 
        
        // Define player-specific key maps
        this.playerMaps = {
            0: { // Player 1 (Default/WASD)
                up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
                shoot: 'Space', pass: 'KeyE', aimPass: 'KeyG', sprint: 'ShiftLeft'
            },
            1: { // Player 2 (Arrows/Enter)
                up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
                shoot: 'Enter', pass: 'Slash', aimPass: 'KeyL', sprint: 'ShiftRight'
            }
        };

        window.addEventListener('keydown', (e) => {
            if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Enter') {
                e.preventDefault();
            }
            this.keys[e.code] = true;
            this.keyPresses[e.code] = true;
        });
        
        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });
    }

    isPressed(code) {
        return !!this.keys[code];
    }

    // New helper for player-specific actions
    isPlayerPressed(playerIndex, action) {
        const map = this.playerMaps[playerIndex];
        if (!map || !map[action]) return false;
        return !!this.keys[map[action]];
    }

    justPressed(code) {
        if (this.keyPresses[code]) {
            this.keyPresses[code] = false;
            return true;
        }
        return false;
    }

    // Allow dynamic switching of control schemes
    setPlayerControlScheme(playerIndex, scheme) {
        if (playerIndex === 0) {
            if (scheme === 'wasd') {
                this.playerMaps[0] = {
                    up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
                    shoot: 'Space', pass: 'KeyE', aimPass: 'KeyG', sprint: 'ShiftLeft'
                };
            } else if (scheme === 'arrows') {
                this.playerMaps[0] = {
                    up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
                    shoot: 'Enter', pass: 'Slash', aimPass: 'KeyL', sprint: 'ShiftRight'
                };
            }
        }
    }

    postUpdate() {
        this.keyPresses = {};
    }
}

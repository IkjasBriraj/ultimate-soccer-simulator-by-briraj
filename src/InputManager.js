export class InputManager {
    constructor() {
        this.keys = {};
        this.keyPresses = {}; // For just pressed
        
        window.addEventListener('keydown', (e) => {
            if (e.code === 'Space') e.preventDefault();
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

    justPressed(code) {
        if (this.keyPresses[code]) {
            this.keyPresses[code] = false;
            return true;
        }
        return false;
    }

    postUpdate() {
        // Clear frame-specific presses
        this.keyPresses = {};
    }
}

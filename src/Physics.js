import * as CANNON from 'cannon-es';

export class Physics {
    constructor() {
        this.world = new CANNON.World({
            gravity: new CANNON.Vec3(0, -9.81, 0)
        });
        
        // Materials
        this.pitchMaterial = new CANNON.Material('pitch');
        this.ballMaterial = new CANNON.Material('ball');
        
        // Contact Material
        const pitchBallContact = new CANNON.ContactMaterial(
            this.pitchMaterial,
            this.ballMaterial,
            {
                friction: 0.1,
                restitution: 0.6 // Bounciness
            }
        );
        this.world.addContactMaterial(pitchBallContact);

        // Ground plane
        const groundShape = new CANNON.Plane();
        this.groundBody = new CANNON.Body({
            mass: 0,
            material: this.pitchMaterial,
            shape: groundShape
        });
        // Cannon Plane is aligned to Z by default, we need it facing Y up
        this.groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
        this.world.addBody(this.groundBody);
        
        // Add Invisible Walls to prevent ball falling infinitely if it escapes
        const wallMat = new CANNON.Material('wall');
        const wallContact = new CANNON.ContactMaterial(wallMat, this.ballMaterial, { friction: 0, restitution: 0.5 });
        this.world.addContactMaterial(wallContact);
        
        const w = 40; // Wall half-size
        const hw = 34 + 5; // Half width of pitch + margin
        const hl = 52.5 + 5; // Half length of pitch + margin

        const createWall = (px, pz, ry) => {
            const body = new CANNON.Body({ mass: 0, shape: new CANNON.Plane(), material: wallMat });
            body.position.set(px, 0, pz);
            body.quaternion.setFromEuler(0, ry, 0);
            this.world.addBody(body);
        };
        // Top of goal nets
        createWall(0, hl, Math.PI);
        createWall(0, -hl, 0);
        createWall(hw, 0, -Math.PI / 2);
        createWall(-hw, 0, Math.PI / 2);

        // Goal Nets Physics Reboot
        const netMat = new CANNON.Material('net');
        const netContact = new CANNON.ContactMaterial(netMat, this.ballMaterial, { friction: 0.9, restitution: 0.1 });
        this.world.addContactMaterial(netContact);
        
        const createNetWall = (px, py, pz, rx, ry, rz, width, height) => {
            const body = new CANNON.Body({ mass: 0, material: netMat });
            // Use a box to represent the wall
            const shape = new CANNON.Box(new CANNON.Vec3(width/2, height/2, 0.1));
            body.addShape(shape);
            body.position.set(px, py, pz);
            body.quaternion.setFromEuler(rx, ry, rz);
            this.world.addBody(body);
        };

        const createGoalNets = (zPos, isHome) => {
            const sign = isHome ? 1 : -1;
            const hw = 5.0;
            const gh = 3.5;
            const netDepth = 2.5;

            // Back net
            createNetWall(0, gh/2, zPos + (netDepth * sign), 0, 0, 0, hw*2, gh);
            // Left net
            createNetWall(-hw, gh/2, zPos + ((netDepth/2) * sign), 0, Math.PI/2, 0, netDepth, gh);
            // Right net
            createNetWall(hw, gh/2, zPos + ((netDepth/2) * sign), 0, Math.PI/2, 0, netDepth, gh);
            // Top net
            createNetWall(0, gh, zPos + ((netDepth/2) * sign), Math.PI/2, 0, 0, hw*2, netDepth);
        };
        
        createGoalNets(52.5, true);
        createGoalNets(-52.5, false);

        this.entities = [];
    }

    addEntity(mesh, body) {
        this.world.addBody(body);
        this.entities.push({ mesh, body });
    }

    step(dt) {
        this.world.step(1/60, dt, 3);
        
        // Sync Visuals
        for(let entity of this.entities) {
            if (entity.mesh && entity.body) {
                entity.mesh.position.copy(entity.body.position);
                entity.mesh.quaternion.copy(entity.body.quaternion);
            }
        }
    }
}

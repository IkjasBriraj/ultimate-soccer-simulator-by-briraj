import * as THREE from 'three';
import { Renderer } from './Renderer.js';
import { Environment } from './Environment.js';
import { Physics } from './Physics.js';
import { Ball, Player } from './Entities.js';
import { GameRules } from './GameRules.js';
import { InputManager } from './InputManager.js';
import { CameraManager } from './CameraManager.js';
import { AIController } from './AIController.js';

console.log("Ultimate Soccer Simulator 2026 - High Fidelity");

document.addEventListener('DOMContentLoaded', () => {
    const btnQuickMatch = document.getElementById('btn-quick-match');
    const mainMenu = document.getElementById('main-menu');
    const hud = document.getElementById('hud');

    const mainStaminaBarP1 = document.getElementById('stamina-bar-p1');
    const mainStaminaBarP2 = document.getElementById('stamina-bar-p2');
    const matchTimerEl = document.getElementById('match-timer');
    const aimP1 = document.getElementById('aim-p1');
    const aimP2 = document.getElementById('aim-p2');
    const aimSliderP1 = document.getElementById('aim-slider-p1');
    const aimSliderP2 = document.getElementById('aim-slider-p2');

    const TEAM_DATA = [
        { id: 'brazil', name: 'BRAZIL', color: '#fcd116', bg: '#009c3b' },
        { id: 'argentina', name: 'ARGENTINA', color: '#74acdf', bg: '#ffffff' },
        { id: 'france', name: 'FRANCE', color: '#002654', bg: '#ed2939' },
        { id: 'germany', name: 'GERMANY', color: '#ffffff', bg: '#000000' },
        { id: 'spain', name: 'SPAIN', color: '#aa151b', bg: '#f1bf00' },
        { id: 'england', name: 'ENGLAND', color: '#ffffff', bg: '#cf081f' },
        { id: 'italy', name: 'ITALY', color: '#0066cc', bg: '#ffffff' },
        { id: 'portugal', name: 'PORTUGAL', color: '#ff0000', bg: '#006600' }
    ];

    const selectHome = document.getElementById('select-home');
    const selectAway = document.getElementById('select-away');
    const previewHome = document.getElementById('preview-home');
    const previewAway = document.getElementById('preview-away');
    const teamSelection = document.getElementById('team-selection');
    const btnStartMatch = document.getElementById('btn-start-match');
    const btnStartTournament = document.getElementById('btn-start-tournament');
    const btnBackMenu = document.getElementById('btn-back-menu');
    const selectWeather = document.getElementById('select-weather');
    const selectStadium = document.getElementById('select-stadium');
    const tournamentScreen = document.getElementById('tournament-screen');
    const bracketContainer = document.getElementById('bracket-container');
    const btnTourneyPlay = document.getElementById('btn-tourney-play');
    const btnTourneyQuit = document.getElementById('btn-tourney-quit');
    const btnTwoPlayer = document.getElementById('btn-two-player');

    let isTournamentMatch = false;
    let isTwoPlayer = false;
    let tourneyState = null;
    let activeHomeTeamColor = '#ffffff';
    let p1ControlScheme = 'wasd';

    TEAM_DATA.forEach(team => {
        selectHome.add(new Option(team.name, team.id));
        selectAway.add(new Option(team.name, team.id));
    });
    // Default away to second team
    selectAway.selectedIndex = 1;

    const updatePreviews = () => {
        const hTeam = TEAM_DATA.find(t => t.id === selectHome.value);
        const aTeam = TEAM_DATA.find(t => t.id === selectAway.value);
        previewHome.style.background = `linear-gradient(45deg, ${hTeam.color} 50%, ${hTeam.bg} 50%)`;
        previewAway.style.background = `linear-gradient(45deg, ${aTeam.color} 50%, ${aTeam.bg} 50%)`;
    };
    selectHome.addEventListener('change', updatePreviews);
    selectAway.addEventListener('change', updatePreviews);
    updatePreviews();

    const overlayScreen = document.getElementById('overlay-screen');
    const overlayTitle = document.getElementById('overlay-title');
    const overlaySubtitle = document.getElementById('overlay-subtitle');
    const overlayScore = document.getElementById('overlay-score');

    const showGoalOverlay = (teamId, scoreObj) => {
        const hTeam = TEAM_DATA.find(t => t.id === selectHome.value);
        const aTeam = TEAM_DATA.find(t => t.id === selectAway.value);
        const teamName = teamId === 'home' ? hTeam.name : aTeam.name;

        overlayScreen.className = 'type-goal active';
        overlayTitle.innerText = 'GOAL!';
        overlaySubtitle.innerText = teamName;
        overlayScore.innerText = `${scoreObj.home} - ${scoreObj.away}`;
        setTimeout(() => overlayScreen.className = 'overlay-hidden', 4000);
    };

    const showSaveOverlay = () => {
        overlayScreen.className = 'type-save active';
        overlayTitle.innerText = 'GREAT SAVE!';
        overlaySubtitle.innerText = 'PENALTY STOPPED!';
        overlayScore.innerText = '';
        setTimeout(() => overlayScreen.className = 'overlay-hidden', 3000);
    };
    window.triggerSaveEffect = showSaveOverlay; // Expose for testing

    const renderer = new Renderer('game-container');
    const environment = new Environment(renderer.scene);
    const physics = new Physics();
    const input = new InputManager();
    const cameraManager = new CameraManager(renderer.camera);
    const cameraManager2 = new CameraManager(new THREE.PerspectiveCamera(60, window.innerWidth / (window.innerHeight * 2), 0.1, 1000));
    cameraManager2.side = -1; // Second player looks from the other side
    cameraManager2.camera.position.set(0, 30, -45); // Preliminary position
    
    // Impact Particles
    const particlesGrp = new THREE.Group();
    renderer.scene.add(particlesGrp);
    let impacts = [];
    let trails = [];
    const trailMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 });
    const trailGeo = new THREE.SphereGeometry(0.12, 8, 8);

    const spawnImpact = (pos, power) => {
        const count = Math.min(25, Math.floor(power));
        cameraManager.triggerShake(0.2); // slight shake on strong kick
        for(let i=0; i<count; i++) {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({color: 0xffffff}));
            mesh.position.copy(pos);
            mesh.userData = {
                v: new THREE.Vector3((Math.random()-0.5)*15, Math.random()*15, (Math.random()-0.5)*15),
                life: 1.0
            };
            particlesGrp.add(mesh);
            impacts.push(mesh);
        }
    };

    // Weather Systems
    const snowGrp = new THREE.Group();
    renderer.scene.add(snowGrp);
    const snowGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
    const snowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
    const snowParticles = [];
    for (let i = 0; i < 500; i++) {
        const p = new THREE.Mesh(snowGeo, snowMat);
        p.position.set((Math.random() - 0.5) * 150, Math.random() * 50, (Math.random() - 0.5) * 150);
        snowGrp.add(p);
        snowParticles.push({ mesh: p, vy: -5 - Math.random() * 5 });
    }

    const rainGrp = new THREE.Group();
    renderer.scene.add(rainGrp);
    const rainGeo = new THREE.BoxGeometry(0.05, 1.0, 0.05);
    const rainMat = new THREE.MeshBasicMaterial({ color: 0x99ccff, transparent: true, opacity: 0.5 });
    const rainParticles = [];
    for (let i = 0; i < 800; i++) {
        const p = new THREE.Mesh(rainGeo, rainMat);
        p.position.set((Math.random() - 0.5) * 150, Math.random() * 50, (Math.random() - 0.5) * 150);
        rainGrp.add(p);
        rainParticles.push({ mesh: p, vy: -40 - Math.random() * 20 });
    }

    const updateEnvironment = () => {
        const weather = selectWeather.value;
        snowGrp.visible = (weather === 'snow');
        rainGrp.visible = (weather === 'rain');
        environment.createStadium(selectStadium.value);
    };

    selectWeather.addEventListener('change', updateEnvironment);
    selectStadium.addEventListener('change', updateEnvironment);
    updateEnvironment(); // apply initial state

    const ball = new Ball(physics, renderer.scene);
    
    // Create Teams
    const players = [];
    players.push(new Player('h1', 'home', 0, 0, physics, renderer.scene, null, 'striker'));    // Striker aggressively up
    players.push(new Player('h2', 'home', -12, 10, physics, renderer.scene, null, 'winger'));  // Left Winger
    players.push(new Player('h3', 'home', 12, 10, physics, renderer.scene, null, 'winger'));   // Right Winger
    players.push(new Player('h4', 'home', 0, 20, physics, renderer.scene, null, 'midfielder')); // Attacking Mid
    players.push(new Player('h5', 'home', 0, 50, physics, renderer.scene, null, 'goalkeeper')); // Goalkeeper

    players.push(new Player('a1', 'away', 0, 0, physics, renderer.scene, null, 'striker'));    
    players.push(new Player('a2', 'away', -12, -10, physics, renderer.scene, null, 'winger'));  
    players.push(new Player('a3', 'away', 12, -10, physics, renderer.scene, null, 'winger'));   
    players.push(new Player('a4', 'away', 0, -20, physics, renderer.scene, null, 'midfielder')); 
    players.push(new Player('a5', 'away', 0, -50, physics, renderer.scene, null, 'goalkeeper')); 

    let activePlayerIndex = 0; 
    let activePlayer2Index = 5; // Default to first player of away team
    
    const awayTeamPlayers = players.filter(p => p.team === 'away');
    const aiController = new AIController(awayTeamPlayers, ball, 52.5); // Attack home goal

    const homeTeamPlayers = players.filter(p => p.team === 'home');
    const homeAiController = new AIController(homeTeamPlayers, ball, -52.5); // Attack away goal

    const gameRules = new GameRules(ball, {
        home: document.getElementById('score-home'),
        away: document.getElementById('score-away')
    }, showGoalOverlay);

    // Minimap and Labels DOM
    const minimap = document.getElementById('minimap');
    const createMapDot = (type) => {
        const d = document.createElement('div');
        d.className = `map-dot ${type}`;
        minimap.appendChild(d);
        return d;
    };
    players.forEach(p => p.mapDot = createMapDot(p.team));
    const ballDot = createMapDot('ball');

    const labelsContainer = document.getElementById('labels-container');
    const activeLabel = document.createElement('div');
    activeLabel.className = 'player-label';
    activeLabel.innerText = 'P1';
    labelsContainer.appendChild(activeLabel);

    const activeLabel2 = document.createElement('div');
    activeLabel2.className = 'player-label p2-label';
    activeLabel2.innerText = 'P2';
    labelsContainer.appendChild(activeLabel2);

    let lastTime = performance.now();
    let isPlaying = false;
    let matchTime = 0; 

    const getTeamPlayers = (team) => players.filter(p => p.team === team);

    // Used to track pass shooting states
    let lastKeyEPressed = false;

    const animate = () => {
        requestAnimationFrame(animate);
        
        const now = performance.now();
        const dt = (now - lastTime) / 1000;
        lastTime = now;

        if (isPlaying) {
            matchTime += dt;
            
            // Match completion logic (2 minutes = 120s)
            if (matchTime > 120) {
                isPlaying = false;
                hud.classList.remove('active');
                
                if (isTournamentMatch) {
                    tournamentScreen.classList.add('active');
                    const currentMatches = tourneyState.matches[tourneyState.round];
                    const userMatch = currentMatches.find(m => m && (m.home === tourneyState.userTeam || m.away === tourneyState.userTeam));
                    
                    // Break tie (penalty spoofing)
                    if (gameRules.score.home === gameRules.score.away) {
                        if (Math.random() > 0.5) gameRules.score.home++; else gameRules.score.away++;
                    }

                    userMatch.scoreH = gameRules.score.home;
                    userMatch.scoreA = gameRules.score.away;
                    userMatch.winner = userMatch.scoreH > userMatch.scoreA ? userMatch.home : userMatch.away;

                    if (userMatch.winner !== tourneyState.userTeam) {
                        tourneyState.userTeam = { id: 'eliminated' };
                    }
                    renderBracket();
                } else {
                    mainMenu.classList.add('active');
                }
                return;
            }
            const min = Math.floor(matchTime / 60).toString().padStart(2, '0');
            const sec = Math.floor(matchTime % 60).toString().padStart(2, '0');
            matchTimerEl.innerText = `${min}:${sec}`;
            document.querySelector('.half-text').innerText = matchTime < 60 ? '1ST HALF' : '2ND HALF';

            physics.step(Math.min(dt, 0.1));
            
            let currentActivePlayer = players[activePlayerIndex];

            // Handle Target Pass Switching Immediately!
            if (currentActivePlayer.forceSwitchTarget) {
                activePlayerIndex = players.indexOf(currentActivePlayer.forceSwitchTarget);
                currentActivePlayer.forceSwitchTarget = null;
            }
            
            if (input.justPressed('KeyC')) {
                if (cameraManager.mode === 'broadcast') cameraManager.setMode('thirdPerson');
                else if (cameraManager.mode === 'thirdPerson') cameraManager.setMode('firstPerson');
                else cameraManager.setMode('broadcast');
            }
            if (input.justPressed('KeyQ')) {
                const homeTeam = players.filter(p => p.team === 'home' && p.role !== 'goalkeeper');
                let currLocalIndex = homeTeam.indexOf(players[activePlayerIndex]);
                currLocalIndex = (currLocalIndex + 1) % homeTeam.length;
                activePlayerIndex = players.indexOf(homeTeam[currLocalIndex]);
            }
            
            // Update AI for Away Team (if not human controlled)
            if (!isTwoPlayer) {
                aiController.update(Math.min(dt, 0.1));
            } else {
                // In 2P, Away AI only handles non-controlled players
                aiController.players = players.filter((p, idx) => p.team === 'away' && idx !== activePlayer2Index);
                aiController.userPlayer = players[activePlayer2Index];
                aiController.update(Math.min(dt, 0.1));
            }
            
            // Update AI for Home Team (excluding currently controlled user)
            homeAiController.players = players.filter((p, idx) => p.team === 'home' && idx !== activePlayerIndex);
            homeAiController.userPlayer = players[activePlayerIndex]; // So teammates pass to the user
            homeAiController.update(Math.min(dt, 0.1));
            
            if (input.isPressed('KeyE')) lastKeyEPressed = true;
            if (!input.isPressed('Space') && !input.isPressed('KeyE') && !input.isPressed('KeyG')) {
                 players[activePlayerIndex].lastInputWasShoot = lastKeyEPressed;
                 lastKeyEPressed = false;
            }

            players.forEach((p, idx) => {
                const isControlled = (idx === activePlayerIndex) || (isTwoPlayer && idx === activePlayer2Index);
                // Home AI teammates should pass to the user-controlled player 1
                if (p.team === 'home' && idx !== activePlayerIndex) {
                    p.passToPlayer = players[activePlayerIndex];
                } else if (isTwoPlayer && p.team === 'away' && idx !== activePlayer2Index) {
                    p.passToPlayer = players[activePlayer2Index];
                } else {
                    p.passToPlayer = null; 
                }
                p.update(Math.min(dt, 0.1), input, ball, isControlled, players);
                
                if (p.lastKickPower > 0) {
                    spawnImpact(ball.body.position, p.lastKickPower);
                    p.lastKickPower = 0; // Consume the event to prevent infinite looping
                }
            });

            // Ball Trail
            const speed = ball.body.velocity.length();
            if (speed > 10) {
                const t = new THREE.Mesh(trailGeo, trailMat);
                t.position.copy(ball.body.position);
                t.userData.life = 1.0;
                particlesGrp.add(t);
                trails.push(t);
            }

            // Particles update
            for(let i=impacts.length-1; i>=0; i--) {
                const p = impacts[i];
                p.userData.life -= dt * 2.5;
                if(p.userData.life <= 0) {
                    particlesGrp.remove(p);
                    impacts.splice(i, 1);
                } else {
                    p.position.addScaledVector(p.userData.v, dt);
                    p.material.opacity = p.userData.life;
                }
            }
            for(let i=trails.length-1; i>=0; i--) {
                const t = trails[i];
                t.userData.life -= dt * 3.0;
                if(t.userData.life <= 0) {
                    particlesGrp.remove(t);
                    trails.splice(i, 1);
                } else {
                    t.scale.setScalar(t.userData.life);
                }
            }

            // Update HUD P1
            const p1 = players[activePlayerIndex];
            if (mainStaminaBarP1) mainStaminaBarP1.style.width = `${(p1.stamina / p1.maxStamina) * 100}%`;
            if (p1.isAiming) {
                aimP1.style.display = 'flex';
                aimSliderP1.style.width = `${p1.shotPowerCharge * 100}%`;
            } else {
                aimP1.style.display = 'none';
            }

            // Update HUD P2
            if (isTwoPlayer) {
                const p2 = players[activePlayer2Index];
                document.querySelector('.p2-hud').style.display = 'block';
                if (mainStaminaBarP2) mainStaminaBarP2.style.width = `${(p2.stamina / p2.maxStamina) * 100}%`;
                if (p2.isAiming) {
                    aimP2.style.display = 'flex';
                    aimSliderP2.style.width = `${p2.shotPowerCharge * 100}%`;
                } else {
                    aimP2.style.display = 'none';
                }
            } else {
                document.querySelector('.p2-hud').style.display = 'none';
                aimP2.style.display = 'none';
            }

              // Weather updates
            if (snowGrp.visible) {
                snowParticles.forEach(p => {
                    p.mesh.position.y += p.vy * dt;
                    if (p.mesh.position.y < 0) {
                        p.mesh.position.y = 40 + Math.random() * 10;
                        p.mesh.position.x = (Math.random() - 0.5) * 150;
                        p.mesh.position.z = (Math.random() - 0.5) * 150;
                    }
                });
            }
            if (rainGrp.visible) {
                rainParticles.forEach(p => {
                    p.mesh.position.y += p.vy * dt;
                    if (p.mesh.position.y < 0) {
                        p.mesh.position.y = 40 + Math.random() * 10;
                        p.mesh.position.x = (Math.random() - 0.5) * 150;
                        p.mesh.position.z = (Math.random() - 0.5) * 150;
                    }
                });
            }
            
            // Minimap & Labels
            players.forEach(p => {
                p.mapDot.style.left = `${((p.body.position.x + 34) / 68) * 100}%`;
                p.mapDot.style.top = `${((p.body.position.z + 52.5) / 105) * 100}%`;
            });
            ballDot.style.left = `${((ball.body.position.x + 34) / 68) * 100}%`;
            ballDot.style.top = `${((ball.body.position.z + 52.5) / 105) * 100}%`;

            // Update P1 Label
            const pos1 = p1.head.getWorldPosition(new THREE.Vector3());
            pos1.y += 0.8; 
            pos1.project(renderer.camera);
            if (pos1.z < 1) {
                // If two player, P1 is on the left half
                const viewFactor = isTwoPlayer ? 0.25 : 0.5;
                const x = (pos1.x * viewFactor + viewFactor) * window.innerWidth;
                const y = (pos1.y * -.5 + .5) * window.innerHeight;
                activeLabel.style.left = `${x}px`;
                activeLabel.style.top = `${y}px`;
                activeLabel.classList.add('active');
            } else {
                activeLabel.classList.remove('active');
            }

            // Update P2 Label
            if (isTwoPlayer) {
                const p2 = players[activePlayer2Index];
                const pos2 = p2.head.getWorldPosition(new THREE.Vector3());
                pos2.y += 0.8;
                pos2.project(cameraManager2.camera);
                if (pos2.z < 1) {
                    // P2 is on the right half
                    const x = (pos2.x * 0.25 + 0.75) * window.innerWidth;
                    const y = (pos2.y * -.5 + .5) * window.innerHeight;
                    activeLabel2.style.left = `${x}px`;
                    activeLabel2.style.top = `${y}px`;
                    activeLabel2.classList.add('active');
                } else {
                    activeLabel2.classList.remove('active');
                }
            } else {
                activeLabel2.classList.remove('active');
            }

            gameRules.update(Math.min(dt, 0.1));
            cameraManager.update(Math.min(dt, 0.1), ball, players[activePlayerIndex], gameRules.isGoalRecentlyScored);
            if (isTwoPlayer) {
                cameraManager2.update(Math.min(dt, 0.1), ball, players[activePlayer2Index], gameRules.isGoalRecentlyScored);
            }
            
            input.postUpdate();
        } else {
            cameraManager.camera.position.x = Math.sin(now * 0.0001) * 30;
            cameraManager.camera.position.z = Math.cos(now * 0.0001) * 30 + 50;
            cameraManager.camera.lookAt(0, 0, 0);
        }

        renderer.render(isTwoPlayer, isTwoPlayer ? cameraManager2.camera : null);
    };
    
    animate();

    btnQuickMatch.addEventListener('click', () => {
        mainMenu.classList.remove('active');
        teamSelection.classList.add('active');
        isTwoPlayer = false;
        document.querySelector('.vs-badge').innerText = 'VS';
        document.querySelector('.home-select h2').innerText = 'HOME (YOU)';
        document.querySelector('.away-select h2').innerText = 'AWAY (CPU)';
        hud.classList.remove('two-player-active');
        document.getElementById('p1-controls-option').style.display = 'block';
    });

    btnTwoPlayer.addEventListener('click', () => {
        mainMenu.classList.remove('active');
        teamSelection.classList.add('active');
        isTwoPlayer = true;
        document.querySelector('.vs-badge').innerText = 'P1 vs P2';
        document.querySelector('.home-select h2').innerText = 'HOME (P1)';
        document.querySelector('.away-select h2').innerText = 'AWAY (P2)';
        hud.classList.add('two-player-active');
        document.getElementById('p1-controls-option').style.display = 'none';
        
        // Force defaults in 2-player mode to avoid conflicts
        input.setPlayerControlScheme(0, 'wasd');
    });

    btnBackMenu.addEventListener('click', () => {
        teamSelection.classList.remove('active');
        mainMenu.classList.add('active');
        isTwoPlayer = false;
        document.querySelector('.vs-badge').innerText = 'VS';
        document.querySelector('.home-select h2').innerText = 'HOME (YOU)';
        document.querySelector('.away-select h2').innerText = 'AWAY (CPU)';
        hud.classList.remove('two-player-active');
    });

    const startActualMatch = (hTeam, aTeam) => {
        // Blur active button to prevent Space from re-triggering it
        if (document.activeElement) document.activeElement.blur();
        
        document.getElementById('home-name').innerText = hTeam.name;
        document.getElementById('away-name').innerText = aTeam.name;
        document.getElementById('home-bg').style.backgroundColor = hTeam.bg;
        document.getElementById('away-bg').style.backgroundColor = aTeam.bg;
        document.getElementById('home-bg').style.color = (hTeam.bg === '#ffffff') ? '#000' : '#fff';
        document.getElementById('away-bg').style.color = (aTeam.bg === '#ffffff') ? '#000' : '#fff';

        players.forEach(p => {
             const data = p.team === 'home' ? hTeam : aTeam;
             let colorHex = parseInt(data.color.replace('#', '0x'));
             if (p.role === 'goalkeeper') colorHex = 0x22ff00; 
             p.torso.material.color.setHex(colorHex);
        });

        activeHomeTeamColor = hTeam.color; 
        isPlaying = true;
        matchTime = 0;
        
        gameRules.score.home = 0;
        gameRules.score.away = 0;
        document.getElementById('score-home').innerText = '0';
        document.getElementById('score-away').innerText = '0';

        ball.reset();
        players.forEach((p, idx) => {
            p.body.position.set(p.startX, 1.5, p.startZ);
            p.body.velocity.set(0, 0, 0);
            p.visuals.rotation.set(0, 0, 0);
            p.side = p.team === 'home' ? 1 : -1;
            
            // Assign playerIndex for input handling
            if (isTwoPlayer) {
                if (p.team === 'home') p.playerIndex = 0;
                else p.playerIndex = 1;
            } else {
                if (p.team === 'home') p.playerIndex = 0;
                else p.playerIndex = -1; // AI
            }
        });

        if (isTwoPlayer) {
            activePlayerIndex = 0; // P1 starts as first home player
            activePlayer2Index = 5; // P2 starts as first away player (idx 5)
        } else {
            activePlayerIndex = 0;
        }
        
        cameraManager.setMode('broadcast');
        console.log(`Match Started: ${hTeam.name} vs ${aTeam.name}`);
    };

    btnStartMatch.addEventListener('click', () => {
        teamSelection.classList.remove('active');
        hud.classList.add('active');
        isTournamentMatch = false;
        
        const hTeam = TEAM_DATA.find(t => t.id === selectHome.value);
        const aTeam = TEAM_DATA.find(t => t.id === selectAway.value);
        startActualMatch(hTeam, aTeam);
    });

    btnStartTournament.addEventListener('click', () => {
        teamSelection.classList.remove('active');
        tournamentScreen.classList.add('active');
        isTwoPlayer = false;
        hud.classList.remove('two-player-active');
        document.getElementById('p1-controls-option').style.display = 'block';
        
        isTournamentMatch = true;
        const userTeamData = TEAM_DATA.find(t => t.id === selectHome.value);
        const otherTeams = TEAM_DATA.filter(t => t.id !== selectHome.value).sort(() => Math.random() - 0.5);
        
        tourneyState = {
            userTeam: userTeamData,
            round: 0, 
            matches: [
                [
                    { home: userTeamData, away: otherTeams[0], scoreH: null, scoreA: null, winner: null },
                    { home: otherTeams[1], away: otherTeams[2], scoreH: null, scoreA: null, winner: null },
                    { home: otherTeams[3], away: otherTeams[4], scoreH: null, scoreA: null, winner: null },
                    { home: otherTeams[5], away: otherTeams[6], scoreH: null, scoreA: null, winner: null }
                ],
                [ null, null ], [ null ]
            ],
            winner: null
        };
        renderBracket();
    });

    btnTourneyQuit.addEventListener('click', () => {
        tournamentScreen.classList.remove('active');
        mainMenu.classList.add('active');
    });

    btnTourneyPlay.addEventListener('click', () => {
        if (tourneyState.userTeam.id === 'eliminated' || tourneyState.winner) return;

        const currentMatches = tourneyState.matches[tourneyState.round];
        const userMatch = currentMatches.find(m => m && (m.home === tourneyState.userTeam || m.away === tourneyState.userTeam));
        
        if (userMatch.winner) {
            // User won, simulate rest of matches and advance round
            currentMatches.forEach(m => {
                if (!m.winner) {
                    m.scoreH = Math.floor(Math.random() * 4);
                    m.scoreA = Math.floor(Math.random() * 4);
                    if (m.scoreH === m.scoreA) m.scoreH++; 
                    m.winner = m.scoreH > m.scoreA ? m.home : m.away;
                }
            });
            
            tourneyState.round++;
            if (tourneyState.round < 3) {
                for (let i = 0; i < currentMatches.length; i += 2) {
                    tourneyState.matches[tourneyState.round][i/2] = {
                        home: currentMatches[i].winner, away: currentMatches[i+1].winner,
                        scoreH: null, scoreA: null, winner: null
                    };
                }
            } else {
                tourneyState.winner = currentMatches[0].winner;
            }
            renderBracket();
            return;
        }

        // Play the user match
        tournamentScreen.classList.remove('active');
        hud.classList.add('active');
        startActualMatch(userMatch.home, userMatch.away);
    });

    const renderBracket = () => {
        bracketContainer.innerHTML = '';
        tourneyState.matches.forEach((roundMatches) => {
            const col = document.createElement('div');
            col.className = 'bracket-round';
            roundMatches.forEach(m => {
                const matchEl = document.createElement('div');
                matchEl.className = 'bracket-match';
                if (!m) {
                    matchEl.innerHTML = `<div class="bracket-team">TBD</div><div class="bracket-team">TBD</div>`;
                } else {
                    const isHomeUser = m.home.id === tourneyState.userTeam.id ? ' user' : '';
                    const isAwayUser = m.away.id === tourneyState.userTeam.id ? ' user' : '';
                    let hClass = m.winner === m.home ? ' winner' : (m.winner === m.away ? ' loser' : '');
                    let aClass = m.winner === m.away ? ' winner' : (m.winner === m.home ? ' loser' : '');

                    matchEl.innerHTML = `
                        <div class="bracket-team${hClass}${isHomeUser}">${m.home.name} 
                            <span class="bracket-score">${m.scoreH !== null ? m.scoreH : '-'}</span>
                        </div>
                        <div class="bracket-team${aClass}${isAwayUser}">${m.away.name} 
                            <span class="bracket-score">${m.scoreA !== null ? m.scoreA : '-'}</span>
                        </div>`;
                }
                col.appendChild(matchEl);
            });
            bracketContainer.appendChild(col);
        });

        if (tourneyState.winner) {
            btnTourneyPlay.innerText = "CHAMPIONS!";
            btnTourneyPlay.style.background = "#ffaa00";
            btnTourneyPlay.disabled = true;
        } else if (tourneyState.userTeam.id === 'eliminated') {
             btnTourneyPlay.innerText = "ELIMINATED";
             btnTourneyPlay.disabled = true;
             btnTourneyPlay.style.background = "#444";
        } else if (tourneyState.matches[tourneyState.round].some(m => m && m.winner === tourneyState.userTeam)) {
             btnTourneyPlay.innerText = "ADVANCE TO NEXT ROUND";
        } else {
             btnTourneyPlay.innerText = "PLAY NEXT MATCH";
             btnTourneyPlay.disabled = false;
        }
    };

    const p1ControlSelects = document.querySelectorAll('.p1-control-select');
    p1ControlSelects.forEach(select => {
        select.addEventListener('change', (e) => {
            p1ControlScheme = e.target.value;
            // Sync all dropdowns
            p1ControlSelects.forEach(s => s.value = p1ControlScheme);
            
            if (!isTwoPlayer) {
                input.setPlayerControlScheme(0, p1ControlScheme);
            }
        });
    });
});

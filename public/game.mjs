import Player from './Player.mjs';
import Collectible from './Collectible.mjs';

const socket = io();
const canvas = document.getElementById('game-window');
const context = canvas.getContext('2d');

let players = [];
let collectible = null;
let currentPlayer = null;
const keys = {};

const currentPlayerImage = new Image();
currentPlayerImage.src = 'public/assets/images/yeti.png';
const otherPlayerImage = new Image();
otherPlayerImage.src = 'public/assets/images/red-yeti.png';
const collectibleImage = new Image();
collectibleImage.src = 'public/assets/images/cookie.png';

function drawPlayer(isCurrentPlayer, player) {
    if (isCurrentPlayer) {
        context.drawImage(currentPlayerImage, player.x, player.y, 40, 40);
    } else {
        context.drawImage(otherPlayerImage, player.x, player.y, 40, 40);
    }
}

function drawCollectible(collectible) {
    context.drawImage(collectibleImage, collectible.x, collectible.y, 40, 40);
}

function drawGame() {
    console.log('drawGame');
    context.clearRect(0, 0, canvas.width, canvas.height);

    // Draw all players
    for (const player of players) {
        const isCurrentPlayer = currentPlayer && player.id === currentPlayer.id;
        drawPlayer(isCurrentPlayer, player);
    }

    // Draw collectible
    if(collectible) {
        drawCollectible(collectible);
    }
    
    // Update UI elements
    updateUI();
}

function updateUI() {
    if (currentPlayer) {
        // Update score
        const scoreElement = document.getElementById('current-score');
        if (scoreElement) {
            scoreElement.textContent = currentPlayer.score;
        }
        
        // Update rank
        const rankElement = document.getElementById('current-rank');
        if (rankElement) {
            rankElement.textContent = currentPlayer.calculateRank(players);
        }
    }
}

function checkCollisions(){
    // Check if current player has collided with collectible
    if (currentPlayer && collectible && currentPlayer.collision(collectible)) {
        socket.emit('collectItem', {
          playerId: currentPlayer.id
        });
      }
}

socket.on('gameStart', (data) => {
    // Start the game
    console.log('Game started');
    players = (data.players || []).map(playerData => new Player(playerData));
    collectible = data.collectible ? new Collectible(data.collectible) : null;
    
    // Get current player
    currentPlayer = players.find(p => p.id === socket.id);
    
    if (!currentPlayer && players.length > 0) {
        // If no current player, use the last player
        currentPlayer = players[players.length - 1];
    }
});

socket.on('connect', () => {
    console.log('Connected to server');
    socket.emit('joinGame');
});

socket.on('newPlayer', (data) => {
    // Add new player to players array
    console.log('New player joined:', data.player.id);
    const newPlayer = new Player(data.player);
    players.push(newPlayer);
});

socket.on('drawGame', (data) => {
    // Update game state
    console.log('drawGame', data);
    players = data.players;
    collectible = data.collectible ? new Collectible(data.collectible) : null;
    currentPlayer = data.currentPlayer;
    drawGame();
});

socket.on('playerMove', (data) => {
    // Update other players positions
    const player = players.find(p => p.id === data.playerId);
    if (player && player.id !== currentPlayer.id) {
        player.x = data.x;
        player.y = data.y;
    }
});

socket.on('collectItem', (data) => {
    console.log('Collectible collected by:', data.playerId);
    
    // Remove collected item
    if (collectible) {
        collectible = null;
    }
    
    // Update player score
    const player = players.find(p => p.id === data.playerId);
    if (player) {
        player.score = data.playerScore;
    }
    
    // Add new collectible
    if (data.newCollectible) {
        collectible = new Collectible(data.newCollectible);
    }
});

socket.on('playerDisconnected', (data) => {
    console.log('Player disconnected:', data.playerId);
    players = players.filter(p => p.id !== data.playerId);
});

// Handle key presses
document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

// Handle player movement
function handleMovement() {
    if (!currentPlayer) return;
    
    const speed = 5;
    let moved = false;
    
    // Arrow keys and WASD
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
        currentPlayer.movePlayer('left', speed);
        moved = true;
    }
    if (keys['ArrowRight'] || keys['d'] || keys['D']) {
        currentPlayer.movePlayer('right', speed);
        moved = true;
    }
    if (keys['ArrowUp'] || keys['w'] || keys['W']) {
        currentPlayer.movePlayer('up', speed);
        moved = true;
    }
    if (keys['ArrowDown'] || keys['s'] || keys['S']) {
        currentPlayer.movePlayer('down', speed);
        moved = true;
    }

    // Keep player within game board
    const canvasWidth = canvas.width - 40;
    const canvasHeight = canvas.height - 40;

    if (currentPlayer.x < 0) {
        currentPlayer.x = 0;
    }
    if (currentPlayer.y < 0) {
        currentPlayer.y = 0;
    }
    if (currentPlayer.x > canvasWidth) {
        currentPlayer.x = canvasWidth;
    }
    if (currentPlayer.y > canvasHeight) {
        currentPlayer.y = canvasHeight;
    }
    
    // if player moved, send to server
    if (moved) {
        socket.emit('playerMove', {
            playerId: currentPlayer.id,
            x: currentPlayer.x,
            y: currentPlayer.y
        });
    }
}

function gameLoop() {
    handleMovement();
    checkCollisions();
    drawGame();
}

// Start the game
drawGame();
setInterval(gameLoop, 1000 / 60);
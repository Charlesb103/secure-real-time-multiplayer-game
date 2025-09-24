require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const expect = require('chai');
const socket = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');

const fccTestingRoutes = require('./routes/fcctesting.js');
const runner = require('./test-runner.js');

const app = express();

// Helmet security
app.use(helmet({
  noSniff: true,
  xssFilter: true,
  noCache: true,
  hidePoweredBy: { setTo: 'PHP 7.4.3' }
}));

app.use('/public', express.static(process.cwd() + '/public'));
app.use('/assets', express.static(process.cwd() + '/assets'));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

//For FCC testing purposes and enables user to connect from outside the hosting platform
app.use(cors({origin: '*'})); 

// Index page (static HTML)
app.route('/')
  .get(function (req, res) {
    res.sendFile(process.cwd() + '/views/index.html');
  }); 

//For FCC testing purposes
fccTestingRoutes(app);
    
// 404 Not Found Middleware
app.use(function(req, res, next) {
  res.status(404)
    .type('text')
    .send('Not Found');
});

const portNum = process.env.PORT || 3000;

// Set up server and tests
const server = app.listen(portNum, () => {
  console.log(`Listening on port ${portNum}`);
  if (process.env.NODE_ENV==='test') {
    console.log('Running Tests...');
    setTimeout(function () {
      try {
        runner.run();
      } catch (error) {
        console.log('Tests are not valid:');
        console.error(error);
      }
    }, 1500);
  }
});

const io = socket(server);
const gameState = {
  players: [],
  collectible: null,
  currentPlayer: null,
};

// ID counter
let collectibleCounter = 0;

// Initialize game
function initializeGame() {
  if (gameState.collectible === null) {
    gameState.collectible = {
      x: Math.random() * (640 - 40 - 10),
      y: Math.random() * (480 - 40 - 10),
      value: 1,
      id: collectibleCounter
    };
    collectibleCounter++;
  }
}

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);
  
  // Start game
  initializeGame();
  
  // Player joins
  socket.on('joinGame', () => {
    console.log('Player joining:', socket.id);
    
    // Create player
    const newPlayer = {
      x: Math.random() * (640 - 40),
      y: Math.random() * (480 - 40),
      score: 0,
      id: socket.id
    };
    
    gameState.players.push(newPlayer);
    
    // Send to new player
    socket.emit('gameStart', {
      players: gameState.players,
      collectible: gameState.collectible
    });
    
    // Broadcast to others
    socket.broadcast.emit('newPlayer', {
      player: newPlayer
    });
  });

  socket.on('playerMove', (data) => {
    let player = gameState.players.find(player => player.id === data.playerId);
    if (player) {
      player.x = data.x;
      player.y = data.y;
      
      // Broadcast to others
      socket.broadcast.emit('playerMove', data);
    }
  });

  // Check collision
  function checkCollision(player, collectible) {
    const playerCenterX = player.x + 20;
    const playerCenterY = player.y + 20;
    
    const itemCenterX = collectible.x + 20;
    const itemCenterY = collectible.y + 20;
    
    const distanceX = Math.abs(playerCenterX - itemCenterX);
    const distanceY = Math.abs(playerCenterY - itemCenterY);
    
    return distanceX < 20 && distanceY < 20;
  }

  socket.on('collectItem', (data) => {
    let player = gameState.players.find(player => player.id === data.playerId);
    let collectible = gameState.collectible;

    if(player && collectible && checkCollision(player, collectible)) {
      player.score += collectible.value;
      
      // Remove item
      gameState.collectible = null;
      
      // Create new collectible
      const newCollectible = {
        x: Math.random() * (640 - 40 - 10),
        y: Math.random() * (480 - 40 - 10),
        value: 1,
        id: collectibleCounter
      };
      gameState.collectible = newCollectible;
      collectibleCounter++;
      
      console.log(`player ${player.id} collected item ${collectible.id}, new score: ${player.score}`);
      
      // Broadcast to all
      io.emit('collectItem', {
        playerId: data.playerId,
        collectibleId: data.collectibleId,
        newCollectible: newCollectible,
        playerScore: player.score
      });
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    gameState.players = gameState.players.filter(p => p.id !== socket.id);
    
    // Broadcast to others
    socket.broadcast.emit('playerDisconnected', {
      playerId: socket.id
    });
  });
});

module.exports = app;

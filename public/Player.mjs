class Player {
  constructor({x, y, score, id}) {
    this.x = x;
    this.y = y;
    this.score = score;
    this.id = id;
  }

  movePlayer(dir, speed) {
    if (dir === 'left') {
      this.x -= speed;
    }
    if (dir === 'right') {
      this.x += speed;
    }
    if (dir === 'up') {
      this.y -= speed;
    }
    if (dir === 'down') {
      this.y += speed;
    }
  }

  collision(item) {
    const playerCenterX = this.x + 20;
    const playerCenterY = this.y + 20;
    
    const itemCenterX = item.x + 20;
    const itemCenterY = item.y + 20;
    
    const distanceX = Math.abs(playerCenterX - itemCenterX);
    const distanceY = Math.abs(playerCenterY - itemCenterY);
    
    return distanceX < 20 && distanceY < 20;
  }

  calculateRank(allPlayers) {
    const sortedPlayers = Array.from(allPlayers).sort((a, b) => b.score - a.score);
    const playerIndex = sortedPlayers.findIndex(player => player.id === this.id);
    const rank = playerIndex + 1;
    return `Rank: ${rank}/${allPlayers.length}`;
  }

}

export default Player;

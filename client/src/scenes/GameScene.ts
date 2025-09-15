import Phaser from 'phaser';
import { GameConnection } from '../network/GameConnection';
import { ConveyorBelt } from '../gameObjects/ConveyorBelt';
import { PlayerArea } from '../gameObjects/PlayerArea';
import { GameRoom, GamePhase, Player, Item } from '@shared';

export class GameScene extends Phaser.Scene {
  private connection!: GameConnection;
  private conveyorBelt!: ConveyorBelt;
  private playerAreas: PlayerArea[] = [];
  private gameRoom?: GameRoom;
  private isHost: boolean = false;
  private hasVoted: boolean = false;
  private hasScoredThisRound: boolean = false;
  
  constructor() {
    super({ key: 'GameScene' });
  }
  
  init(data: any) {
    this.connection = data.connection;
    this.isHost = data.isHost;
    
    // Set up connection listeners
    this.connection.onGameStateUpdate((room) => {
      this.updateGameState(room);
    });
  }
  
  create() {
    const { width, height } = this.cameras.main;
    
    // Background
    this.add.rectangle(width / 2, height / 2, width, height, 0x1a1a2e);
    
    // Create conveyor belt - centered vertically
    this.conveyorBelt = new ConveyorBelt(this, width / 2, height * 0.35);
    
    // Create player areas (4 slots) - better positioned below belt
    const playerY = height * 0.6; // 60% down the screen
    const playerAreaWidth = 150;
    const totalWidth = playerAreaWidth * 4;
    const playerSpacing = playerAreaWidth + 20; // Add some gap between players
    const startX = (width - (playerSpacing * 3)) / 2; // Center the group
    
    for (let i = 0; i < 4; i++) {
      const x = startX + (i * playerSpacing);
      const playerArea = new PlayerArea(this, x, playerY, i);
      this.playerAreas.push(playerArea);
    }
    
    // Voting buttons positioned with proper spacing from player areas
    const buttonY = height * 0.85; // 85% down the screen
    
    // Advance belt button
    const advanceButton = this.add.rectangle(width / 2 - 120, buttonY, 200, 60, 0x10b981)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.vote(true));
    
    this.add.text(width / 2 - 120, buttonY, 'Advance Belt', {
      fontSize: '20px',
      color: '#ffffff'
    }).setOrigin(0.5);
    
    // Stay put button
    const stayButton = this.add.rectangle(width / 2 + 120, buttonY, 200, 60, 0xef4444)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.vote(false));
    
    this.add.text(width / 2 + 120, buttonY, 'Stay Put', {
      fontSize: '20px',
      color: '#ffffff'
    }).setOrigin(0.5);
    
    // Start HUD scene
    this.scene.launch('HUDScene', { connection: this.connection });
    
    // Ready up once if not host
    if (!this.isHost) {
      // Use a flag to ensure we only ready up once
      setTimeout(() => {
        if (!this.connection.hasSetReady) {
          this.connection.setReady();
          this.connection.hasSetReady = true;
        }
      }, 1000);
    }
  }
  
  private vote(advance: boolean) {
    if (!this.hasVoted && this.gameRoom?.phase === GamePhase.VOTING) {
      this.hasVoted = true;
      this.connection.vote(advance);
      
      // Visual feedback - only move belt if voting to advance
      if (advance) {
        this.tweens.add({
          targets: this.conveyorBelt,
          x: '+=10',
          duration: 100,
          yoyo: true,
          ease: 'Power1'
        });
      }
    }
  }
  
  private updateGameState(room: GameRoom) {
    this.gameRoom = room;
    
    // Update conveyor belt
    if (room.conveyorBelt) {
      this.conveyorBelt.updateItems(room.conveyorBelt.items, room.conveyorBelt.currentPosition);
    }
    
    // Update player areas
    room.players.forEach((player, index) => {
      if (this.playerAreas[index]) {
        this.playerAreas[index].updatePlayer(player);
      }
    });
    
    // Handle phase changes
    switch (room.phase) {
      case GamePhase.VOTING:
        this.hasVoted = false;
        this.hasScoredThisRound = false; // Reset scoring flag for new round
        this.showPhaseText('Vote Now!');
        break;
      case GamePhase.RESOLVING:
        this.showPhaseText(`Belt advances ${room.votesToAdvance} spaces`);
        // Don't animate here - let the server handle positioning updates
        break;
      case GamePhase.SCORING:
        // Only handle scoring once per round to prevent double scoring
        if (!this.hasScoredThisRound) {
          this.hasScoredThisRound = true;
          this.handleScoringWithConsumption();
        }
        break;
      case GamePhase.REFILLING:
        // Handle belt refilling after consumption
        this.handleBeltRefill();
        break;
      case GamePhase.AUGMENT_SELECTION:
        this.showAugmentSelection();
        break;
      case GamePhase.GAME_OVER:
        this.showGameOver();
        break;
    }
  }
  
  private showPhaseText(text: string) {
    const { width, height } = this.cameras.main;
    // Position above the conveyor belt (belt is at 35%, so place at 15%)
    const phaseText = this.add.text(width / 2, height * 0.15, text, {
      fontSize: '48px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 4
    }).setOrigin(0.5);
    
    this.tweens.add({
      targets: phaseText,
      alpha: 0,
      duration: 2000,
      onComplete: () => phaseText.destroy()
    });
  }
  
  private handleScoring() {
    // Show scoring animations
    this.playerAreas.forEach((area, index) => {
      if (this.gameRoom && this.gameRoom.players[index]) {
        const player = this.gameRoom.players[index];
        const itemIndex = this.gameRoom.conveyorBelt.currentPosition + index;
        const item = this.gameRoom.conveyorBelt.items[itemIndex];
        
        if (item) {
          area.showScoreChange(item);
        }
      }
    });
  }
  
  private async handleScoringWithConsumption() {
    // Show scoring animations for all players
    this.playerAreas.forEach((area, index) => {
      if (this.gameRoom && this.gameRoom.players[index]) {
        const player = this.gameRoom.players[index];
        const itemIndex = this.gameRoom.conveyorBelt.currentPosition + index;
        const item = this.gameRoom.conveyorBelt.items[itemIndex];
        
        if (item) {
          area.showScoreChange(item);
        }
      }
    });
    
    // Consume items with animation
    const playerCount = this.gameRoom?.players.length || 0;
    if (playerCount > 0) {
      await this.conveyorBelt.consumeItems(playerCount);
    }
  }
  
  private async handleBeltRefill() {
    // Wait for server to provide updated belt state
    if (this.gameRoom?.conveyorBelt) {
      await this.conveyorBelt.refillBelt(
        this.gameRoom.conveyorBelt.items, 
        this.gameRoom.conveyorBelt.currentPosition
      );
    }
  }

  private showAugmentSelection() {
    // This would show augment selection UI
    this.showPhaseText('Choose an Augment!');
  }
  
  private showGameOver() {
    const { width, height } = this.cameras.main;
    
    // Find winner
    const winner = this.gameRoom?.players.reduce((prev, current) => 
      prev.score > current.score ? prev : current
    );
    
    this.add.text(width / 2, height / 2, `Game Over!\n${winner?.name} Wins!\nScore: ${winner?.score}`, {
      fontSize: '48px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 4,
      align: 'center'
    }).setOrigin(0.5);
  }
}
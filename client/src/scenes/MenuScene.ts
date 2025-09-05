import Phaser from 'phaser';
import { GameConnection } from '../network/GameConnection';

export class MenuScene extends Phaser.Scene {
  private connection!: GameConnection;
  private roomCodeInput!: HTMLInputElement;
  private nameInput!: HTMLInputElement;
  private dialogOpen: boolean = false;

  constructor() {
    super({ key: 'MenuScene' });
  }

  create() {
    const { width, height } = this.cameras.main;
    
    // Title
    this.add.text(width / 2, 100, 'Fruit Cahoots', {
      fontSize: '64px',
      color: '#ffffff',
      fontStyle: 'bold'
    }).setOrigin(0.5);
    
    // Create room button
    const createButton = this.add.rectangle(width / 2, 300, 300, 80, 0x4ade80)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => createButton.setFillStyle(0x22c55e))
      .on('pointerout', () => createButton.setFillStyle(0x4ade80))
      .on('pointerdown', () => this.createRoom());
    
    this.add.text(width / 2, 300, 'Create Room', {
      fontSize: '32px',
      color: '#ffffff'
    }).setOrigin(0.5);
    
    // Join room button
    const joinButton = this.add.rectangle(width / 2, 420, 300, 80, 0x3b82f6)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => joinButton.setFillStyle(0x2563eb))
      .on('pointerout', () => joinButton.setFillStyle(0x3b82f6))
      .on('pointerdown', () => this.showJoinDialog());
    
    this.add.text(width / 2, 420, 'Join Room', {
      fontSize: '32px',
      color: '#ffffff'
    }).setOrigin(0.5);
    
    // Instructions
    const instructions = [
      'Game Rules:',
      '1. Each player can vote to advance the conveyor belt',
      '2. Belt moves based on total votes',
      '3. Collect apples (+10), avoid bombs (-20)',
      '4. Special items provide bonuses',
      '5. Every 5 rounds, choose an augment'
    ];
    
    instructions.forEach((text, index) => {
      this.add.text(width / 2, 550 + index * 30, text, {
        fontSize: '18px',
        color: '#e5e7eb'
      }).setOrigin(0.5);
    });
  }
  
  private createRoom() {
    const playerName = this.getPlayerName();
    this.connection = new GameConnection();
    
    // Use a flag to ensure we only transition once
    let hasTransitioned = false;
    
    // Wait for room to be created before transitioning
    this.connection.onGameStateUpdate((room) => {
      if (!hasTransitioned) {
        hasTransitioned = true;
        console.log('Room created:', room.id);
        this.scene.start('GameScene', { connection: this.connection, isHost: true });
      }
    });
    
    this.connection.connect().then(() => {
      this.connection.createRoom(playerName);
    });
  }
  
  private showJoinDialog() {
    // Prevent multiple dialogs
    if (this.dialogOpen) {
      return;
    }
    this.dialogOpen = true;
    
    const overlay = document.createElement('div');
    overlay.id = 'join-dialog-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0,0,0,0.8);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 10000;
    `;
    
    const dialog = document.createElement('div');
    dialog.style.cssText = `
      background: white;
      padding: 30px;
      border-radius: 10px;
      text-align: center;
      position: relative;
      z-index: 10001;
    `;
    
    dialog.innerHTML = `
      <h2 style="margin-top: 0;">Join Room</h2>
      <input type="text" id="player-name" placeholder="Your Name" 
        style="padding: 10px; margin: 10px; width: 200px; border: 1px solid #ccc; border-radius: 4px;">
      <br>
      <input type="text" id="room-code" placeholder="Room Code" 
        style="padding: 10px; margin: 10px; width: 200px; border: 1px solid #ccc; border-radius: 4px; text-transform: uppercase;">
      <br>
      <button id="join-btn" 
        style="padding: 10px 20px; margin: 10px; background: #3b82f6; color: white; border: none; border-radius: 5px; cursor: pointer;">
        Join
      </button>
      <button id="cancel-btn" 
        style="padding: 10px 20px; margin: 10px; background: #6b7280; color: white; border: none; border-radius: 5px; cursor: pointer;">
        Cancel
      </button>
    `;
    
    // Prevent clicks on dialog from propagating to overlay
    dialog.addEventListener('click', (e) => {
      e.stopPropagation();
    });
    
    // Close dialog when clicking on overlay (outside dialog)
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        this.closeJoinDialog(overlay);
      }
    });
    
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    
    // Focus on name input
    setTimeout(() => {
      const nameInput = document.getElementById('player-name') as HTMLInputElement;
      nameInput?.focus();
    }, 100);
    
    // Set up event listeners
    const joinBtn = document.getElementById('join-btn');
    const cancelBtn = document.getElementById('cancel-btn');
    const nameInput = document.getElementById('player-name') as HTMLInputElement;
    const codeInput = document.getElementById('room-code') as HTMLInputElement;
    
    const handleJoin = () => {
      const name = nameInput?.value?.trim();
      const code = codeInput?.value?.trim()?.toUpperCase();
      if (name && code) {
        this.joinRoom(name, code);
        this.closeJoinDialog(overlay);
      } else {
        alert('Please enter both your name and room code');
      }
    };
    
    const handleCancel = () => {
      this.closeJoinDialog(overlay);
    };
    
    // Add keyboard support (Enter to join, Escape to cancel)
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleJoin();
      } else if (e.key === 'Escape') {
        handleCancel();
      }
    };
    
    joinBtn?.addEventListener('click', handleJoin);
    cancelBtn?.addEventListener('click', handleCancel);
    nameInput?.addEventListener('keydown', handleKeyPress);
    codeInput?.addEventListener('keydown', handleKeyPress);
  }
  
  private closeJoinDialog(overlay: HTMLElement) {
    // Clean up and remove overlay
    if (overlay && overlay.parentNode) {
      overlay.parentNode.removeChild(overlay);
    }
    this.dialogOpen = false;
  }
  
  private joinRoom(playerName: string, roomCode: string) {
    this.connection = new GameConnection();
    
    // Use a flag to ensure we only transition once
    let hasTransitioned = false;
    
    // Wait for room join confirmation before transitioning
    this.connection.onGameStateUpdate((room) => {
      if (!hasTransitioned) {
        hasTransitioned = true;
        console.log('Joined room:', room.id);
        this.scene.start('GameScene', { connection: this.connection, isHost: false });
      }
    });
    
    this.connection.connect().then(() => {
      this.connection.joinRoom(roomCode, playerName);
    }).catch((error) => {
      console.error('Failed to connect:', error);
      alert('Failed to connect to server. Please try again.');
    });
  }
  
  private getPlayerName(): string {
    return `Player${Math.floor(Math.random() * 1000)}`;
  }
}
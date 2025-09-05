import Phaser from 'phaser';
import { GameConnection } from '../network/GameConnection';
import { GameRoom } from '@shared';

export class HUDScene extends Phaser.Scene {
  private connection!: GameConnection;
  private roomCodeText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;
  private phaseText!: Phaser.GameObjects.Text;
  
  constructor() {
    super({ key: 'HUDScene' });
  }
  
  init(data: any) {
    this.connection = data.connection;
  }
  
  create() {
    // Room code display
    this.roomCodeText = this.add.text(20, 20, 'Room: ----', {
      fontSize: '24px',
      color: '#ffffff',
      backgroundColor: 'rgba(0,0,0,0.5)',
      padding: { x: 10, y: 5 }
    });
    
    // Round display
    this.roundText = this.add.text(20, 60, 'Round: 1', {
      fontSize: '20px',
      color: '#ffffff',
      backgroundColor: 'rgba(0,0,0,0.5)',
      padding: { x: 10, y: 5 }
    });
    
    // Phase display
    this.phaseText = this.add.text(20, 100, 'Phase: Waiting', {
      fontSize: '20px',
      color: '#ffffff',
      backgroundColor: 'rgba(0,0,0,0.5)',
      padding: { x: 10, y: 5 }
    });
    
    // Listen for updates
    this.connection.onGameStateUpdate((room) => {
      this.updateHUD(room);
    });
  }
  
  private updateHUD(room: GameRoom) {
    this.roomCodeText.setText(`Room: ${room.id}`);
    this.roundText.setText(`Round: ${room.currentRound}`);
    this.phaseText.setText(`Phase: ${room.phase}`);
  }
}
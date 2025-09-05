import Phaser from 'phaser';
import { Player, Item, ItemType } from '@shared';

export class PlayerArea extends Phaser.GameObjects.Container {
  private playerIndex: number;
  private avatar: Phaser.GameObjects.Image;
  private nameText: Phaser.GameObjects.Text;
  private scoreText: Phaser.GameObjects.Text;
  private readyIndicator: Phaser.GameObjects.Graphics;
  private currentPlayer?: Player;
  
  constructor(scene: Phaser.Scene, x: number, y: number, index: number) {
    super(scene, x, y);
    scene.add.existing(this);
    
    this.playerIndex = index;
    
    // Background
    const bg = scene.add.rectangle(0, 0, 150, 180, 0x374151, 0.8);
    bg.setStrokeStyle(2, 0x6b7280);
    this.add(bg);
    
    // Avatar
    this.avatar = scene.add.image(0, -40, `player${index + 1}`);
    this.avatar.setScale(0.8);
    this.add(this.avatar);
    
    // Name
    this.nameText = scene.add.text(0, 20, 'Empty', {
      fontSize: '18px',
      color: '#e5e7eb'
    }).setOrigin(0.5);
    this.add(this.nameText);
    
    // Score
    this.scoreText = scene.add.text(0, 50, 'Score: 0', {
      fontSize: '20px',
      color: '#ffffff',
      fontStyle: 'bold'
    }).setOrigin(0.5);
    this.add(this.scoreText);
    
    // Ready indicator
    this.readyIndicator = scene.add.graphics();
    this.readyIndicator.fillStyle(0x10b981, 1);
    this.readyIndicator.fillCircle(60, -60, 8);
    this.readyIndicator.setVisible(false);
    this.add(this.readyIndicator);
  }
  
  updatePlayer(player: Player) {
    this.currentPlayer = player;
    
    // Check if text objects exist before updating
    if (this.nameText && !this.nameText.destroyed) {
      this.nameText.setText(player.name);
    }
    
    if (this.scoreText && !this.scoreText.destroyed) {
      this.scoreText.setText(`Score: ${player.score}`);
    }
    
    if (this.readyIndicator) {
      this.readyIndicator.setVisible(player.isReady);
    }
    
    // Show vote indicator
    if (player.hasVoted) {
      this.scene.tweens.add({
        targets: this.avatar,
        scaleX: 1.1,
        scaleY: 1.1,
        duration: 200,
        yoyo: true
      });
    }
  }
  
  showScoreChange(item: Item) {
    let change = item.value;
    let color = '#ffffff';
    
    switch (item.type) {
      case ItemType.APPLE:
        color = '#4ade80';
        break;
      case ItemType.BOMB:
        color = '#ef4444';
        break;
      case ItemType.COIN:
        color = '#fbbf24';
        break;
      case ItemType.MULTIPLIER:
        if (this.currentPlayer) {
          change = this.currentPlayer.score * (item.value - 1);
        }
        color = '#a855f7';
        break;
      case ItemType.SHIELD:
        color = '#3b82f6';
        break;
    }
    
    const changeText = this.scene.add.text(0, -80, `${change > 0 ? '+' : ''}${change}`, {
      fontSize: '28px',
      color: color,
      stroke: '#000000',
      strokeThickness: 3,
      fontStyle: 'bold'
    }).setOrigin(0.5);
    
    this.add(changeText);
    
    this.scene.tweens.add({
      targets: changeText,
      y: -120,
      alpha: 0,
      duration: 1500,
      ease: 'Power2',
      onComplete: () => changeText.destroy()
    });
  }
}
import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    this.load.setBaseURL('/assets/');
    
    // Load sprites programmatically (we'll create simple shapes for now)
    this.createAssets();
  }

  create() {
    this.scene.start('MenuScene');
  }

  private createAssets() {
    // Create simple colored rectangles for items
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });
    
    // Apple - Green circle
    graphics.fillStyle(0x4ade80, 1);
    graphics.fillCircle(32, 32, 30);
    graphics.generateTexture('apple', 64, 64);
    graphics.clear();
    
    // Bomb - Black circle with red center
    graphics.fillStyle(0x1f2937, 1);
    graphics.fillCircle(32, 32, 30);
    graphics.fillStyle(0xef4444, 1);
    graphics.fillCircle(32, 32, 15);
    graphics.generateTexture('bomb', 64, 64);
    graphics.clear();
    
    // Coin - Yellow circle
    graphics.fillStyle(0xfbbf24, 1);
    graphics.fillCircle(32, 32, 25);
    graphics.fillStyle(0xf59e0b, 1);
    graphics.fillCircle(32, 32, 20);
    graphics.generateTexture('coin', 64, 64);
    graphics.clear();
    
    // Shield - Blue rounded rectangle
    graphics.fillStyle(0x3b82f6, 1);
    graphics.fillRoundedRect(8, 8, 48, 48, 8);
    graphics.generateTexture('shield', 64, 64);
    graphics.clear();
    
    // Multiplier - Purple star shape
    graphics.fillStyle(0xa855f7, 1);
    graphics.fillCircle(32, 32, 25);
    graphics.fillStyle(0x9333ea, 1);
    this.drawStar(graphics, 32, 32, 5, 20, 10);
    graphics.generateTexture('multiplier', 64, 64);
    graphics.clear();
    
    // Conveyor belt segment
    graphics.fillStyle(0x6b7280, 1);
    graphics.fillRect(0, 0, 100, 120);
    graphics.fillStyle(0x4b5563, 1);
    graphics.fillRect(0, 10, 100, 5);
    graphics.fillRect(0, 30, 100, 5);
    graphics.fillRect(0, 50, 100, 5);
    graphics.fillRect(0, 70, 100, 5);
    graphics.fillRect(0, 90, 100, 5);
    graphics.fillRect(0, 110, 100, 5);
    graphics.generateTexture('belt-segment', 100, 120);
    graphics.clear();
    
    // Player avatars (simple colored squares for now)
    const colors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b];
    colors.forEach((color, index) => {
      graphics.fillStyle(color, 1);
      graphics.fillRoundedRect(4, 4, 56, 56, 8);
      graphics.generateTexture(`player${index + 1}`, 64, 64);
      graphics.clear();
    });
    
    graphics.destroy();
  }
  
  private drawStar(graphics: Phaser.GameObjects.Graphics, cx: number, cy: number, spikes: number, outerRadius: number, innerRadius: number) {
    let rot = Math.PI / 2 * 3;
    const step = Math.PI / spikes;
    const path = [];
    
    for (let i = 0; i < spikes * 2; i++) {
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      const x = cx + Math.cos(rot) * radius;
      const y = cy + Math.sin(rot) * radius;
      path.push(new Phaser.Geom.Point(x, y));
      rot += step;
    }
    
    graphics.fillPoints(path, true);
  }
}
import Phaser from 'phaser';
import { Item, ItemType } from '@fruit-cahoots/shared';

export class ConveyorBelt extends Phaser.GameObjects.Container {
  // Constants
  private static readonly SEGMENT_WIDTH = 100;
  private static readonly BELT_SEGMENTS_COUNT = 11; // -5 to +5
  private static readonly MAX_PLAYERS = 4;
  private static readonly VISIBLE_ITEMS_BEHIND = 2;
  private static readonly VISIBLE_ITEMS_AHEAD = 8;
  private static readonly BELT_ANIMATION_DURATION = 1000;
  private static readonly CONSUMPTION_ANIMATION_DURATION = 500;
  private static readonly REFILL_ANIMATION_DURATION = 800;

  // Visual elements
  private beltSegments: Phaser.GameObjects.Image[] = [];
  private items: (Phaser.GameObjects.Container | Phaser.GameObjects.Image)[] = [];
  private itemData: Item[] = [];
  private playerZones: Phaser.GameObjects.Rectangle[] = [];
  private zoneLabels: Phaser.GameObjects.Text[] = [];
  
  // State management
  private lastCurrentPosition: number = 0;
  private consumedIndices: number[] = [];
  private isRefilling: boolean = false;
  
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    scene.add.existing(this);
    
    this.createBeltVisual();
    this.createPlayerZones();
  }

  private createBeltVisual() {
    const segmentStart = -5;
    const segmentEnd = 6;
    
    for (let i = segmentStart; i < segmentEnd; i++) {
      const segment = this.scene.add.image(i * ConveyorBelt.SEGMENT_WIDTH, 0, 'belt-segment');
      this.beltSegments.push(segment);
      this.add(segment);
    }
  }

  private createPlayerZones() {
    // Center the player zones on the belt
    const zoneSpacing = ConveyorBelt.SEGMENT_WIDTH;
    const totalWidth = zoneSpacing * (ConveyorBelt.MAX_PLAYERS - 1);
    const startX = -totalWidth / 2;
    
    for (let i = 0; i < ConveyorBelt.MAX_PLAYERS; i++) {
      const x = startX + (i * zoneSpacing);
      
      // Player zone background - make them more visible
      const zone = this.scene.add.rectangle(x, 0, 95, 95, 0x4ade80, 0.15);
      zone.setStrokeStyle(3, 0x4ade80, 0.5);
      this.playerZones.push(zone);
      this.add(zone);
      
      // Player label - positioned above the zone
      const label = this.scene.add.text(x, -70, `P${i + 1}`, {
        fontSize: '16px',
        color: '#4ade80',
        fontStyle: 'bold'
      }).setOrigin(0.5);
      this.zoneLabels.push(label);
      this.add(label);
    }
  }
  
  updateItems(items: Item[], currentPosition: number, skipAnimation: boolean = false) {
    // Check if position changed to animate
    const positionDiff = currentPosition - this.lastCurrentPosition;
    
    if (positionDiff !== 0 && this.items.length > 0 && !skipAnimation && !this.isRefilling) {
      // Animate existing items first (normal belt advancement)
      this.scene.tweens.add({
        targets: this.items,
        x: `-=${positionDiff * ConveyorBelt.SEGMENT_WIDTH}`,
        duration: ConveyorBelt.BELT_ANIMATION_DURATION,
        ease: 'Power2',
        onComplete: () => {
          // After animation, update to new positions
          this.rebuildItems(items, currentPosition);
        }
      });
    } else if (this.isRefilling) {
      // Special refill animation - slide in new items from the right
      this.rebuildItems(items, currentPosition);
      this.animateRefillSlide();
    } else {
      // No animation needed, just rebuild
      this.rebuildItems(items, currentPosition);
    }
    
    this.lastCurrentPosition = currentPosition;
  }
  
  consumeItems(playerCount: number): Promise<void> {
    return new Promise((resolve) => {
      const itemsToConsume: Phaser.GameObjects.Container[] = [];
      
      // Find items that are positioned in player zones
      // Player zones are at relative positions 0, 1, 2, 3 from currentPosition
      this.items.forEach((item, visualIndex) => {
        if (item instanceof Phaser.GameObjects.Container) {
          // Calculate what relative position this visual item represents
          // based on its position in the items array and the current belt state
          const { visibleStart } = this.calculateVisibleRange(this.itemData, this.lastCurrentPosition);
          const actualItemIndex = visibleStart + visualIndex;
          const relativePos = actualItemIndex - this.lastCurrentPosition;
          
          // If this item is in a player zone (relative position 0-3) and within player count
          if (relativePos >= 0 && relativePos < playerCount) {
            itemsToConsume.push(item);
            this.consumedIndices.push(actualItemIndex);
          }
        }
      });
      
      // Animate consumption (scale down and fade out)
      if (itemsToConsume.length > 0) {
        this.scene.tweens.add({
          targets: itemsToConsume,
          scaleX: 0,
          scaleY: 0,
          alpha: 0,
          duration: ConveyorBelt.CONSUMPTION_ANIMATION_DURATION,
          ease: 'Back.easeIn',
          onComplete: () => {
            // Remove consumed items
            itemsToConsume.forEach(item => {
              const index = this.items.indexOf(item);
              if (index > -1) {
                this.items.splice(index, 1);
              }
              item.destroy();
            });
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }
  
  refillBelt(items: Item[], newPosition: number): Promise<void> {
    return new Promise((resolve) => {
      // Clear consumed indices as they're being refilled
      this.consumedIndices = [];
      
      // Instead of rebuilding here, let updateItems handle the belt state
      // We'll just set a flag to trigger the slide animation
      this.isRefilling = true;
      
      // Update items with the slide animation
      this.updateItems(items, newPosition, false);
      
      // Reset the flag after animation
      setTimeout(() => {
        this.isRefilling = false;
        resolve();
      }, ConveyorBelt.REFILL_ANIMATION_DURATION);
    });
  }

  private clearExistingItems() {
    this.items.forEach(item => item.destroy());
    this.items = [];
  }

  private calculateVisibleRange(items: Item[], currentPosition: number) {
    const visibleStart = Math.max(0, currentPosition - ConveyorBelt.VISIBLE_ITEMS_BEHIND);
    const visibleEnd = Math.min(items.length, currentPosition + ConveyorBelt.VISIBLE_ITEMS_AHEAD);
    return { visibleStart, visibleEnd };
  }
  
  private rebuildItems(items: Item[], currentPosition: number) {
    this.clearExistingItems();
    this.itemData = items;
    
    const { visibleStart, visibleEnd } = this.calculateVisibleRange(items, currentPosition);
    
    // Center the items to align with player zones
    const zoneSpacing = ConveyorBelt.SEGMENT_WIDTH;
    const centerOffset = -zoneSpacing * 1.5; // Center around the 4 player zones
    
    for (let i = visibleStart; i < visibleEnd; i++) {
      const item = items[i];
      const relativePos = i - currentPosition;
      const x = centerOffset + (relativePos * ConveyorBelt.SEGMENT_WIDTH);
      
      // Create a container for item + text so they move together
      const itemContainer = this.scene.add.container(x, 0);
      
      const texture = this.getTextureForItem(item.type);
      const itemSprite = this.scene.add.image(0, 0, texture);
      itemSprite.setScale(0.8);
      itemContainer.add(itemSprite);
      
      // Add value text to the same container
      const valueColor = item.value > 0 ? '#4ade80' : '#ef4444';
      const valueText = this.scene.add.text(0, 40, `${item.value > 0 ? '+' : ''}${item.value}`, {
        fontSize: '16px',
        color: valueColor,
        stroke: '#000000',
        strokeThickness: 2
      }).setOrigin(0.5);
      itemContainer.add(valueText);
      
      this.items.push(itemContainer);
      this.add(itemContainer);
    }
  }
  
  private animateRefillSlide() {
    // Find items in player zones and animate them sliding in from the right
    const itemsToAnimate: Phaser.GameObjects.Container[] = [];
    
    this.items.forEach((item, visualIndex) => {
      if (item instanceof Phaser.GameObjects.Container) {
        const { visibleStart } = this.calculateVisibleRange(this.itemData, this.lastCurrentPosition);
        const actualItemIndex = visibleStart + visualIndex;
        const relativePos = actualItemIndex - this.lastCurrentPosition;
        
        // Only animate items in player zones (0-3)
        if (relativePos >= 0 && relativePos < 4) {
          itemsToAnimate.push(item);
          // Start them offset to the right
          item.x += ConveyorBelt.SEGMENT_WIDTH * 2;
        }
      }
    });
    
    // Animate sliding into position
    if (itemsToAnimate.length > 0) {
      this.scene.tweens.add({
        targets: itemsToAnimate,
        x: `-=${ConveyorBelt.SEGMENT_WIDTH * 2}`,
        duration: ConveyorBelt.REFILL_ANIMATION_DURATION,
        ease: 'Power2.easeOut'
      });
    }
  }
  
  private getTextureForItem(type: ItemType): string {
    switch (type) {
      case ItemType.APPLE:
        return 'apple';
      case ItemType.BOMB:
        return 'bomb';
      case ItemType.COIN:
        return 'coin';
      case ItemType.SHIELD:
        return 'shield';
      case ItemType.MULTIPLIER:
        return 'multiplier';
      default:
        return 'apple';
    }
  }
}
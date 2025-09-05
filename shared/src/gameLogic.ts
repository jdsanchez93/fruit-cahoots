import { Item, ItemType, ConveyorBelt, Player, GameRoom, GamePhase } from './types';

export function generateItem(): Item {
  const types = [
    { type: ItemType.APPLE, weight: 40, value: 10 },
    { type: ItemType.BOMB, weight: 30, value: -20 },
    { type: ItemType.COIN, weight: 15, value: 25 },
    { type: ItemType.SHIELD, weight: 10, value: 0 },
    { type: ItemType.MULTIPLIER, weight: 5, value: 2 }
  ];
  
  const totalWeight = types.reduce((sum, t) => sum + t.weight, 0);
  let random = Math.random() * totalWeight;
  
  for (const itemType of types) {
    random -= itemType.weight;
    if (random <= 0) {
      return {
        id: Math.random().toString(36).substr(2, 9),
        type: itemType.type,
        value: itemType.value
      };
    }
  }
  
  return {
    id: Math.random().toString(36).substr(2, 9),
    type: ItemType.APPLE,
    value: 10
  };
}

export function initializeConveyorBelt(length: number = 20): ConveyorBelt {
  const items: Item[] = [];
  for (let i = 0; i < length; i++) {
    items.push(generateItem());
  }
  
  return {
    items,
    currentPosition: 0
  };
}

export function advanceConveyorBelt(belt: ConveyorBelt, steps: number): ConveyorBelt {
  const newPosition = Math.min(belt.currentPosition + steps, belt.items.length - 4);
  
  const newBelt = {
    ...belt,
    currentPosition: newPosition
  };
  
  if (newPosition > belt.items.length - 10) {
    for (let i = 0; i < 10; i++) {
      newBelt.items.push(generateItem());
    }
  }
  
  return newBelt;
}

export function calculateScore(player: Player, item: Item): number {
  let scoreChange = item.value;
  
  if (item.type === ItemType.MULTIPLIER) {
    scoreChange = player.score * (item.value - 1);
  }
  
  return player.score + scoreChange;
}

export function isRoomReady(room: GameRoom): boolean {
  return room.players.length >= 2 && 
         room.players.every(p => p.isReady) &&
         room.phase === GamePhase.WAITING;
}

export function isVotingComplete(room: GameRoom): boolean {
  return room.players.every(p => p.hasVoted);
}

export function shouldShowAugmentSelection(round: number): boolean {
  return round % 5 === 0 && round > 0;
}
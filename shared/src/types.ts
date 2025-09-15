export enum ItemType {
  APPLE = 'APPLE',
  BOMB = 'BOMB',
  COIN = 'COIN',
  SHIELD = 'SHIELD',
  MULTIPLIER = 'MULTIPLIER'
}

export interface Item {
  id: string;
  type: ItemType;
  value: number;
}

export interface ConveyorBelt {
  items: Item[];
  currentPosition: number;
}

export enum AugmentType {
  DOUBLE_ADVANCE = 'DOUBLE_ADVANCE',
  REVERSE_BELT = 'REVERSE_BELT',
  ITEM_SWAP = 'ITEM_SWAP',
  SHIELD_GENERATOR = 'SHIELD_GENERATOR',
  PEEK_AHEAD = 'PEEK_AHEAD'
}

export interface Augment {
  id: string;
  type: AugmentType;
  name: string;
  description: string;
  uses: number;
}

export interface Player {
  id: string;
  name: string;
  score: number;
  augments: Augment[];
  isReady: boolean;
  hasVoted: boolean;
}

export interface GameRoom {
  id: string;
  players: Player[];
  conveyorBelt: ConveyorBelt;
  currentRound: number;
  phase: GamePhase;
  votesToAdvance: number;
  maxPlayers: number;
  createdAt: number;
}

export enum GamePhase {
  WAITING = 'WAITING',
  VOTING = 'VOTING',
  RESOLVING = 'RESOLVING',
  SCORING = 'SCORING',
  REFILLING = 'REFILLING',
  AUGMENT_SELECTION = 'AUGMENT_SELECTION',
  GAME_OVER = 'GAME_OVER'
}

export enum MessageType {
  JOIN_ROOM = 'JOIN_ROOM',
  LEAVE_ROOM = 'LEAVE_ROOM',
  PLAYER_READY = 'PLAYER_READY',
  VOTE_ADVANCE = 'VOTE_ADVANCE',
  USE_AUGMENT = 'USE_AUGMENT',
  SELECT_AUGMENT = 'SELECT_AUGMENT',
  GAME_STATE_UPDATE = 'GAME_STATE_UPDATE',
  ERROR = 'ERROR'
}

export interface GameMessage {
  type: MessageType;
  playerId?: string;
  roomId?: string;
  data?: any;
  sequenceNumber?: number;
  timestamp?: number;
}
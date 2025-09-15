import { 
  GameRoom, 
  GamePhase, 
  Player, 
  GameMessage, 
  MessageType,
  initializeConveyorBelt,
  advanceConveyorBelt,
  consumeAndRefillBelt,
  calculateScore,
  isRoomReady,
  isVotingComplete,
  shouldShowAugmentSelection
} from '@fruit-cahoots/shared';

type BroadcastCallback = (room: GameRoom) => void;

export class GameRoomManager {
  // Constants
  private static readonly VOTING_TIMER_DURATION = 15000; // 15 seconds
  private static readonly AUGMENT_SELECTION_TIMER_DURATION = 20000; // 20 seconds
  private static readonly BELT_ADVANCE_DELAY = 1000;
  private static readonly SCORING_DISPLAY_DURATION = 1500; // Shorter delay before refill
  private static readonly REFILL_DISPLAY_DURATION = 1000; // Time for refill animation
  private static readonly MAX_ROUNDS = 20;
  private static readonly ROOM_CODE_LENGTH = 6;

  // Data storage
  private rooms: Map<string, GameRoom> = new Map();
  private playerToRoom: Map<string, string> = new Map();
  private connectionToPlayer: Map<string, string> = new Map();
  private sequenceNumbers: Map<string, number> = new Map(); // roomId -> sequence number
  
  createRoom(playerId: string, playerName: string): GameRoom {
    const roomId = this.generateRoomCode();
    const player: Player = {
      id: playerId,
      name: playerName,
      score: 0,
      augments: [],
      isReady: true,
      hasVoted: false
    };
    
    const room: GameRoom = {
      id: roomId,
      players: [player],
      conveyorBelt: initializeConveyorBelt(),
      currentRound: 1,
      phase: GamePhase.WAITING,
      votesToAdvance: 0,
      maxPlayers: 4,
      createdAt: Date.now()
    };
    
    this.rooms.set(roomId, room);
    this.playerToRoom.set(playerId, roomId);
    this.sequenceNumbers.set(roomId, 0); // Initialize sequence counter
    
    return room;
  }
  
  joinRoom(roomId: string, playerId: string, playerName: string): GameRoom | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    
    if (room.players.length >= room.maxPlayers) return null;
    
    // Check if player is already in room (reconnecting)
    const existingPlayer = room.players.find(p => p.id === playerId);
    if (existingPlayer) {
      return room;
    }
    
    const player: Player = {
      id: playerId,
      name: playerName,
      score: 0,
      augments: [],
      isReady: false,
      hasVoted: false
    };
    
    room.players.push(player);
    this.playerToRoom.set(playerId, roomId);
    
    return room;
  }
  
  setPlayerReady(playerId: string, broadcastCallback?: BroadcastCallback): GameRoom | null {
    const roomId = this.playerToRoom.get(playerId);
    if (!roomId) return null;
    
    const room = this.rooms.get(roomId);
    if (!room) return null;
    
    const player = room.players.find(p => p.id === playerId);
    if (!player) return null;
    
    player.isReady = true;
    
    // Always broadcast state update after player ready
    if (broadcastCallback) {
      broadcastCallback(room);
    }
    
    // Check if all players are ready and start game
    if (isRoomReady(room)) {
      // Use setTimeout to ensure the ready state is broadcasted first
      setTimeout(() => {
        this.startVotingPhase(room, broadcastCallback);
      }, 100);
    }
    
    return room;
  }
  
  playerVote(playerId: string, advance: boolean, broadcastCallback?: BroadcastCallback): GameRoom | null {
    const roomId = this.playerToRoom.get(playerId);
    if (!roomId) return null;
    
    const room = this.rooms.get(roomId);
    if (!room || room.phase !== GamePhase.VOTING) return null;
    
    const player = room.players.find(p => p.id === playerId);
    if (!player || player.hasVoted) return null;
    
    player.hasVoted = true;
    if (advance) {
      room.votesToAdvance++;
    }
    
    // Check if all players have voted
    if (isVotingComplete(room)) {
      this.resolveVoting(room, broadcastCallback);
    }
    
    return room;
  }
  
  private startVotingPhase(room: GameRoom, broadcastCallback?: BroadcastCallback) {
    room.phase = GamePhase.VOTING;
    room.votesToAdvance = 0;
    room.players.forEach(p => p.hasVoted = false);
    
    // Broadcast the voting phase
    if (broadcastCallback) {
      broadcastCallback(room);
    }
    
    // Set timer for voting phase
    setTimeout(() => {
      if (room.phase === GamePhase.VOTING) {
        this.resolveVoting(room, broadcastCallback);
      }
    }, GameRoomManager.VOTING_TIMER_DURATION);
  }
  
  private resolveVoting(room: GameRoom, broadcastCallback?: BroadcastCallback) {
    room.phase = GamePhase.RESOLVING;
    
    // Store the votes count for animation, but don't update belt data yet
    const votesToAdvance = room.votesToAdvance;
    
    // Broadcast the resolving phase with vote count for animation
    if (broadcastCallback) {
      broadcastCallback(room);
    }
    
    // Advance the conveyor belt data after animation time
    setTimeout(() => {
      room.conveyorBelt = advanceConveyorBelt(room.conveyorBelt, votesToAdvance);
      if (broadcastCallback) {
        broadcastCallback(room);
      }
    }, GameRoomManager.BELT_ADVANCE_DELAY);
    
    // Move to scoring after belt update
    setTimeout(() => {
      this.startScoringPhase(room, broadcastCallback);
    }, GameRoomManager.SCORING_DISPLAY_DURATION);
  }
  
  private startScoringPhase(room: GameRoom, broadcastCallback?: BroadcastCallback) {
    room.phase = GamePhase.SCORING;
    
    // Calculate scores for each player
    room.players.forEach((player, index) => {
      const itemIndex = room.conveyorBelt.currentPosition + index;
      const item = room.conveyorBelt.items[itemIndex];
      
      if (item) {
        player.score = calculateScore(player, item);
      }
    });
    
    // Broadcast the scoring phase
    if (broadcastCallback) {
      broadcastCallback(room);
    }
    
    // After scoring animation, move to refilling phase
    setTimeout(() => {
      this.startRefillingPhase(room, broadcastCallback);
    }, GameRoomManager.SCORING_DISPLAY_DURATION);
  }
  
  private startRefillingPhase(room: GameRoom, broadcastCallback?: BroadcastCallback) {
    room.phase = GamePhase.REFILLING;
    
    // Consume items and refill the belt
    room.conveyorBelt = consumeAndRefillBelt(room.conveyorBelt, room.players.length);
    
    // Broadcast the refilling phase with updated belt
    if (broadcastCallback) {
      broadcastCallback(room);
    }
    
    // After refill animation, move to next round
    setTimeout(() => {
      room.currentRound++;
      
      if (shouldShowAugmentSelection(room.currentRound)) {
        this.startAugmentSelection(room, broadcastCallback);
      } else if (room.currentRound > GameRoomManager.MAX_ROUNDS) {
        room.phase = GamePhase.GAME_OVER;
        if (broadcastCallback) {
          broadcastCallback(room);
        }
      } else {
        this.startVotingPhase(room, broadcastCallback);
      }
    }, GameRoomManager.REFILL_DISPLAY_DURATION);
  }
  
  private startAugmentSelection(room: GameRoom, broadcastCallback?: BroadcastCallback) {
    room.phase = GamePhase.AUGMENT_SELECTION;
    
    // TODO: Generate augment choices for each player
    
    // Broadcast the augment selection phase
    if (broadcastCallback) {
      broadcastCallback(room);
    }
    
    // Set timer for augment selection
    setTimeout(() => {
      if (room.phase === GamePhase.AUGMENT_SELECTION) {
        this.startVotingPhase(room, broadcastCallback);
      }
    }, GameRoomManager.AUGMENT_SELECTION_TIMER_DURATION);
  }
  
  getRoom(roomId: string): GameRoom | undefined {
    return this.rooms.get(roomId);
  }
  
  getRoomForPlayer(playerId: string): GameRoom | null {
    const roomId = this.playerToRoom.get(playerId);
    if (!roomId) return null;
    
    return this.rooms.get(roomId) || null;
  }
  
  removePlayer(playerId: string): GameRoom | null {
    const roomId = this.playerToRoom.get(playerId);
    if (!roomId) return null;
    
    const room = this.rooms.get(roomId);
    if (!room) return null;
    
    room.players = room.players.filter(p => p.id !== playerId);
    this.playerToRoom.delete(playerId);
    
    // Delete room if empty
    if (room.players.length === 0) {
      this.rooms.delete(roomId);
      this.sequenceNumbers.delete(roomId);
      return null;
    }
    
    return room;
  }
  
  setConnectionMapping(connectionId: string, playerId: string) {
    this.connectionToPlayer.set(connectionId, playerId);
  }
  
  getPlayerByConnection(connectionId: string): string | undefined {
    return this.connectionToPlayer.get(connectionId);
  }

  getConnectionByPlayer(playerId: string): string | undefined {
    for (const [connectionId, pId] of this.connectionToPlayer.entries()) {
      if (pId === playerId) {
        return connectionId;
      }
    }
    return undefined;
  }

  getNextSequenceNumber(roomId: string): number {
    const current = this.sequenceNumbers.get(roomId) || 0;
    const next = current + 1;
    this.sequenceNumbers.set(roomId, next);
    return next;
  }
  
  removeConnection(connectionId: string) {
    const playerId = this.connectionToPlayer.get(connectionId);
    if (playerId) {
      this.connectionToPlayer.delete(connectionId);
      // Note: We don't remove the player from the room immediately
      // to allow for reconnection
    }
  }
  
  private generateRoomCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < GameRoomManager.ROOM_CODE_LENGTH; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }
}
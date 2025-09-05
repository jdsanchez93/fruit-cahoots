import { GameRoom, GameMessage, MessageType } from '@shared';

export class GameConnection {
  private ws?: WebSocket;
  private roomId?: string;
  private playerId?: string;
  private playerName?: string;
  private gameStateCallbacks: ((room: GameRoom) => void)[] = [];
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  public hasSetReady = false;
  
  // Message sequencing and reconciliation
  private lastSequenceNumber = 0;
  private pendingMessages: GameMessage[] = [];
  private currentGameState?: GameRoom;
  
  // Connection health monitoring
  private heartbeatInterval?: number;
  private lastHeartbeat = 0;
  private connectionQuality = 'good'; // good, degraded, poor
  
  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      // For development, use local WebSocket server
      // For production, this will be replaced with AWS API Gateway WebSocket URL
      const wsUrl = import.meta.env.PROD 
        ? `wss://${import.meta.env.VITE_WS_ENDPOINT}` 
        : 'ws://localhost:8080';
      
      this.ws = new WebSocket(wsUrl);
      
      this.ws.onopen = () => {
        console.log('Connected to game server');
        this.reconnectAttempts = 0;
        // Only start heartbeat in production (AWS environment)
        if (import.meta.env.PROD) {
          this.startHeartbeat();
        }
        resolve();
      };
      
      this.ws.onmessage = (event) => {
        this.lastHeartbeat = Date.now(); // Update heartbeat on any message
        this.handleMessage(JSON.parse(event.data));
      };
      
      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        reject(error);
      };
      
      this.ws.onclose = () => {
        console.log('Disconnected from game server');
        this.handleDisconnect();
      };
    });
  }
  
  private handleDisconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`Attempting to reconnect... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      setTimeout(() => {
        this.connect().then(() => {
          if (this.roomId && this.playerId && this.playerName) {
            // Rejoin room after reconnection
            this.sendMessage({
              type: MessageType.JOIN_ROOM,
              roomId: this.roomId,
              playerId: this.playerId,
              data: { playerName: this.playerName }
            });
          }
        });
      }, 2000 * this.reconnectAttempts);
    }
  }
  
  private handleMessage(message: GameMessage) {
    // Handle message sequencing for state updates
    if (message.type === MessageType.GAME_STATE_UPDATE && message.sequenceNumber) {
      if (message.sequenceNumber <= this.lastSequenceNumber) {
        console.warn(`Ignoring out-of-order message: ${message.sequenceNumber} <= ${this.lastSequenceNumber}`);
        return;
      }
      
      // Check for gap in sequence
      if (message.sequenceNumber > this.lastSequenceNumber + 1) {
        console.warn(`Message sequence gap detected: expected ${this.lastSequenceNumber + 1}, got ${message.sequenceNumber}`);
        // Store message for potential later processing
        this.pendingMessages.push(message);
        return;
      }
      
      this.lastSequenceNumber = message.sequenceNumber;
    }
    
    switch (message.type) {
      case MessageType.GAME_STATE_UPDATE:
        const room = message.data as GameRoom;
        this.roomId = room.id;
        this.currentGameState = room;
        
        // Validate critical state consistency
        if (this.validateGameState(room)) {
          this.gameStateCallbacks.forEach(callback => callback(room));
          
          // Process any pending messages that are now in sequence
          this.processPendingMessages();
        } else {
          console.warn('Game state validation failed, requesting sync...');
          this.requestStateSync();
        }
        break;
        
      case MessageType.ERROR:
        console.error('Game error:', message.data);
        break;
        
      default:
        console.log('Received message:', message);
    }
  }

  private validateGameState(room: GameRoom): boolean {
    // Basic validation checks
    if (!room.id || !room.players || !room.conveyorBelt) {
      return false;
    }
    
    // Validate player count
    if (room.players.length > room.maxPlayers || room.players.length < 0) {
      return false;
    }
    
    // Validate belt items exist
    if (!Array.isArray(room.conveyorBelt.items) || room.conveyorBelt.currentPosition < 0) {
      return false;
    }
    
    // All basic checks passed
    return true;
  }

  private processPendingMessages() {
    // Sort pending messages by sequence number
    this.pendingMessages.sort((a, b) => (a.sequenceNumber || 0) - (b.sequenceNumber || 0));
    
    // Process messages that are now in sequence
    const processed: number[] = [];
    for (let i = 0; i < this.pendingMessages.length; i++) {
      const msg = this.pendingMessages[i];
      if (msg.sequenceNumber === this.lastSequenceNumber + 1) {
        this.handleMessage(msg);
        processed.push(i);
      } else {
        break; // Stop at first gap
      }
    }
    
    // Remove processed messages
    for (let i = processed.length - 1; i >= 0; i--) {
      this.pendingMessages.splice(processed[i], 1);
    }
  }

  private requestStateSync() {
    // In a production system, this would request a full state sync from server
    console.log('State sync requested - would implement full state refresh');
  }
  
  private sendMessage(message: GameMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.error('WebSocket is not connected');
    }
  }
  
  createRoom(playerName: string) {
    this.playerId = this.generatePlayerId();
    this.playerName = playerName;
    this.sendMessage({
      type: MessageType.JOIN_ROOM,
      playerId: this.playerId,
      data: { playerName, createNew: true }
    });
  }
  
  joinRoom(roomId: string, playerName: string) {
    this.playerId = this.generatePlayerId();
    this.playerName = playerName;
    this.roomId = roomId;
    this.sendMessage({
      type: MessageType.JOIN_ROOM,
      playerId: this.playerId,
      roomId: roomId,
      data: { playerName }
    });
  }
  
  setReady() {
    this.sendMessage({
      type: MessageType.PLAYER_READY,
      playerId: this.playerId,
      roomId: this.roomId
    });
  }
  
  vote(advance: boolean) {
    this.sendMessage({
      type: MessageType.VOTE_ADVANCE,
      playerId: this.playerId,
      roomId: this.roomId,
      data: { advance }
    });
  }
  
  useAugment(augmentId: string) {
    this.sendMessage({
      type: MessageType.USE_AUGMENT,
      playerId: this.playerId,
      roomId: this.roomId,
      data: { augmentId }
    });
  }
  
  selectAugment(augmentId: string) {
    this.sendMessage({
      type: MessageType.SELECT_AUGMENT,
      playerId: this.playerId,
      roomId: this.roomId,
      data: { augmentId }
    });
  }
  
  onGameStateUpdate(callback: (room: GameRoom) => void) {
    this.gameStateCallbacks.push(callback);
  }
  
  disconnect() {
    this.stopHeartbeat();
    if (this.ws) {
      this.ws.close();
    }
  }

  private startHeartbeat() {
    this.lastHeartbeat = Date.now();
    this.heartbeatInterval = window.setInterval(() => {
      const now = Date.now();
      const timeSinceLastMessage = now - this.lastHeartbeat;
      
      // More lenient connection quality thresholds for development
      // Only warn if connection is truly problematic
      if (timeSinceLastMessage > 30000) { // 30 seconds
        this.connectionQuality = 'poor';
        console.warn('Poor connection quality detected - no messages in 30s');
      } else if (timeSinceLastMessage > 15000) { // 15 seconds
        this.connectionQuality = 'degraded';
        console.warn('Degraded connection quality - no messages in 15s');
      } else {
        this.connectionQuality = 'good';
      }
      
      // Only send heartbeat if we haven't received any messages recently
      // This prevents spam when the game is actively sending updates
      if (this.ws?.readyState === WebSocket.OPEN && timeSinceLastMessage > 10000) {
        this.ws.send(JSON.stringify({ type: 'heartbeat', timestamp: now }));
      }
    }, 5000); // Check every 5 seconds instead of 3
  }

  private stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = undefined;
    }
  }

  getConnectionQuality(): string {
    return this.connectionQuality;
  }
  
  private generatePlayerId(): string {
    return `player_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
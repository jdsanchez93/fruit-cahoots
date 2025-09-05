import WebSocket, { WebSocketServer } from 'ws';
import { GameRoomManager } from './GameRoomManager';
import { GameMessage, MessageType, GameRoom } from '@fruit-cahoots/shared';

const wss = new WebSocketServer({ port: 8080 });
let roomManager: GameRoomManager | null = null;
const connectionToWs = new Map<string, WebSocket>();

// Initialize room manager once
function getRoomManager() {
  if (!roomManager) {
    roomManager = new GameRoomManager();
  }
  return roomManager;
}

console.log('Local WebSocket server started on port 8080');

wss.on('connection', (ws) => {
  const connectionId = Math.random().toString(36).substr(2, 9);
  connectionToWs.set(connectionId, ws);
  
  console.log(`Client connected: ${connectionId}`);
  
  ws.on('message', (data) => {
    try {
      const message: GameMessage = JSON.parse(data.toString());
      handleMessage(connectionId, message);
    } catch (error) {
      console.error('Error handling message:', error);
      ws.send(JSON.stringify({
        type: MessageType.ERROR,
        data: 'Invalid message format'
      }));
    }
  });
  
  ws.on('close', () => {
    console.log(`Client disconnected: ${connectionId}`);
    connectionToWs.delete(connectionId);
    getRoomManager().removeConnection(connectionId);
  });
  
  ws.on('error', (error) => {
    console.error(`WebSocket error for ${connectionId}:`, error);
  });
});

function handleMessage(connectionId: string, message: GameMessage) {
  const manager = getRoomManager();
  let room: GameRoom | null = null;
  
  switch (message.type) {
    case MessageType.JOIN_ROOM:
      if (!message.data || !message.data.playerName) {
        console.error('Missing player name in JOIN_ROOM message');
        sendToConnection(connectionId, {
          type: MessageType.ERROR,
          data: 'Player name is required'
        });
        return;
      }
      
      if (message.data?.createNew) {
        room = manager.createRoom(message.playerId!, message.data.playerName);
        console.log(`Room created: ${room.id} by player ${message.data.playerName}`);
      } else {
        room = manager.joinRoom(message.roomId!, message.playerId!, message.data.playerName);
        console.log(`Player ${message.data.playerName} joined room ${message.roomId}`);
      }
      
      if (room) {
        manager.setConnectionMapping(connectionId, message.playerId!);
        broadcastToRoom(room, {
          type: MessageType.GAME_STATE_UPDATE,
          data: room
        });
      } else {
        sendToConnection(connectionId, {
          type: MessageType.ERROR,
          data: 'Failed to join room'
        });
      }
      break;
      
    case MessageType.PLAYER_READY:
      room = manager.setPlayerReady(message.playerId!, (updatedRoom) => {
        broadcastToRoom(updatedRoom, {
          type: MessageType.GAME_STATE_UPDATE,
          data: updatedRoom
        });
      });
      if (room) {
        console.log(`Player ${message.playerId} is ready in room ${room.id}`);
        broadcastToRoom(room, {
          type: MessageType.GAME_STATE_UPDATE,
          data: room
        });
      }
      break;
      
    case MessageType.VOTE_ADVANCE:
      room = manager.playerVote(message.playerId!, message.data.advance, (updatedRoom) => {
        broadcastToRoom(updatedRoom, {
          type: MessageType.GAME_STATE_UPDATE,
          data: updatedRoom
        });
      });
      if (room) {
        console.log(`Player ${message.playerId} voted: ${message.data.advance ? 'advance' : 'stay'}`);
        broadcastToRoom(room, {
          type: MessageType.GAME_STATE_UPDATE,
          data: room
        });
      }
      break;
      
    case MessageType.USE_AUGMENT:
      console.log(`Player ${message.playerId} used augment: ${message.data.augmentId}`);
      // TODO: Implement augment usage
      break;
      
    case MessageType.SELECT_AUGMENT:
      console.log(`Player ${message.playerId} selected augment: ${message.data.augmentId}`);
      // TODO: Implement augment selection
      break;
      
    default:
      console.log('Unknown message type:', message.type);
  }
}

function broadcastToRoom(room: GameRoom, message: GameMessage) {
  const messageStr = JSON.stringify(message);
  const manager = getRoomManager();
  
  // Send to all players in the room
  room.players.forEach(player => {
    // Find connection ID for this player
    connectionToWs.forEach((ws, connId) => {
      const playerId = manager.getPlayerByConnection(connId);
      if (playerId === player.id) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(messageStr);
        }
      }
    });
  });
}

function sendToConnection(connectionId: string, message: GameMessage) {
  const ws = connectionToWs.get(connectionId);
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
}
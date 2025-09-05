import { APIGatewayProxyWebsocketHandlerV2 } from 'aws-lambda';
import { ApiGatewayManagementApi, DynamoDB } from 'aws-sdk';
import { GameRoomManager } from '../GameRoomManager';
import { GameMessage, MessageType, GameRoom } from '@fruit-cahoots/shared';

const dynamodb = new DynamoDB.DocumentClient();
const roomManager = new GameRoomManager();

const getApiGatewayManagementApi = (event: any) => {
  const { domainName, stage } = event.requestContext;
  const endpoint = `https://${domainName}/${stage}`;
  return new ApiGatewayManagementApi({ endpoint });
};

export const handleConnect: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId!;
  
  // Store connection in DynamoDB
  await dynamodb.put({
    TableName: process.env.CONNECTIONS_TABLE!,
    Item: {
      connectionId,
      timestamp: Date.now()
    }
  }).promise();
  
  return { statusCode: 200 };
};

export const handleDisconnect: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId!;
  
  // Remove connection from DynamoDB
  await dynamodb.delete({
    TableName: process.env.CONNECTIONS_TABLE!,
    Key: { connectionId }
  }).promise();
  
  // Handle player disconnection
  roomManager.removeConnection(connectionId);
  
  return { statusCode: 200 };
};

export const handleDefault: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId!;
  const api = getApiGatewayManagementApi(event);
  
  if (!event.body) {
    return { statusCode: 400 };
  }
  
  const message: GameMessage = JSON.parse(event.body);
  let room: GameRoom | null = null;
  
  switch (message.type) {
    case MessageType.JOIN_ROOM:
      if (message.data?.createNew) {
        room = roomManager.createRoom(message.playerId!, message.data.playerName);
      } else {
        room = roomManager.joinRoom(message.roomId!, message.playerId!, message.data.playerName);
      }
      
      if (room) {
        roomManager.setConnectionMapping(connectionId, message.playerId!);
        await broadcastToRoom(api, room, {
          type: MessageType.GAME_STATE_UPDATE,
          data: room,
          sequenceNumber: roomManager.getNextSequenceNumber(room.id),
          timestamp: Date.now()
        });
      }
      break;
      
    case MessageType.PLAYER_READY:
      room = roomManager.setPlayerReady(message.playerId!, async (updatedRoom) => {
        await broadcastToRoom(api, updatedRoom, {
          type: MessageType.GAME_STATE_UPDATE,
          data: updatedRoom,
          sequenceNumber: roomManager.getNextSequenceNumber(updatedRoom.id),
          timestamp: Date.now()
        });
      });
      break;
      
    case MessageType.VOTE_ADVANCE:
      room = roomManager.playerVote(message.playerId!, message.data.advance, async (updatedRoom) => {
        await broadcastToRoom(api, updatedRoom, {
          type: MessageType.GAME_STATE_UPDATE,
          data: updatedRoom,
          sequenceNumber: roomManager.getNextSequenceNumber(updatedRoom.id),
          timestamp: Date.now()
        });
      });
      break;
      
    case MessageType.USE_AUGMENT:
      // TODO: Implement augment usage
      break;
      
    case MessageType.SELECT_AUGMENT:
      // TODO: Implement augment selection
      break;
      
    default:
      console.log('Unknown message type:', message.type);
  }
  
  return { statusCode: 200 };
};

async function broadcastToRoom(api: ApiGatewayManagementApi, room: GameRoom, message: GameMessage) {
  // Get connection IDs for players in this specific room
  const roomPlayerIds = room.players.map(p => p.id);
  const connectionIds: string[] = [];
  
  // Map player IDs to connection IDs
  for (const playerId of roomPlayerIds) {
    const connectionId = roomManager.getConnectionByPlayer(playerId);
    if (connectionId) {
      connectionIds.push(connectionId);
    }
  }
  
  // Send message only to players in this room
  const postCalls = connectionIds.map(async (connectionId) => {
    try {
      await api.postToConnection({
        ConnectionId: connectionId,
        Data: JSON.stringify(message)
      }).promise();
    } catch (e: any) {
      if (e.statusCode === 410) {
        // Connection no longer exists, remove it
        await dynamodb.delete({
          TableName: process.env.CONNECTIONS_TABLE!,
          Key: { connectionId }
        }).promise();
        
        // Also remove from room manager
        roomManager.removeConnection(connectionId);
      } else {
        console.error(`Failed to send message to ${connectionId}:`, e);
      }
    }
  });
  
  await Promise.all(postCalls);
}
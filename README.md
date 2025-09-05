# Fruit Cahoots

A multiplayer browser game inspired by Mario Party's Fruit Cahoots minigame. Players vote to advance a conveyor belt and collect items for points while avoiding bombs.

## Technology Stack

- **Frontend**: Phaser 3, TypeScript, Vite
- **Backend**: AWS Lambda, WebSocket API, DynamoDB
- **Infrastructure**: AWS CDK, S3, CloudFront
- **Language**: TypeScript throughout

## Features

- Real-time multiplayer gameplay (2-4 players)
- Turn-based voting system
- Various items with different effects:
  - Apples (+10 points)
  - Bombs (-20 points)
  - Coins (+25 points)
  - Shields (protection)
  - Multipliers (2x current score)
- Augment system every 5 rounds (coming soon)
- Fully serverless architecture

## Project Structure

```
fruit-cahoots/
├── client/          # Phaser game client
├── server/          # Lambda WebSocket handlers
├── infrastructure/  # AWS CDK infrastructure
└── shared/          # Shared types and game logic
```

## Development Setup

### Prerequisites

- Node.js 18+
- AWS CLI configured
- AWS CDK CLI (`npm install -g aws-cdk`)

### Installation

```bash
# Install dependencies
npm install

# Build shared library
npm run build -w shared
```

### Local Development

1. Start the local WebSocket server:
```bash
npm run dev:server
```

2. In another terminal, start the client:
```bash
npm run dev
```

3. Open http://localhost:3000 in your browser

## Deployment

### First Time Setup

```bash
# Bootstrap CDK (one time per AWS account/region)
cd infrastructure
cdk bootstrap

# Build everything
cd ..
npm run build
```

### Deploy to AWS

```bash
# Deploy infrastructure and application
npm run deploy
```

The deployment will output:
- CloudFront URL for the game
- WebSocket API URL

### Environment Configuration

Create a `.env` file in the client directory for production WebSocket endpoint:

```env
VITE_WS_ENDPOINT=your-websocket-api-url
```

## Game Rules

1. Each player can vote to advance the conveyor belt
2. The belt moves based on the total number of votes
3. Players gain/lose points based on the item that stops in front of them
4. Special items provide unique effects
5. Every 5 rounds, players choose game-altering augments
6. Game ends after 20 rounds, highest score wins

## Architecture

- **S3 + CloudFront**: Hosts the static Phaser game
- **API Gateway WebSocket**: Manages real-time connections
- **Lambda Functions**: Handle game logic and state
- **DynamoDB**: Stores connections and game rooms
- Fully serverless, scales automatically

## Commands

- `npm run dev` - Start client development server
- `npm run dev:server` - Start local WebSocket server
- `npm run build` - Build all packages
- `npm run deploy` - Deploy to AWS
- `cdk diff` - Show infrastructure changes
- `cdk destroy` - Remove all AWS resources

## Cost Estimates

The serverless architecture ensures you only pay for what you use:
- S3 + CloudFront: ~$1-5/month for light usage
- Lambda + API Gateway: ~$0.01 per 1000 game sessions
- DynamoDB: ~$0.25/month minimum

## Future Enhancements

- Complete augment system implementation
- Player profiles and statistics
- Custom room settings
- Spectator mode
- Mobile touch controls
- Sound effects and music
- More item types and game modes
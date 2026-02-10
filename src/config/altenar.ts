import { env } from './environment';

export const altenarConfig = {
  apiKey: env.ALTENAR_API_KEY,
  apiUrl: env.ALTENAR_API_URL,
  websocketUrl: env.ALTENAR_WEBSOCKET_URL,
  timeout: 10000,
  retryAttempts: 3,
  retryDelay: 1000,
  endpoints: {
    odds: '/odds',
    sports: '/sports',
    leagues: '/leagues',
    events: '/events',
    markets: '/markets'
  },
  supportedSports: [
    'football',
    'basketball',
    'tennis',
    'soccer',
    'baseball',
    'hockey',
    'golf',
    'boxing',
    'mma',
    'esports'
  ],
  markets: {
    moneyline: '1x2',
    overUnder: 'total',
    pointSpread: 'handicap',
    bothTeamsToScore: 'btts',
    correctScore: 'correct_score'
  },
  websocket: {
    reconnectInterval: 5000,
    maxReconnectAttempts: 10,
    heartbeatInterval: 30000,
    channels: {
      odds: 'odds',
      events: 'events',
      results: 'results'
    }
  }
};
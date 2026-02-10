import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import WebSocket from 'ws';
import { EventEmitter } from 'events';
import { altenarConfig } from '../config/altenar';
import { AltenarOdd, AltenarResponse, IOdd } from '../types';
import { Helpers } from '../utils/helpers';

export class AltenarService extends EventEmitter {
  private static instance: AltenarService;
  private httpClient: AxiosInstance;
  private wsClient: WebSocket | null = null;
  private isConnected: boolean = false;
  private reconnectAttempts: number = 0;
  private heartbeatInterval: NodeJS.Timeout | null = null;

  private constructor() {
    super();
    this.httpClient = this.createHttpClient();
  }

  public static getInstance(): AltenarService {
    if (!AltenarService.instance) {
      AltenarService.instance = new AltenarService();
    }
    return AltenarService.instance;
  }

  /**
   * Create HTTP client with default configuration
   */
  private createHttpClient(): AxiosInstance {
    const client = axios.create({
      baseURL: altenarConfig.apiUrl,
      timeout: altenarConfig.timeout,
      headers: {
        'Authorization': `Bearer ${altenarConfig.apiKey}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    });

    // Request interceptor
    client.interceptors.request.use(
      (config) => {
        console.log(`[Altenar API] ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        console.error('[Altenar API] Request error:', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor
    client.interceptors.response.use(
      (response) => {
        console.log(`[Altenar API] Response ${response.status} for ${response.config.url}`);
        return response;
      },
      async (error) => {
        console.error('[Altenar API] Response error:', error.response?.data || error.message);
        
        if (error.response?.status === 401) {
          // Handle authentication error
          this.emit('auth_error', error);
        }
        
        if (error.response?.status >= 500) {
          // Handle server errors with retry
          return this.retryRequest(error.config);
        }
        
        return Promise.reject(error);
      }
    );

    return client;
  }

  /**
   * Retry failed requests
   */
  private async retryRequest(config: AxiosRequestConfig, attempt: number = 1): Promise<any> {
    if (attempt > altenarConfig.retryAttempts) {
      throw new Error(`Max retry attempts reached for ${config.url}`);
    }

    await Helpers.delay(altenarConfig.retryDelay * attempt);
    
    try {
      return await this.httpClient.request(config);
    } catch (error) {
      return this.retryRequest(config, attempt + 1);
    }
  }

  /**
   * Connect to Altenar WebSocket
   */
  public async connectWebSocket(): Promise<void> {
    if (this.wsClient && this.isConnected) {
      console.log('[Altenar WS] Already connected');
      return;
    }

    try {
      this.wsClient = new WebSocket(altenarConfig.websocketUrl, {
        headers: {
          'Authorization': `Bearer ${altenarConfig.apiKey}`
        }
      });

      this.wsClient.on('open', () => {
        console.log('[Altenar WS] Connected');
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.startHeartbeat();
        this.emit('connected');
      });

      this.wsClient.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleWebSocketMessage(message);
        } catch (error) {
          console.error('[Altenar WS] Error parsing message:', error);
        }
      });

      this.wsClient.on('close', (code, reason) => {
        console.log(`[Altenar WS] Disconnected: ${code} - ${reason}`);
        this.isConnected = false;
        this.stopHeartbeat();
        this.emit('disconnected', { code, reason });
        this.handleReconnect();
      });

      this.wsClient.on('error', (error) => {
        console.error('[Altenar WS] Error:', error);
        this.emit('error', error);
      });

      this.wsClient.on('pong', () => {
        console.log('[Altenar WS] Pong received');
      });

    } catch (error) {
      console.error('[Altenar WS] Connection failed:', error);
      throw error;
    }
  }

  /**
   * Disconnect WebSocket
   */
  public disconnectWebSocket(): void {
    if (this.wsClient) {
      this.isConnected = false;
      this.stopHeartbeat();
      this.wsClient.close();
      this.wsClient = null;
    }
  }

  /**
   * Handle WebSocket reconnection
   */
  private handleReconnect(): void {
    if (this.reconnectAttempts >= altenarConfig.websocket.maxReconnectAttempts) {
      console.error('[Altenar WS] Max reconnect attempts reached');
      this.emit('max_reconnect_attempts');
      return;
    }

    this.reconnectAttempts++;
    console.log(`[Altenar WS] Reconnecting... Attempt ${this.reconnectAttempts}`);

    setTimeout(() => {
      this.connectWebSocket().catch((error) => {
        console.error('[Altenar WS] Reconnection failed:', error);
        this.handleReconnect();
      });
    }, altenarConfig.websocket.reconnectInterval);
  }

  /**
   * Start WebSocket heartbeat
   */
  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      if (this.wsClient && this.isConnected) {
        this.wsClient.ping();
      }
    }, altenarConfig.websocket.heartbeatInterval);
  }

  /**
   * Stop WebSocket heartbeat
   */
  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Handle incoming WebSocket messages
   */
  private handleWebSocketMessage(message: any): void {
    console.log('[Altenar WS] Message received:', message.type);

    switch (message.type) {
      case 'odds_update':
        this.emit('odds_update', message.data);
        break;
      
      case 'event_update':
        this.emit('event_update', message.data);
        break;
      
      case 'result_update':
        this.emit('result_update', message.data);
        break;
      
      case 'market_status':
        this.emit('market_status', message.data);
        break;
      
      default:
        console.warn('[Altenar WS] Unknown message type:', message.type);
    }
  }

  /**
   * Subscribe to odds updates for specific channels
   */
  public subscribeToOdds(channels: string[]): void {
    if (!this.wsClient || !this.isConnected) {
      throw new Error('WebSocket not connected');
    }

    const message = {
      type: 'subscribe',
      channels: channels.map(channel => ({
        name: altenarConfig.websocket.channels.odds,
        filter: { sport: channel }
      }))
    };

    this.wsClient.send(JSON.stringify(message));
    console.log('[Altenar WS] Subscribed to odds:', channels);
  }

  /**
   * Unsubscribe from odds updates
   */
  public unsubscribeFromOdds(channels: string[]): void {
    if (!this.wsClient || !this.isConnected) {
      return;
    }

    const message = {
      type: 'unsubscribe',
      channels: channels.map(channel => ({
        name: altenarConfig.websocket.channels.odds,
        filter: { sport: channel }
      }))
    };

    this.wsClient.send(JSON.stringify(message));
    console.log('[Altenar WS] Unsubscribed from odds:', channels);
  }

  /**
   * Get available sports
   */
  public async getSports(): Promise<string[]> {
    try {
      const response = await this.httpClient.get<AltenarResponse<string[]>>(
        altenarConfig.endpoints.sports
      );
      
      return response.data.data || altenarConfig.supportedSports;
    } catch (error) {
      console.error('[Altenar API] Error fetching sports:', error);
      // Return supported sports as fallback
      return altenarConfig.supportedSports;
    }
  }

  /**
   * Get leagues for a sport
   */
  public async getLeagues(sport: string): Promise<string[]> {
    try {
      const response = await this.httpClient.get<AltenarResponse<string[]>>(
        `${altenarConfig.endpoints.leagues}/${sport}`
      );
      
      return response.data.data || [];
    } catch (error) {
      console.error('[Altenar API] Error fetching leagues:', error);
      return [];
    }
  }

  /**
   * Get odds for a sport
   */
  public async getOdds(sport: string, options: any = {}): Promise<AltenarOdd[]> {
    try {
      const params = {
        sport,
        limit: options.limit || 100,
        market: options.market,
        league: options.league,
        status: 'active'
      };

      const response = await this.httpClient.get<AltenarResponse<AltenarOdd[]>>(
        altenarConfig.endpoints.odds,
        { params }
      );
      
      return response.data.data || [];
    } catch (error) {
      console.error('[Altenar API] Error fetching odds:', error);
      // Return mock data for development
      return this.getMockOdds(sport);
    }
  }

  /**
   * Get specific odd by external ID
   */
  public async getOddById(externalId: string): Promise<AltenarOdd | null> {
    try {
      const response = await this.httpClient.get<AltenarResponse<AltenarOdd>>(
        `${altenarConfig.endpoints.odds}/${externalId}`
      );
      
      return response.data.data || null;
    } catch (error) {
      console.error('[Altenar API] Error fetching odd:', error);
      return null;
    }
  }

  /**
   * Get events for a sport/league
   */
  public async getEvents(sport: string, league?: string): Promise<any[]> {
    try {
      const params = { sport, league };
      
      const response = await this.httpClient.get<AltenarResponse<any[]>>(
        altenarConfig.endpoints.events,
        { params }
      );
      
      return response.data.data || [];
    } catch (error) {
      console.error('[Altenar API] Error fetching events:', error);
      return [];
    }
  }

  /**
   * Get available markets
   */
  public async getMarkets(): Promise<string[]> {
    try {
      const response = await this.httpClient.get<AltenarResponse<string[]>>(
        altenarConfig.endpoints.markets
      );
      
      return response.data.data || Object.values(altenarConfig.markets);
    } catch (error) {
      console.error('[Altenar API] Error fetching markets:', error);
      return Object.values(altenarConfig.markets);
    }
  }

  /**
   * Mock odds data for development/testing
   */
  private getMockOdds(sport: string): AltenarOdd[] {
    const mockOdds: AltenarOdd[] = [
      {
        id: `mock_${sport}_1`,
        sport,
        league: `${sport.toUpperCase()} League 1`,
        event: 'Team A vs Team B',
        market: '1x2',
        selection: 'Team A Win',
        odds: 2.50,
        status: 'active',
        eventStartTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: `mock_${sport}_2`,
        sport,
        league: `${sport.toUpperCase()} League 1`,
        event: 'Team A vs Team B',
        market: '1x2',
        selection: 'Draw',
        odds: 3.20,
        status: 'active',
        eventStartTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: `mock_${sport}_3`,
        sport,
        league: `${sport.toUpperCase()} League 1`,
        event: 'Team A vs Team B',
        market: '1x2',
        selection: 'Team B Win',
        odds: 2.80,
        status: 'active',
        eventStartTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString()
      }
    ];

    return mockOdds;
  }

  /**
   * Health check
   */
  public async healthCheck(): Promise<boolean> {
    try {
      await this.httpClient.get('/health');
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get connection status
   */
  public getConnectionStatus(): {
    http: boolean;
    websocket: boolean;
    reconnectAttempts: number;
  } {
    return {
      http: true, // HTTP client is always available
      websocket: this.isConnected,
      reconnectAttempts: this.reconnectAttempts
    };
  }
}
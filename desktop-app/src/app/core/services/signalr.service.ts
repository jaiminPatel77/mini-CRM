import { inject, Injectable, OnDestroy } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { Observable, Subject } from 'rxjs';
import { CommentDto, LeadActivityDto, LeadDto, MessageDto } from '../models/leads.models';
import { ConnectionState, LeadStatusChangedNotification, NotificationDto } from '../models/notification.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class SignalRService implements OnDestroy {
  private readonly auth = inject(AuthService);

  private hubConnection: signalR.HubConnection | null = null;
  private isStarting = false;

  // Connection State Stream
  private readonly _connectionState$ = new Subject<ConnectionState>();
  readonly connectionState$: Observable<ConnectionState> = this._connectionState$.asObservable();

  // Reconnection Event (tells UI to refetch authoritative data)
  private readonly _reconnected$ = new Subject<void>();
  readonly reconnected$: Observable<void> = this._reconnected$.asObservable();

  // Notification Event Streams
  private readonly _leadCreated$ = new Subject<LeadDto>();
  readonly leadCreated$: Observable<LeadDto> = this._leadCreated$.asObservable();

  private readonly _leadUpdated$ = new Subject<LeadDto>();
  readonly leadUpdated$: Observable<LeadDto> = this._leadUpdated$.asObservable();

  private readonly _leadStatusChanged$ = new Subject<LeadStatusChangedNotification>();
  readonly leadStatusChanged$: Observable<LeadStatusChangedNotification> = this._leadStatusChanged$.asObservable();

  private readonly _leadActivityAdded$ = new Subject<LeadActivityDto>();
  readonly leadActivityAdded$: Observable<LeadActivityDto> = this._leadActivityAdded$.asObservable();

  private readonly _leadCommentAdded$ = new Subject<CommentDto>();
  readonly leadCommentAdded$: Observable<CommentDto> = this._leadCommentAdded$.asObservable();

  private readonly _messageReceived$ = new Subject<MessageDto>();
  readonly messageReceived$: Observable<MessageDto> = this._messageReceived$.asObservable();

  private readonly _announcementPublished$ = new Subject<NotificationDto>();
  readonly announcementPublished$: Observable<NotificationDto> = this._announcementPublished$.asObservable();

  private currentState: ConnectionState = 'disconnected';

  get state(): ConnectionState {
    return this.currentState;
  }

  async start(): Promise<void> {
    if (this.hubConnection && this.hubConnection.state === signalR.HubConnectionState.Connected) {
      return;
    }

    if (this.isStarting) {
      return;
    }

    const token = this.auth.accessToken();
    if (!token) {
      this.setState('disconnected');
      return;
    }

    const user = this.auth.currentUser();
    // Only connect if user belongs to a company (CompanyAdmin or Employee)
    if (!user?.companyId) {
      return;
    }

    this.isStarting = true;
    this.setState('connecting');

    try {
      this.hubConnection = new signalR.HubConnectionBuilder()
        .withUrl(`${this.auth.apiBaseUrl}/hubs/crm`, {
          accessTokenFactory: () => this.auth.accessToken() ?? '',
          skipNegotiation: false,
          transport: signalR.HttpTransportType.WebSockets | signalR.HttpTransportType.LongPolling,
        })
        .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
        .configureLogging(signalR.LogLevel.Information)
        .build();

      this.registerHandlers(this.hubConnection);

      await this.hubConnection.start();
      this.setState('connected');
    } catch (err) {
      console.error('[SignalR] Failed to connect to /hubs/crm:', err);
      this.setState('disconnected');
    } finally {
      this.isStarting = false;
    }
  }

  async stop(): Promise<void> {
    if (this.hubConnection) {
      try {
        await this.hubConnection.stop();
      } catch (err) {
        console.warn('[SignalR] Error stopping connection:', err);
      } finally {
        this.hubConnection = null;
        this.setState('disconnected');
      }
    }
  }

  private registerHandlers(connection: signalR.HubConnection): void {
    connection.on('LeadCreated', (lead: LeadDto) => {
      this._leadCreated$.next(lead);
    });

    connection.on('LeadUpdated', (lead: LeadDto) => {
      this._leadUpdated$.next(lead);
    });

    connection.on('LeadStatusChanged', (notification: LeadStatusChangedNotification) => {
      this._leadStatusChanged$.next(notification);
    });

    connection.on('LeadActivityAdded', (activity: LeadActivityDto) => {
      this._leadActivityAdded$.next(activity);
    });

    connection.on('LeadCommentAdded', (comment: CommentDto) => {
      this._leadCommentAdded$.next(comment);
    });

    connection.on('WhatsAppMessageReceived', (message: MessageDto) => {
      this._messageReceived$.next(message);
    });

    connection.on('AnnouncementPublished', (notification: NotificationDto) => {
      this._announcementPublished$.next(notification);
    });

    connection.onreconnecting((error) => {
      console.warn('[SignalR] Connection lost. Reconnecting...', error);
      this.setState('reconnecting');
    });

    connection.onreconnected((connectionId) => {
      console.info('[SignalR] Reconnected successfully. Connection ID:', connectionId);
      this.setState('connected');
      // Trigger data refetch in UI after network restore
      this._reconnected$.next();
    });

    connection.onclose((error) => {
      console.warn('[SignalR] Connection closed.', error);
      this.setState('disconnected');
    });
  }

  private setState(newState: ConnectionState): void {
    this.currentState = newState;
    this._connectionState$.next(newState);
  }

  ngOnDestroy(): void {
    this.stop();
  }
}


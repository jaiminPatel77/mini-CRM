import { HttpClient } from '@angular/common/http';
import { inject, Injectable, OnDestroy, signal } from '@angular/core';
import { catchError, Observable, of, Subscription, tap } from 'rxjs';
import {
  AnnouncementDto,
  AnnouncementPreviewDto,
  CreateAnnouncementRequest,
  NotificationDto,
} from '../models/notification.models';
import { AuthService } from './auth.service';
import { SignalRService } from './signalr.service';

@Injectable({
  providedIn: 'root',
})
export class NotificationService implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly signalr = inject(SignalRService);

  private get baseUrl(): string {
    const base = this.auth?.apiBaseUrl || 'http://localhost:5000';
    return `${base}/api/v1`;
  }
  private signalRSub: Subscription | null = null;

  // Reactive state
  readonly notifications = signal<NotificationDto[]>([]);
  readonly unreadCount = signal<number>(0);
  readonly isLoading = signal<boolean>(false);

  constructor() {
    // Listen to real-time incoming announcements via SignalR
    if (this.signalr?.announcementPublished$) {
      this.signalRSub = this.signalr.announcementPublished$.subscribe((notif) => {
        this.notifications.update((list) => [notif, ...list]);
        this.unreadCount.update((count) => count + 1);
      });
    }
  }

  loadNotifications(): Observable<NotificationDto[]> {
    this.isLoading.set(true);
    return this.http.get<NotificationDto[]>(`${this.baseUrl}/notifications`).pipe(
      catchError(() => of([])),
      tap({
        next: (items) => {
          this.notifications.set(items);
          this.unreadCount.set(items.filter((n) => !n.isRead).length);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
        },
      })
    );
  }

  loadUnreadCount(): Observable<{ unreadCount: number }> {
    return this.http
      .get<{ unreadCount: number }>(`${this.baseUrl}/notifications/unread-count`)
      .pipe(
        tap((res) => {
          this.unreadCount.set(res.unreadCount);
        })
      );
  }

  markAsRead(notificationId: string): Observable<{ message: string }> {
    return this.http
      .patch<{ message: string }>(`${this.baseUrl}/notifications/${notificationId}/read`, {})
      .pipe(
        tap(() => {
          this.notifications.update((list) =>
            list.map((n) =>
              n.notificationId === notificationId
                ? { ...n, isRead: true, readAtUtc: new Date().toISOString() }
                : n
            )
          );
          this.unreadCount.update((count) => Math.max(0, count - 1));
        })
      );
  }

  markAllAsRead(): Observable<{ markedReadCount: number }> {
    return this.http
      .post<{ markedReadCount: number }>(`${this.baseUrl}/notifications/mark-all-read`, {})
      .pipe(
        tap(() => {
          this.notifications.update((list) =>
            list.map((n) => ({ ...n, isRead: true, readAtUtc: new Date().toISOString() }))
          );
          this.unreadCount.set(0);
        })
      );
  }

  // Platform Owner Announcement Operations
  getPlatformAnnouncements(): Observable<AnnouncementDto[]> {
    return this.http.get<AnnouncementDto[]>(`${this.baseUrl}/platform/announcements`);
  }

  previewRecipients(req: CreateAnnouncementRequest): Observable<AnnouncementPreviewDto> {
    return this.http.post<AnnouncementPreviewDto>(`${this.baseUrl}/platform/announcements/preview`, req);
  }

  createAndPublishAnnouncement(req: CreateAnnouncementRequest): Observable<AnnouncementDto> {
    return this.http.post<AnnouncementDto>(`${this.baseUrl}/platform/announcements`, req);
  }

  revokeAnnouncement(announcementId: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.baseUrl}/platform/announcements/${announcementId}/revoke`,
      {}
    );
  }

  ngOnDestroy(): void {
    this.signalRSub?.unsubscribe();
  }
}

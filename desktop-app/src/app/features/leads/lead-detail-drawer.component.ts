import { CommonModule } from '@angular/common';
import {
  Component,
  computed,
  EventEmitter,
  HostListener,
  inject,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { EmployeeDto } from '../../core/models/auth.models';
import {
  ActivityActionType,
  CommentDto,
  LEAD_STATUS_CONFIG,
  LeadActivityDto,
  LeadDto,
  LeadStatus,
  MessageDirection,
  MessageDto,
  getActivityLabel,
  normalizeActivityType,
  normalizeLeadStatus,
  normalizeMessageDirection,
} from '../../core/models/leads.models';
import { AuthService } from '../../core/services/auth.service';
import { CompanyEmployeeService } from '../../core/services/company-employee.service';
import { LeadsService } from '../../core/services/leads.service';
import { SignalRService } from '../../core/services/signalr.service';

@Component({
  selector: 'app-lead-detail-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="drawer-backdrop" (click)="close()">
      <div class="drawer-panel" (click)="onPanelClick($event); $event.stopPropagation()">
        <!-- Drawer Header -->
        <div class="drawer-header">
          <div class="header-main">
            <div class="flex items-center gap-3">
              <h2 class="drawer-title">{{ lead.customerName }}</h2>
              <!-- Custom Accessible Status Dropdown -->
              <div class="relative status-dropdown-container">
                <button
                  type="button"
                  class="status-pill-trigger font-semibold rounded-full px-3 py-1 text-xs border flex items-center gap-1.5 transition-all shadow-2xs"
                  [ngClass]="getStatusConfig(lead.status).badgeClass"
                  [disabled]="isUpdatingStatus()"
                  (click)="toggleStatusDropdown($event)"
                  [attr.aria-expanded]="isStatusOpen()"
                  aria-haspopup="listbox"
                  aria-label="Lead Status"
                >
                  <span class="status-dot-sm rounded-full" [ngClass]="getStatusConfig(lead.status).dotClass"></span>
                  <span class="status-label">{{ getStatusConfig(lead.status).label }}</span>
                  @if (isUpdatingStatus()) {
                    <span class="animate-spin text-[10px]">&#9696;</span>
                  } @else {
                    <svg class="w-3 h-3 text-current opacity-70 transition-transform" [class.rotate-180]="isStatusOpen()" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7" />
                    </svg>
                  }
                </button>

                <!-- Floating Popover Menu -->
                @if (isStatusOpen()) {
                  <div
                    class="status-dropdown-menu"
                    role="listbox"
                    (click)="$event.stopPropagation()"
                  >
                    <div class="menu-label">Change Status</div>
                    @for (opt of statusOptions; track opt.value) {
                      <button
                        type="button"
                        role="option"
                        [attr.aria-selected]="normalizeStatus(lead.status) === opt.value"
                        class="status-option-item"
                        [class.active]="normalizeStatus(lead.status) === opt.value"
                        (click)="selectStatus(opt.value)"
                      >
                        <span class="option-left">
                          <span class="status-dot-md rounded-full" [ngClass]="opt.dotClass"></span>
                          <span class="option-text">{{ opt.label }}</span>
                        </span>
                        @if (normalizeStatus(lead.status) === opt.value) {
                          <svg class="check-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7" />
                          </svg>
                        }
                      </button>
                    }
                  </div>
                }
              </div>
            </div>
            <div class="header-meta">
              <span>{{ lead.phoneNumber ?? 'No phone' }}</span>
              <span>•</span>
              <span>Created {{ lead.createdAt | date: 'mediumDate' }}</span>
              <span>•</span>
              <span class="text-slate-400 font-mono text-[11px]">v{{ lead.version }}</span>
            </div>
          </div>
          <button class="close-btn" (click)="close()" aria-label="Close Drawer">&times;</button>
        </div>

        @if (conflictError()) {
          <div class="conflict-alert" role="alert">
            <span><strong>Conflict:</strong> {{ conflictError() }}</span>
            <button class="reload-btn" (click)="reloadLead()">Reload Lead</button>
          </div>
        }

        <!-- Tabs Bar -->
        <div class="tabs-bar">
          <button
            class="tab-btn"
            [class.active]="activeTab() === 'overview'"
            (click)="activeTab.set('overview')"
          >
            Overview
          </button>
          <button
            class="tab-btn"
            [class.active]="activeTab() === 'comments'"
            (click)="activeTab.set('comments')"
          >
            Internal Comments
            @if (comments().length > 0) {
              <span class="tab-badge">{{ comments().length }}</span>
            }
          </button>
          <button
            class="tab-btn"
            [class.active]="activeTab() === 'activities'"
            (click)="activeTab.set('activities')"
          >
            Activity History
            @if (activities().length > 0) {
              <span class="tab-badge">{{ activities().length }}</span>
            }
          </button>
          <button
            class="tab-btn"
            [class.active]="activeTab() === 'messages'"
            (click)="activeTab.set('messages')"
          >
            WhatsApp Messages
            @if (messages().length > 0) {
              <span class="tab-badge">{{ messages().length }}</span>
            }
          </button>
        </div>

        <!-- Drawer Content -->
        <div class="drawer-body">
          <!-- Overview Tab -->
          @if (activeTab() === 'overview') {
            <div class="overview-section">
              <div class="section-card">
                <div class="card-header">
                  <h3>Lead Information</h3>
                  <button class="edit-btn" (click)="openEditModal()">Edit Details</button>
                </div>
                <dl class="meta-grid">
                  <div>
                    <dt>Customer Name</dt>
                    <dd>{{ lead.customerName }}</dd>
                  </div>
                  <div>
                    <dt>Phone Number</dt>
                    <dd>{{ lead.phoneNumber ?? '—' }}</dd>
                  </div>
                  <!-- Jira-Style Assigned To Control -->
                  <div class="assignee-grid-cell">
                    <dt>Assigned To</dt>
                    <dd class="relative assignee-control-wrap">
                      <button
                        type="button"
                        class="assignee-pill-trigger"
                        [class.unassigned]="!lead.assignedToUserId"
                        [disabled]="isUpdatingAssignee() || !canReassign()"
                        (click)="toggleAssigneeDropdown($event)"
                        [attr.aria-expanded]="isAssigneeOpen()"
                        aria-haspopup="listbox"
                        [title]="canReassign() ? 'Click to assign lead' : 'Only a Company Admin can reassign leads'"
                      >
                        @if (lead.assignedToUserId) {
                          <div class="assignee-avatar member-avatar">
                            {{ getInitials(lead.assignedToUserName) }}
                          </div>
                          <span class="assignee-name">{{ lead.assignedToUserName }}</span>
                        } @else {
                          <div class="assignee-avatar unassigned-icon">
                            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          </div>
                          <span class="assignee-name unassigned-text">Unassigned</span>
                        }
                        @if (isUpdatingAssignee()) {
                          <span class="animate-spin text-xs text-slate-400 ml-1">&#9696;</span>
                        } @else {
                          <svg class="chevron-icon" [class.rotate-180]="isAssigneeOpen()" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                          </svg>
                        }
                      </button>

                      <!-- Floating Searchable Popover -->
                      @if (isAssigneeOpen()) {
                        <div class="assignee-dropdown-menu" (click)="$event.stopPropagation()">
                          <!-- Search Box -->
                          <div class="assignee-search-box">
                            <svg class="search-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                              type="text"
                              [(ngModel)]="assigneeSearchQuery"
                              placeholder="Search team member..."
                              class="assignee-search-input"
                              autofocus
                            />
                            @if (assigneeSearchQuery) {
                              <button class="clear-search-btn" (click)="assigneeSearchQuery = ''">&times;</button>
                            }
                          </div>

                          <!-- Quick Actions Bar -->
                          <div class="assignee-actions-bar">
                            <button
                              type="button"
                              class="assignee-item unassign-item"
                              [class.active]="!lead.assignedToUserId"
                              (click)="selectAssignee(null)"
                            >
                              <div class="assignee-avatar unassigned-icon">&minus;</div>
                              <span class="item-name">Unassigned</span>
                              @if (!lead.assignedToUserId) {
                                <svg class="check-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7" />
                                </svg>
                              }
                            </button>

                            @if (canAssignToMe()) {
                              <button
                                type="button"
                                class="assign-me-btn"
                                (click)="assignToMe()"
                              >
                                Assign to me
                              </button>
                            }
                          </div>

                          <div class="section-divider">Team Members ({{ filteredAssignees().length }})</div>

                          <!-- Members List -->
                          <div class="assignee-list-scroll">
                            @if (isLoadingEmployees()) {
                              <div class="assignee-loading">Loading members...</div>
                            } @else if (filteredAssignees().length === 0) {
                              <div class="assignee-empty">No team members found</div>
                            } @else {
                              @for (emp of filteredAssignees(); track (emp.userId || emp.id)) {
                                <button
                                  type="button"
                                  class="assignee-item"
                                  [class.active]="lead.assignedToUserId === (emp.userId || emp.id)"
                                  (click)="selectAssignee(emp)"
                                >
                                  <div class="assignee-avatar member-avatar">
                                    {{ getInitials(emp.fullName) }}
                                  </div>
                                  <div class="member-meta">
                                    <span class="item-name">{{ emp.fullName }}</span>
                                    <span class="item-role">{{ emp.role }}</span>
                                  </div>
                                  @if (lead.assignedToUserId === (emp.userId || emp.id)) {
                                    <svg class="check-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7" />
                                    </svg>
                                  }
                                </button>
                              }
                            }
                          </div>
                        </div>
                      }
                    </dd>
                  </div>
                  <div>
                    <dt>Lead Source</dt>
                    <dd>{{ getSourceLabel(lead.source) }}</dd>
                  </div>
                  <div>
                    <dt>Created Date</dt>
                    <dd>{{ lead.createdAt | date: 'medium' }}</dd>
                  </div>
                  <div>
                    <dt>Last Updated</dt>
                    <dd>{{ lead.updatedAt ? (lead.updatedAt | date: 'medium') : '—' }}</dd>
                  </div>
                </dl>
              </div>

              <div class="section-card">
                <div class="card-header">
                  <h3>Latest Message Preview</h3>
                </div>
                @if (lead.lastMessage) {
                  <div class="message-preview-box">
                    <p class="message-text">"{{ lead.lastMessage }}"</p>
                    <span class="message-time">{{ lead.lastMessageAt | date: 'medium' }}</span>
                  </div>
                } @else {
                  <p class="text-slate-400 text-sm italic">No messages received yet.</p>
                }
              </div>
            </div>
          }

          <!-- Internal Comments Tab -->
          @if (activeTab() === 'comments') {
            <div class="comments-section">
              <div class="privacy-banner">
                <span class="lock-icon">🔒</span>
                <span>Internal comments are strictly private to your team and are never sent to WhatsApp.</span>
              </div>

              <!-- New Comment Box -->
              <div class="comment-input-card">
                <textarea
                  [(ngModel)]="newCommentText"
                  rows="3"
                  maxlength="2000"
                  placeholder="Add an internal note or update about this lead..."
                  class="comment-textarea"
                  [disabled]="isSubmittingComment()"
                ></textarea>
                <div class="comment-input-footer">
                  <span class="char-counter" [class.text-amber-600]="newCommentText.length > 1800">
                    {{ newCommentText.length }} / 2000
                  </span>
                  <button
                    class="post-comment-btn"
                    [disabled]="!newCommentText.trim() || isSubmittingComment()"
                    (click)="submitComment()"
                  >
                    {{ isSubmittingComment() ? 'Posting...' : 'Post Note' }}
                  </button>
                </div>
              </div>

              <!-- Comments List -->
              <div class="comments-list">
                @if (isLoadingComments()) {
                  <div class="loading-state">Loading notes...</div>
                } @else if (comments().length === 0) {
                  <div class="empty-state">No internal notes yet. Add one above to keep your team aligned.</div>
                } @else {
                  @for (c of comments(); track c.commentId) {
                    <div class="comment-card">
                      <div class="comment-header">
                        <div class="author-info">
                          <div class="author-avatar">{{ c.authorUserName[0] }}</div>
                          <span class="author-name">{{ c.authorUserName }}</span>
                        </div>
                        <span class="comment-date">{{ c.createdAt | date: 'medium' }}</span>
                      </div>
                      <div class="comment-body">{{ c.body }}</div>
                    </div>
                  }
                }
              </div>
            </div>
          }

          <!-- Activity History Tab -->
          @if (activeTab() === 'activities') {
            <div class="timeline-container">
              @if (isLoadingActivities()) {
                <div class="loading-state">Loading timeline...</div>
              } @else if (activities().length === 0) {
                <div class="empty-state">No activities recorded yet.</div>
              } @else {
                <div class="timeline">
                  @for (act of activities(); track act.activityId) {
                    <div class="timeline-item">
                      <div class="timeline-marker" [ngClass]="getActionMarkerClass(act.actionType)"></div>
                      <div class="timeline-content">
                        <div class="timeline-top">
                          <span class="action-label">{{ getActionLabel(act.actionType) }}</span>
                          <span class="timeline-date">{{ act.createdAt | date: 'medium' }}</span>
                        </div>
                        <div class="timeline-actor">
                          by <strong class="text-slate-700">{{ act.actorUserName ?? 'System / Webhook' }}</strong>
                        </div>
                        @if (act.oldValue || act.newValue) {
                          <div class="timeline-diff">
                            @if (act.oldValue) {
                              <span class="diff-old">{{ act.oldValue }}</span>
                              <span class="diff-arrow">&rarr;</span>
                            }
                            <span class="diff-new">{{ act.newValue }}</span>
                          </div>
                        }
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          }

          <!-- WhatsApp Messages Tab -->
          @if (activeTab() === 'messages') {
            <div class="messages-container">
              @if (isLoadingMessages()) {
                <div class="loading-state">Loading conversation...</div>
              } @else if (messages().length === 0) {
                <div class="empty-state">No WhatsApp messages recorded for this lead.</div>
              } @else {
                <div class="chat-feed">
                  @for (msg of messages(); track msg.messageId) {
                    <div class="chat-bubble-wrap" [class.inbound]="!isOutbound(msg)" [class.outbound]="isOutbound(msg)">
                      <div class="chat-bubble">
                        <div class="chat-text">{{ msg.messageContent }}</div>
                        <div class="chat-meta">
                          {{ isOutbound(msg) ? 'Sent' : 'Received' }} &middot; {{ msg.receivedAt | date: 'MMM d, h:mm a' }}
                        </div>
                      </div>
                    </div>
                  }
                </div>
              }

              <!-- Outbound WhatsApp reply (Meta Cloud API) -->
              <div class="comment-input-card reply-card">
                @if (replyError()) {
                  <div class="reply-error" role="alert">{{ replyError() }}</div>
                }
                <textarea
                  [(ngModel)]="replyText"
                  rows="2"
                  maxlength="4096"
                  placeholder="Type a WhatsApp reply to this customer..."
                  class="comment-textarea"
                  [disabled]="isSendingReply()"
                  aria-label="WhatsApp reply"
                ></textarea>
                <div class="comment-input-footer">
                  <span class="char-counter">Sent from your connected WhatsApp Business number &middot; {{ replyText.length }} / 4096</span>
                  <button
                    class="post-comment-btn"
                    [disabled]="!replyText.trim() || isSendingReply()"
                    (click)="sendReply()"
                  >
                    {{ isSendingReply() ? 'Sending...' : 'Send WhatsApp' }}
                  </button>
                </div>
              </div>
            </div>
          }
        </div>

        <!-- Edit Details Modal -->
        @if (showEditModal()) {
          <div class="edit-modal-backdrop" (click)="closeEditModal()">
            <div class="edit-modal" (click)="$event.stopPropagation()">
              <h3>Edit Lead Details</h3>
              <form (ngSubmit)="submitEdit()">
                <div class="form-group">
                  <label>Customer Name</label>
                  <input type="text" [(ngModel)]="editName" name="customerName" required />
                </div>
                <div class="form-group">
                  <label>Phone Number</label>
                  <input type="text" [(ngModel)]="editPhone" name="phoneNumber" placeholder="+91..." />
                </div>
                <div class="modal-buttons">
                  <button type="button" class="btn-cancel" (click)="closeEditModal()">Cancel</button>
                  <button type="submit" class="btn-save" [disabled]="!editName.trim() || isSavingEdit()">
                    {{ isSavingEdit() ? 'Saving...' : 'Save Changes' }}
                  </button>
                </div>
              </form>
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styleUrl: './lead-detail-drawer.component.css',
})
export class LeadDetailDrawerComponent implements OnInit, OnChanges, OnDestroy {
  private readonly leadsService = inject(LeadsService);
  private readonly employeeService = inject(CompanyEmployeeService);
  private readonly signalR = inject(SignalRService);
  readonly auth = inject(AuthService);

  private readonly subs: Subscription[] = [];

  @Input({ required: true }) lead!: LeadDto;
  @Output() closed = new EventEmitter<void>();
  @Output() leadUpdated = new EventEmitter<LeadDto>();

  readonly activeTab = signal<'overview' | 'comments' | 'activities' | 'messages'>('overview');
  readonly activities = signal<LeadActivityDto[]>([]);
  readonly messages = signal<MessageDto[]>([]);
  readonly comments = signal<CommentDto[]>([]);

  readonly isLoadingActivities = signal(false);
  readonly isLoadingMessages = signal(false);
  readonly isSendingReply = signal(false);
  readonly replyError = signal<string | null>(null);
  replyText = '';
  readonly isLoadingComments = signal(false);
  readonly isUpdatingStatus = signal(false);
  readonly isUpdatingAssignee = signal(false);
  readonly isSubmittingComment = signal(false);
  readonly conflictError = signal<string | null>(null);

  // Status popover state
  readonly isStatusOpen = signal(false);

  // Assignee popover state
  readonly isAssigneeOpen = signal(false);
  readonly employees = signal<EmployeeDto[]>([]);
  readonly isLoadingEmployees = signal(false);
  assigneeSearchQuery = '';

  // New comment input
  newCommentText = '';

  // Edit modal
  readonly showEditModal = signal(false);
  readonly isSavingEdit = signal(false);
  editName = '';
  editPhone = '';

  readonly statusOptions = [
    { value: LeadStatus.New, label: 'New', dotClass: 'bg-sky-500' },
    { value: LeadStatus.Interested, label: 'Interested', dotClass: 'bg-indigo-500' },
    { value: LeadStatus.Contacted, label: 'Contacted', dotClass: 'bg-amber-500' },
    { value: LeadStatus.FollowUp, label: 'Follow-up', dotClass: 'bg-purple-500' },
    { value: LeadStatus.Converted, label: 'Converted', dotClass: 'bg-emerald-500' },
    { value: LeadStatus.NotInterested, label: 'Not Interested', dotClass: 'bg-slate-400' },
  ];

  onPanelClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      !target.closest('.status-dropdown-container') &&
      !target.closest('.assignee-control-wrap')
    ) {
      this.closeAllDropdowns();
    }
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.closeAllDropdowns();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isStatusOpen() || this.isAssigneeOpen()) {
      this.closeAllDropdowns();
    } else if (this.showEditModal()) {
      this.closeEditModal();
    } else {
      this.close();
    }
  }

  ngOnInit(): void {
    // 1. Live status update
    this.subs.push(
      this.signalR.leadStatusChanged$.subscribe((evt) => {
        if (this.lead && evt.leadId === this.lead.id) {
          this.lead.status = evt.newStatus;
          this.lead.version = evt.version;
        }
      }),
    );

    // 2. Live lead general update (including assignment)
    this.subs.push(
      this.signalR.leadUpdated$.subscribe((updated) => {
        if (this.lead && updated.id === this.lead.id) {
          this.lead = { ...this.lead, ...updated };
        }
      }),
    );

    // 3. Live activity addition (prepends to timeline without full refresh)
    this.subs.push(
      this.signalR.leadActivityAdded$.subscribe((act) => {
        if (this.lead && act.leadId === this.lead.id) {
          const current = this.activities();
          if (!current.some((a) => a.activityId === act.activityId)) {
            this.activities.set([act, ...current]);
          }
        }
      }),
    );

    // 4. Live internal comment addition
    this.subs.push(
      this.signalR.leadCommentAdded$.subscribe((comm) => {
        if (this.lead && comm.leadId === this.lead.id) {
          const current = this.comments();
          if (!current.some((c) => c.commentId === comm.commentId)) {
            this.comments.set([comm, ...current]);
          }
        }
      }),
    );

    // 5. Live WhatsApp message received
    this.subs.push(
      this.signalR.messageReceived$.subscribe((msg) => {
        if (this.lead && msg.leadId === this.lead.id) {
          const current = this.messages();
          if (!current.some((m) => m.messageId === msg.messageId)) {
            this.messages.set([...current, msg]);
          }
        }
      }),
    );
  }

  ngOnDestroy(): void {
    for (const sub of this.subs) {
      sub.unsubscribe();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['lead'] && this.lead) {
      this.closeAllDropdowns();
      this.conflictError.set(null);
      void this.loadActivities();
      void this.loadMessages();
      void this.loadComments();
    }
  }

  closeAllDropdowns(): void {
    this.isStatusOpen.set(false);
    this.isAssigneeOpen.set(false);
  }

  toggleStatusDropdown(event: Event): void {
    event.stopPropagation();
    const next = !this.isStatusOpen();
    this.isStatusOpen.set(next);
    this.isAssigneeOpen.set(false);
  }

  /** Employees only work their own assigned leads; reassignment is an admin action (enforced server-side too). */
  canReassign(): boolean {
    return !this.auth.isEmployee();
  }

  toggleAssigneeDropdown(event: Event): void {
    event.stopPropagation();
    if (!this.canReassign()) {
      return;
    }
    const next = !this.isAssigneeOpen();
    this.isAssigneeOpen.set(next);
    this.isStatusOpen.set(false);
    this.assigneeSearchQuery = '';
    if (next && this.employees().length === 0) {
      void this.loadEmployees();
    }
  }

  normalizeStatus(status: unknown): LeadStatus {
    return normalizeLeadStatus(status);
  }

  getStatusConfig(status: unknown) {
    const normalized = normalizeLeadStatus(status);
    return LEAD_STATUS_CONFIG[normalized] ?? LEAD_STATUS_CONFIG[LeadStatus.New];
  }

  getSourceLabel(source: number): string {
    switch (source) {
      case 2:
        return 'WhatsApp';
      case 3:
        return 'Import';
      default:
        return 'Manual';
    }
  }

  getActionLabel(action: ActivityActionType | string): string {
    return getActivityLabel(action);
  }

  isOutbound(msg: MessageDto): boolean {
    return normalizeMessageDirection(msg.direction) === MessageDirection.Outbound;
  }

  async sendReply(): Promise<void> {
    const text = this.replyText.trim();
    if (!this.lead || !text || this.isSendingReply()) return;

    this.isSendingReply.set(true);
    this.replyError.set(null);
    try {
      const sent = await this.leadsService.sendWhatsAppMessage(this.lead.id, text);
      const current = this.messages();
      if (!current.some((m) => m.messageId === sent.messageId)) {
        this.messages.set([...current, sent]);
      }
      this.replyText = '';
    } catch (err: unknown) {
      const error = err as { error?: { message?: string }; status?: number };
      this.replyError.set(
        error?.error?.message ??
          (error?.status === 0 ? 'Cannot reach the server. Check your connection.' : 'The WhatsApp reply could not be sent.'),
      );
    } finally {
      this.isSendingReply.set(false);
    }
  }

  getActionMarkerClass(action: ActivityActionType | string): string {
    switch (normalizeActivityType(action)) {
      case ActivityActionType.LeadCreated:
        return 'created';
      case ActivityActionType.StatusChanged:
      case ActivityActionType.KanbanMoved:
        return 'status';
      case ActivityActionType.Assigned:
        return 'assigned';
      case ActivityActionType.CommentAdded:
        return 'comment';
      default:
        return '';
    }
  }

  getInitials(name?: string | null): string {
    if (!name || !name.trim()) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  async loadEmployees(): Promise<void> {
    this.isLoadingEmployees.set(true);
    try {
      const list = await this.employeeService.getEmployees();
      this.employees.set(list.filter((e) => e.isActive));
    } catch {
      this.employees.set([]);
    } finally {
      this.isLoadingEmployees.set(false);
    }
  }

  filteredAssignees(): EmployeeDto[] {
    const q = this.assigneeSearchQuery.trim().toLowerCase();
    const list = this.employees();
    if (!q) return list;
    return list.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        (e.role && String(e.role).toLowerCase().includes(q)),
    );
  }

  canAssignToMe(): boolean {
    const curUser = this.auth.currentUser();
    if (!curUser) return false;
    const curId = curUser.userId || curUser.id;
    return Boolean(curId && this.lead.assignedToUserId !== curId);
  }

  assignToMe(): void {
    const curUser = this.auth.currentUser();
    if (!curUser) return;
    const empMatch = this.employees().find(
      (e) => (e.userId || e.id) === (curUser.userId || curUser.id),
    );
    if (empMatch) {
      void this.selectAssignee(empMatch);
    } else {
      void this.selectAssignee({
        userId: curUser.userId || curUser.id,
        id: curUser.userId || curUser.id,
        fullName: curUser.fullName || 'Me',
        email: curUser.email || '',
        role: curUser.role || 'Employee',
        isActive: true,
      });
    }
  }

  async onStatusChange(newStatus: number | string): Promise<void> {
    const targetStatus = normalizeLeadStatus(newStatus);
    await this.selectStatus(targetStatus);
  }

  async selectStatus(targetStatus: LeadStatus): Promise<void> {
    this.isStatusOpen.set(false);
    if (targetStatus === this.normalizeStatus(this.lead.status)) return;

    this.isUpdatingStatus.set(true);
    this.conflictError.set(null);

    try {
      const updated = await this.leadsService.updateLeadStatus(this.lead.id, {
        targetStatus,
        expectedVersion: this.lead.version,
        source: 'Detail',
      });
      this.lead = updated;
      this.leadUpdated.emit(updated);
      await this.loadActivities();
    } catch (err: unknown) {
      const error = err as { status?: number; error?: { message?: string } };
      if (error?.status === 409) {
        this.conflictError.set(
          error?.error?.message ??
            'This lead was modified by another user. Click "Reload Lead" to see the latest version.',
        );
      }
    } finally {
      this.isUpdatingStatus.set(false);
    }
  }

  async selectAssignee(emp: EmployeeDto | null): Promise<void> {
    this.isAssigneeOpen.set(false);
    this.assigneeSearchQuery = '';
    const targetUserId = emp ? emp.userId || emp.id || null : null;
    if (targetUserId === this.lead.assignedToUserId) return;

    this.isUpdatingAssignee.set(true);
    this.conflictError.set(null);

    try {
      const updated = await this.leadsService.updateLeadAssignee(this.lead.id, {
        assignedToUserId: targetUserId,
        expectedVersion: this.lead.version,
      });
      this.lead = updated;
      this.leadUpdated.emit(updated);
      await this.loadActivities();
    } catch (err: unknown) {
      const error = err as { status?: number; error?: { message?: string } };
      if (error?.status === 409) {
        this.conflictError.set(
          error?.error?.message ??
            'This lead was modified concurrently. Click "Reload Lead" to see the latest version.',
        );
      }
    } finally {
      this.isUpdatingAssignee.set(false);
    }
  }

  async loadActivities(): Promise<void> {
    if (!this.lead) return;
    this.isLoadingActivities.set(true);
    try {
      const data = await this.leadsService.getLeadActivities(this.lead.id);
      this.activities.set(data);
    } catch {
      // Handled silently
    } finally {
      this.isLoadingActivities.set(false);
    }
  }

  async loadMessages(): Promise<void> {
    if (!this.lead) return;
    this.isLoadingMessages.set(true);
    try {
      const data = await this.leadsService.getLeadMessages(this.lead.id);
      this.messages.set(data);
    } catch {
      this.replyError.set('Could not load the WhatsApp conversation. Close and reopen the lead to retry.');
    } finally {
      this.isLoadingMessages.set(false);
    }
  }

  async loadComments(): Promise<void> {
    if (!this.lead) return;
    this.isLoadingComments.set(true);
    try {
      const data = await this.leadsService.getComments(this.lead.id);
      this.comments.set(data);
    } catch {
      // Handled silently
    } finally {
      this.isLoadingComments.set(false);
    }
  }

  async submitComment(): Promise<void> {
    if (!this.newCommentText.trim() || !this.lead) return;

    this.isSubmittingComment.set(true);
    try {
      const comment = await this.leadsService.addComment(this.lead.id, this.newCommentText.trim());
      this.comments.update((list) => [comment, ...list]);
      this.newCommentText = '';
      await this.loadActivities();
    } catch {
      // Failed silently
    } finally {
      this.isSubmittingComment.set(false);
    }
  }

  async reloadLead(): Promise<void> {
    try {
      const refreshed = await this.leadsService.getLeadById(this.lead.id);
      this.lead = refreshed;
      this.conflictError.set(null);
      this.leadUpdated.emit(refreshed);
      await this.loadActivities();
      await this.loadComments();
    } catch {
      this.conflictError.set('Could not reload lead.');
    }
  }

  openEditModal(): void {
    this.editName = this.lead.customerName;
    this.editPhone = this.lead.phoneNumber ?? '';
    this.showEditModal.set(true);
  }

  closeEditModal(): void {
    this.showEditModal.set(false);
  }

  async submitEdit(): Promise<void> {
    if (!this.editName.trim()) return;

    this.isSavingEdit.set(true);
    try {
      const updated = await this.leadsService.updateLead(this.lead.id, {
        customerName: this.editName.trim(),
        phoneNumber: this.editPhone.trim() || undefined,
        assignedToUserId: this.lead.assignedToUserId,
        expectedVersion: this.lead.version,
      });

      this.lead = updated;
      this.leadUpdated.emit(updated);
      this.closeEditModal();
      await this.loadActivities();
    } catch (err: unknown) {
      const error = err as { status?: number; error?: { message?: string } };
      if (error?.status === 409) {
        this.conflictError.set('Lead was modified by another user while you were editing.');
        this.closeEditModal();
      }
    } finally {
      this.isSavingEdit.set(false);
    }
  }

  close(): void {
    this.closeAllDropdowns();
    this.closed.emit();
  }
}

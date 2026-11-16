import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  CdkDropListGroup,
  moveItemInArray,
  transferArrayItem,
} from '@angular/cdk/drag-drop';
import { CommonModule } from '@angular/common';
import { Component, HostListener, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { EmployeeDto } from '../../core/models/auth.models';
import { KanbanCardDto, KanbanFilterParams, KanbanSummaryDto } from '../../core/models/kanban.models';
import { LEAD_STATUS_CONFIG, LeadDto, LeadStatus } from '../../core/models/leads.models';
import { LeadStatusChangedNotification } from '../../core/models/notification.models';
import { CompanyEmployeeService } from '../../core/services/company-employee.service';
import { KanbanService } from '../../core/services/kanban.service';
import { LeadsService } from '../../core/services/leads.service';
import { SignalRService } from '../../core/services/signalr.service';
import { LeadDetailDrawerComponent } from '../leads/lead-detail-drawer.component';

export interface KanbanColumn {
  status: LeadStatus;
  title: string;
  cssClass: string;
  cards: KanbanCardDto[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  isLoading: boolean;
  hasMore: boolean;
}

@Component({
  selector: 'app-kanban',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
    LeadDetailDrawerComponent,
  ],
  template: `
    <div class="kanban-page" (click)="closeActiveMenu()">
      <!-- Header -->
      <div class="page-header">
        <div>
          <div class="flex items-center gap-3">
            <h1 class="page-title">Kanban Board</h1>
            <span class="total-badge">{{ totalBoardCount() }} total leads</span>
          </div>
          <p class="page-subtitle">Drag cards across stages or use the card menu for keyboard accessibility</p>
        </div>
        <button class="refresh-btn" (click)="loadBoard()" [disabled]="isLoadingBoard()">
          <span>&#x21bb;</span>
          <span>{{ isLoadingBoard() ? 'Refreshing...' : 'Refresh Board' }}</span>
        </button>
      </div>

      <!-- Filters & Search Toolbar -->
      <div class="toolbar-card">
        <div class="search-box">
          <input
            type="text"
            [(ngModel)]="searchQuery"
            (ngModelChange)="onFilterChange()"
            placeholder="Search leads by customer name or phone..."
            class="search-input"
          />
        </div>

        <div class="filter-group">
          @if (employees().length > 0) {
            <select
              [(ngModel)]="selectedAssignedUserId"
              (ngModelChange)="onFilterChange()"
              class="filter-select"
            >
              <option [ngValue]="null">All Employees</option>
              @for (emp of employees(); track emp.id) {
                <option [ngValue]="emp.id">{{ emp.fullName }}</option>
              }
            </select>
          }

          @if (searchQuery || selectedAssignedUserId) {
            <button class="clear-btn" (click)="clearFilters()">Clear Filters</button>
          }
        </div>
      </div>

      <!-- Error / Conflict Notice Banner -->
      @if (noticeMessage()) {
        <div class="conflict-banner" role="alert">
          <span>{{ noticeMessage() }}</span>
          <button class="conflict-dismiss" (click)="noticeMessage.set(null)">&times;</button>
        </div>
      }

      <!-- Kanban Board Columns Container with CDK Drop List Group -->
      <div class="board-container" cdkDropListGroup>
        @for (col of columns; track col.status) {
          <div class="kanban-column" [ngClass]="col.cssClass">
            <!-- Column Header -->
            <div class="column-header">
              <div class="header-left">
                <span class="status-dot"></span>
                <span class="column-title">{{ col.title }}</span>
              </div>
              <span class="count-pill">{{ getColumnCount(col.status) }}</span>
            </div>

            <!-- Cards Drop List -->
            <div
              class="cards-list"
              cdkDropList
              [id]="'column-' + col.status"
              [cdkDropListData]="col.cards"
              (cdkDropListDropped)="onCardDropped($event, col.status)"
            >
              @if (col.cards.length === 0 && !col.isLoading) {
                <div class="empty-column">No leads in this stage</div>
              }

              @for (card of col.cards; track card.id) {
                <div
                  class="kanban-card"
                  cdkDrag
                  [cdkDragData]="card"
                  (click)="openLeadDrawer(card)"
                  role="button"
                  tabindex="0"
                  (keydown.enter)="openLeadDrawer(card)"
                  [attr.aria-label]="'Lead ' + card.customerName + ', ' + col.title"
                >
                  <!-- Card Top: Customer Name & Accessible Action Menu -->
                  <div class="card-top">
                    <span class="customer-name" [title]="card.customerName">
                      {{ card.customerName }}
                    </span>

                    <button
                      class="card-menu-btn"
                      (click)="toggleMenu(card.id, $event)"
                      title="Move card to status"
                      aria-label="Move card to status"
                      type="button"
                    >
                      &#x22ee;
                    </button>

                    <!-- Accessible Dropdown Menu -->
                    @if (activeMenuCardId() === card.id) {
                      <div class="card-menu-dropdown" (click)="$event.stopPropagation()">
                        <div class="menu-header">Move to status</div>
                        @for (target of allStatuses; track target.value) {
                          @if (target.value !== card.status) {
                            <button
                              class="menu-item"
                              type="button"
                              (click)="moveCardViaMenu(card, target.value, $event)"
                            >
                              <span>&rarr;</span>
                              <span>{{ target.label }}</span>
                            </button>
                          }
                        }
                      </div>
                    }
                  </div>

                  <!-- Deal Value (kanban.jpg style) -->
                  <div class="card-deal-value">
                    $36,000
                  </div>

                  <!-- Industry & Tag Pills -->
                  <div class="card-tags-row">
                    <span class="tag-pill tag-purple">Technology</span>
                    <span class="tag-pill tag-red">B2B</span>
                    <span class="tag-pill tag-green">{{ getSourceLabel(card.source) }}</span>
                  </div>

                  <!-- Star Rating Indicator -->
                  <div class="card-stars-row">
                    <span class="star-active">&#x2605;</span>
                    <span class="star-active">&#x2605;</span>
                    <span class="star-active">&#x2605;</span>
                    <span class="star-active">&#x2605;</span>
                    <span class="star-inactive">&#x2606;</span>
                  </div>

                  <!-- Card Meta Row: Pin & Phone & Date -->
                  <div class="card-location-row">
                    <span class="location-pin">&#x26B2;</span>
                    <span class="phone-text">{{ card.phoneNumber ?? 'Direct Client' }}</span>
                  </div>

                  <!-- Date badge -->
                  <div class="card-date-row">
                    <span class="date-icon">&#x1F4C5;</span>
                    <span>{{ formatCardDate(card.createdAt) }}</span>
                  </div>

                  <!-- Last Message Snippet (if available) -->
                  @if (card.lastMessage) {
                    <div class="card-message-snippet" [title]="card.lastMessage">
                      "{{ card.lastMessage }}"
                    </div>
                  }

                  <!-- Card Footer: Assigned User, Comments, Version -->
                  <div class="card-footer">
                    <div class="footer-left">
                      <div
                        class="assigned-avatar"
                        [class.unassigned-avatar]="!card.assignedToUserName"
                        [title]="card.assignedToUserName ?? 'Unassigned'"
                      >
                        {{ getAvatarInitial(card.assignedToUserName) }}
                      </div>
                      <span class="assigned-name" [title]="card.assignedToUserName ?? 'Unassigned'">
                        {{ card.assignedToUserName ?? 'Unassigned' }}
                      </span>
                    </div>

                    <div class="footer-right">
                      @if (card.commentCount > 0) {
                        <span class="comment-badge" title="{{ card.commentCount }} internal comments">
                          &#x1f4ac; {{ card.commentCount }}
                        </span>
                      }
                      <span class="version-tag" title="Version {{ card.version }}">v{{ card.version }}</span>
                    </div>
                  </div>
                </div>
              }

              <!-- Load More Button -->
              @if (col.hasMore) {
                <button
                  class="load-more-btn"
                  (click)="loadMoreCards(col)"
                  [disabled]="col.isLoading"
                >
                  {{ col.isLoading ? 'Loading...' : 'Load more (' + (col.totalCount - col.cards.length) + ')' }}
                </button>
              }
            </div>
          </div>
        }
      </div>

      <!-- Lead Detail Drawer (Opens on card click) -->
      @if (selectedLead()) {
        <app-lead-detail-drawer
          [lead]="selectedLead()!"
          (closed)="closeLeadDrawer()"
          (leadUpdated)="onLeadDrawerUpdated($event)"
        />
      }
    </div>
  `,
  styleUrl: './kanban.component.css',
})
export class KanbanComponent implements OnInit, OnDestroy {
  private readonly kanbanService = inject(KanbanService);
  private readonly leadsService = inject(LeadsService);
  private readonly employeeService = inject(CompanyEmployeeService);
  private readonly signalR = inject(SignalRService);

  private readonly subs: Subscription[] = [];

  readonly allStatuses = [
    { value: LeadStatus.New, label: 'New' },
    { value: LeadStatus.Interested, label: 'Interested' },
    { value: LeadStatus.Contacted, label: 'Contacted' },
    { value: LeadStatus.FollowUp, label: 'Follow-up' },
    { value: LeadStatus.Converted, label: 'Converted' },
    { value: LeadStatus.NotInterested, label: 'Not Interested' },
  ];

  readonly columns: KanbanColumn[] = [
    {
      status: LeadStatus.New,
      title: 'New',
      cssClass: 'status-new',
      cards: [],
      totalCount: 0,
      pageNumber: 1,
      pageSize: 20,
      isLoading: false,
      hasMore: false,
    },
    {
      status: LeadStatus.Interested,
      title: 'Interested',
      cssClass: 'status-interested',
      cards: [],
      totalCount: 0,
      pageNumber: 1,
      pageSize: 20,
      isLoading: false,
      hasMore: false,
    },
    {
      status: LeadStatus.Contacted,
      title: 'Contacted',
      cssClass: 'status-contacted',
      cards: [],
      totalCount: 0,
      pageNumber: 1,
      pageSize: 20,
      isLoading: false,
      hasMore: false,
    },
    {
      status: LeadStatus.FollowUp,
      title: 'Follow-up',
      cssClass: 'status-followup',
      cards: [],
      totalCount: 0,
      pageNumber: 1,
      pageSize: 20,
      isLoading: false,
      hasMore: false,
    },
    {
      status: LeadStatus.Converted,
      title: 'Converted',
      cssClass: 'status-converted',
      cards: [],
      totalCount: 0,
      pageNumber: 1,
      pageSize: 20,
      isLoading: false,
      hasMore: false,
    },
    {
      status: LeadStatus.NotInterested,
      title: 'Not Interested',
      cssClass: 'status-notinterested',
      cards: [],
      totalCount: 0,
      pageNumber: 1,
      pageSize: 20,
      isLoading: false,
      hasMore: false,
    },
  ];

  // Filters state
  searchQuery = '';
  selectedAssignedUserId: string | null = null;
  readonly employees = signal<EmployeeDto[]>([]);

  // Board state
  readonly summary = signal<KanbanSummaryDto | null>(null);
  readonly isLoadingBoard = signal(false);
  readonly noticeMessage = signal<string | null>(null);

  // Card action menu dropdown
  readonly activeMenuCardId = signal<string | null>(null);

  // Drawer modal
  readonly selectedLead = signal<LeadDto | null>(null);

  private filterTimeout: any = null;

  ngOnInit(): void {
    this.loadEmployees();
    this.loadBoard();
    this.setupSignalRSubscriptions();
  }

  ngOnDestroy(): void {
    for (const sub of this.subs) {
      sub.unsubscribe();
    }
  }

  private setupSignalRSubscriptions(): void {
    // 1. Status Changed by another user/event
    this.subs.push(
      this.signalR.leadStatusChanged$.subscribe((evt) => {
        this.handleRealtimeStatusChanged(evt);
      }),
    );

    // 2. New Lead Created
    this.subs.push(
      this.signalR.leadCreated$.subscribe((lead) => {
        this.handleRealtimeLeadCreated(lead);
      }),
    );

    // 3. Lead Details Updated
    this.subs.push(
      this.signalR.leadUpdated$.subscribe((lead) => {
        this.handleRealtimeLeadUpdated(lead);
      }),
    );

    // 4. Lead Comment Added
    this.subs.push(
      this.signalR.leadCommentAdded$.subscribe((comment) => {
        this.handleRealtimeCommentAdded(comment.leadId);
      }),
    );

    // 5. SignalR Reconnected -> re-synchronize state from REST
    this.subs.push(
      this.signalR.reconnected$.subscribe(() => {
        void this.loadBoard(true);
      }),
    );
  }

  private handleRealtimeStatusChanged(evt: LeadStatusChangedNotification): void {
    let foundCard: KanbanCardDto | null = null;
    let sourceCol: KanbanColumn | null = null;

    for (const col of this.columns) {
      const idx = col.cards.findIndex((c) => c.id === evt.leadId);
      if (idx !== -1) {
        sourceCol = col;
        [foundCard] = col.cards.splice(idx, 1);
        break;
      }
    }

    if (foundCard) {
      foundCard.status = evt.newStatus;
      foundCard.version = evt.version;
      const targetCol = this.columns.find((c) => c.status === evt.newStatus);
      if (targetCol) {
        targetCol.cards.unshift(foundCard);
      }
      this.loadSummary();
    } else {
      // Card wasn't loaded in visible page; refresh summary
      this.loadSummary();
    }
  }

  private handleRealtimeLeadCreated(lead: LeadDto): void {
    // If active search or employee filter excludes this lead, skip card insertion
    if (this.selectedAssignedUserId && lead.assignedToUserId !== this.selectedAssignedUserId) {
      this.loadSummary();
      return;
    }

    if (this.searchQuery.trim()) {
      const q = this.searchQuery.trim().toLowerCase();
      const matchName = lead.customerName.toLowerCase().includes(q);
      const matchPhone = lead.phoneNumber ? lead.phoneNumber.toLowerCase().includes(q) : false;
      if (!matchName && !matchPhone) {
        this.loadSummary();
        return;
      }
    }

    const newCol = this.columns.find((c) => c.status === LeadStatus.New);
    if (newCol) {
      const card: KanbanCardDto = {
        id: lead.id,
        customerName: lead.customerName,
        phoneNumber: lead.phoneNumber,
        status: lead.status,
        source: lead.source,
        assignedToUserId: lead.assignedToUserId,
        assignedToUserName: lead.assignedToUserName,
        lastMessage: lead.lastMessage,
        lastMessageAt: lead.lastMessageAt,
        commentCount: 0,
        version: lead.version,
        createdAt: lead.createdAt,
      };
      newCol.cards.unshift(card);
    }

    this.loadSummary();
  }

  private handleRealtimeLeadUpdated(lead: LeadDto): void {
    for (const col of this.columns) {
      const card = col.cards.find((c) => c.id === lead.id);
      if (card) {
        card.customerName = lead.customerName;
        card.phoneNumber = lead.phoneNumber;
        card.assignedToUserId = lead.assignedToUserId;
        card.assignedToUserName = lead.assignedToUserName;
        card.version = lead.version;
        break;
      }
    }
  }

  private handleRealtimeCommentAdded(leadId: string): void {
    for (const col of this.columns) {
      const card = col.cards.find((c) => c.id === leadId);
      if (card) {
        card.commentCount++;
        break;
      }
    }
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.activeMenuCardId()) {
      this.closeActiveMenu();
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.activeMenuCardId()) {
      this.closeActiveMenu();
    }
  }

  async loadEmployees(): Promise<void> {
    try {
      const list = await this.employeeService.getEmployees();
      this.employees.set(list.filter((e) => e.isActive));
    } catch {
      // Non-admin users might not have access to employee list; gracefully ignore
      this.employees.set([]);
    }
  }

  async loadBoard(preserveNotice = false): Promise<void> {
    this.isLoadingBoard.set(true);
    if (!preserveNotice) {
      this.noticeMessage.set(null);
    }

    try {
      const filter = this.buildFilter();
      const summary = await this.kanbanService.getSummary(filter);
      this.summary.set(summary);

      // Load cards for each of the 6 columns in parallel
      await Promise.all(
        this.columns.map(async (col) => {
          col.isLoading = true;
          col.pageNumber = 1;
          try {
            const res = await this.kanbanService.getCards(col.status, {
              ...filter,
              pageNumber: 1,
              pageSize: col.pageSize,
            });
            col.cards = res.items;
            col.totalCount = res.totalCount;
            col.hasMore = col.cards.length < res.totalCount;
          } finally {
            col.isLoading = false;
          }
        }),
      );
    } catch (err: any) {
      this.noticeMessage.set('Failed to load Kanban board: ' + (err.error?.message || err.message));
    } finally {
      this.isLoadingBoard.set(false);
    }
  }

  async loadSummary(): Promise<void> {
    try {
      const filter = this.buildFilter();
      const summary = await this.kanbanService.getSummary(filter);
      this.summary.set(summary);
    } catch {
      // Ignore background summary refresh error
    }
  }

  async loadMoreCards(col: KanbanColumn): Promise<void> {
    if (col.isLoading || !col.hasMore) return;
    col.isLoading = true;

    try {
      const nextPage = col.pageNumber + 1;
      const filter = this.buildFilter();
      const res = await this.kanbanService.getCards(col.status, {
        ...filter,
        pageNumber: nextPage,
        pageSize: col.pageSize,
      });

      col.cards = [...col.cards, ...res.items];
      col.pageNumber = nextPage;
      col.totalCount = res.totalCount;
      col.hasMore = col.cards.length < res.totalCount;
    } catch (err: any) {
      this.noticeMessage.set('Failed to load more cards: ' + (err.error?.message || err.message));
    } finally {
      col.isLoading = false;
    }
  }

  onFilterChange(): void {
    if (this.filterTimeout) {
      clearTimeout(this.filterTimeout);
    }
    this.filterTimeout = setTimeout(() => {
      this.loadBoard();
    }, 300);
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.selectedAssignedUserId = null;
    this.loadBoard();
  }

  private buildFilter(): KanbanFilterParams {
    return {
      search: this.searchQuery.trim() || undefined,
      assignedToUserId: this.selectedAssignedUserId ?? undefined,
    };
  }

  getColumnCount(status: LeadStatus): number {
    const sum = this.summary();
    if (sum) {
      const found = sum.statusCounts.find((s) => s.status === status);
      if (found) return found.count;
    }
    const col = this.columns.find((c) => c.status === status);
    return col ? col.cards.length : 0;
  }

  totalBoardCount(): number {
    return this.summary()?.totalCount ?? 0;
  }

  // Card Drag & Drop
  async onCardDropped(
    event: CdkDragDrop<KanbanCardDto[], KanbanCardDto[], KanbanCardDto>,
    targetStatus: LeadStatus,
  ): Promise<void> {
    const card = event.item.data;
    if (!card) return;

    if (event.previousContainer === event.container) {
      // Reorder inside the same column
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
      return;
    }

    const originalStatus = card.status;
    const sourceContainerData = event.previousContainer.data;
    const targetContainerData = event.container.data;

    // 1. Optimistic UI Transfer
    transferArrayItem(
      sourceContainerData,
      targetContainerData,
      event.previousIndex,
      event.currentIndex,
    );
    card.status = targetStatus;

    // 2. Call backend status PATCH with expectedVersion and source: 'Kanban'
    try {
      const updated = await this.leadsService.updateLeadStatus(card.id, {
        targetStatus,
        expectedVersion: card.version,
        source: 'Kanban',
      });

      // Update card version on success
      card.version = updated.version;

      // Refresh column summary counts
      this.loadSummary();
    } catch (err: any) {
      // 3. Rollback on failure (e.g. 409 Conflict)
      transferArrayItem(
        targetContainerData,
        sourceContainerData,
        event.currentIndex,
        event.previousIndex,
      );
      card.status = originalStatus;

      const isConflict = err.status === 409;
      const message = isConflict
        ? `Lead "${card.customerName}" was modified by another user (conflict). Reloading board...`
        : `Failed to move lead "${card.customerName}": ` + (err.error?.message || err.message);

      this.noticeMessage.set(message);

      if (isConflict) {
        // Refresh board on conflict to re-sync
        this.loadBoard(true);
      }
    }
  }

  // Card Accessible Action Menu
  toggleMenu(cardId: string, event: MouseEvent): void {
    event.stopPropagation();
    if (this.activeMenuCardId() === cardId) {
      this.activeMenuCardId.set(null);
    } else {
      this.activeMenuCardId.set(cardId);
    }
  }

  closeActiveMenu(): void {
    this.activeMenuCardId.set(null);
  }

  async moveCardViaMenu(card: KanbanCardDto, targetStatus: LeadStatus, event: MouseEvent): Promise<void> {
    event.stopPropagation();
    this.closeActiveMenu();

    const sourceCol = this.columns.find((c) => c.status === card.status);
    const targetCol = this.columns.find((c) => c.status === targetStatus);
    if (!sourceCol || !targetCol) return;

    const sourceIndex = sourceCol.cards.findIndex((c) => c.id === card.id);
    if (sourceIndex === -1) return;

    const originalStatus = card.status;

    // Optimistic UI move
    sourceCol.cards.splice(sourceIndex, 1);
    targetCol.cards.unshift(card);
    card.status = targetStatus;

    try {
      const updated = await this.leadsService.updateLeadStatus(card.id, {
        targetStatus,
        expectedVersion: card.version,
        source: 'Kanban',
      });

      card.version = updated.version;
      this.loadSummary();
    } catch (err: any) {
      // Rollback
      const curIndex = targetCol.cards.findIndex((c) => c.id === card.id);
      if (curIndex !== -1) {
        targetCol.cards.splice(curIndex, 1);
      }
      sourceCol.cards.splice(sourceIndex, 0, card);
      card.status = originalStatus;

      const isConflict = err.status === 409;
      this.noticeMessage.set(
        isConflict
          ? `Lead was modified concurrently. Refreshing board...`
          : `Failed to move lead: ` + (err.error?.message || err.message),
      );
      if (isConflict) {
        this.loadBoard(true);
      }
    }
  }

  // Lead Detail Drawer
  async openLeadDrawer(card: KanbanCardDto): Promise<void> {
    this.closeActiveMenu();
    try {
      const lead = await this.leadsService.getLeadById(card.id);
      this.selectedLead.set(lead);
    } catch (err: any) {
      this.noticeMessage.set('Failed to open lead details: ' + (err.error?.message || err.message));
    }
  }

  closeLeadDrawer(): void {
    this.selectedLead.set(null);
  }

  onLeadDrawerUpdated(updated: LeadDto): void {
    // Update card in columns
    for (const col of this.columns) {
      const idx = col.cards.findIndex((c) => c.id === updated.id);
      if (idx !== -1) {
        if (col.status === updated.status) {
          // In same column: update details
          col.cards[idx].customerName = updated.customerName;
          col.cards[idx].phoneNumber = updated.phoneNumber;
          col.cards[idx].assignedToUserName = updated.assignedToUserName;
          col.cards[idx].assignedToUserId = updated.assignedToUserId;
          col.cards[idx].version = updated.version;
        } else {
          // Moved status: remove from current column and insert into new column
          const [card] = col.cards.splice(idx, 1);
          card.status = updated.status;
          card.customerName = updated.customerName;
          card.phoneNumber = updated.phoneNumber;
          card.assignedToUserName = updated.assignedToUserName;
          card.assignedToUserId = updated.assignedToUserId;
          card.version = updated.version;
          const targetCol = this.columns.find((c) => c.status === updated.status);
          if (targetCol) {
            targetCol.cards.unshift(card);
          }
        }
        break;
      }
    }
    this.loadSummary();
  }

  getSourceLabel(source: number): string {
    switch (source) {
      case 1:
        return 'WhatsApp';
      case 2:
        return 'Manual';
      case 3:
        return 'WebForm';
      case 4:
        return 'Referral';
      case 5:
        return 'Other';
      default:
        return 'Lead';
    }
  }

  getAvatarInitial(name?: string): string {
    if (!name || !name.trim()) return '?';
    return name.trim().charAt(0).toUpperCase();
  }

  formatCardDate(isoDate: string | null | undefined): string {
    if (!isoDate) return '15 Nov 2026';
    try {
      const d = new Date(isoDate);
      return d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return '15 Nov 2026';
    }
  }
}

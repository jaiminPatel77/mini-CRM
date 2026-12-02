import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CommentDto } from '../../core/models/leads.models';
import { AuthService } from '../../core/services/auth.service';
import { LeadsService } from '../../core/services/leads.service';
import { SignalRService } from '../../core/services/signalr.service';
import { Subscription } from 'rxjs';

interface FeedCommentItem {
  id: string;
  leadId: string;
  leadName: string;
  authorName: string;
  body: string;
  createdAt: string;
}

@Component({
  selector: 'app-comments-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Team Comments & Notes</h1>
          <p class="text-xs text-slate-500">Internal company notes, discussions, and mention threads (strictly private to team)</p>
        </div>
        <div class="flex items-center gap-2">
          <span class="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            &#x1F512; Company Private (Never sent to WhatsApp)
          </span>
        </div>
      </div>

      <!-- Error / Success Notices -->
      @if (errorMessage()) {
        <div class="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200">
          {{ errorMessage() }}
        </div>
      }
      @if (successMessage()) {
        <div class="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700 border border-emerald-200">
          {{ successMessage() }}
        </div>
      }

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Feed Column (7 cols) -->
        <div class="space-y-4 lg:col-span-7">
          <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <span class="text-xs font-bold uppercase tracking-wider text-slate-400">Discussion Feed</span>
              <span class="text-xs text-slate-400">{{ commentsList().length }} Notes Recorded</span>
            </div>

            <div class="mt-4 space-y-4">
              @for (comment of commentsList(); track comment.id) {
                <div class="rounded-xl border border-slate-100 bg-slate-50/50 p-4 hover:bg-slate-50 transition-colors">
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-2.5">
                      <div class="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 font-bold text-xs text-blue-700">
                        {{ comment.authorName.charAt(0) }}
                      </div>
                      <div>
                        <div class="font-bold text-xs text-slate-900">{{ comment.authorName }}</div>
                        <div class="text-[10px] text-slate-400">{{ formatTimeAgo(comment.createdAt) }}</div>
                      </div>
                    </div>
                    <a routerLink="/leads" class="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-100">
                      {{ comment.leadName }}
                    </a>
                  </div>

                  <!-- Body with sanitized text -->
                  <div class="mt-3 text-xs text-slate-700 leading-relaxed font-sans whitespace-pre-wrap">
                    {{ comment.body }}
                  </div>
                </div>
              } @empty {
                <div class="py-12 text-center text-xs text-slate-400">
                  No internal notes recorded yet. Compose a note on the right!
                </div>
              }
            </div>
          </div>
        </div>

        <!-- Composer Column (5 cols) -->
        <div class="space-y-4 lg:col-span-5">
          <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 class="text-sm font-bold text-slate-900">Add Internal Note</h2>
              <span class="text-[10px] text-slate-400">Markdown supported</span>
            </div>

            <div class="mt-4 space-y-3">
              <!-- Lead Selector -->
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Target Lead / Customer</label>
                <select
                  [(ngModel)]="selectedLeadId"
                  class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  <option value="" disabled selected>-- Select a Lead --</option>
                  @for (lead of leads(); track lead.leadId) {
                    <option [value]="lead.leadId">{{ lead.customerName }} ({{ lead.phoneNumber || 'No phone' }})</option>
                  }
                </select>
              </div>

              <!-- Note Textarea -->
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Note Content</label>
                <div class="rounded-lg border border-slate-200 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 overflow-hidden">
                  <textarea
                    [(ngModel)]="noteBody"
                    rows="5"
                    placeholder="Add an internal comment or mention a team member..."
                    class="w-full p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none resize-none"
                  ></textarea>

                  <!-- Formatting Toolbar (B, I, Quote, Mention) -->
                  <div class="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-xs text-slate-500">
                    <div class="flex items-center gap-2">
                      <button type="button" (click)="insertFormat('**')" class="font-bold hover:text-slate-900 px-1" title="Bold">B</button>
                      <button type="button" (click)="insertFormat('*')" class="italic hover:text-slate-900 px-1" title="Italic">I</button>
                      <button type="button" (click)="insertFormat('> ')" class="hover:text-slate-900 px-1" title="Quote">&ldquo;</button>
                      <button type="button" (click)="insertFormat('@')" class="hover:text-slate-900 px-1" title="Mention">&#64;</button>
                    </div>
                    <span class="text-[10px] text-slate-400">Plaintext Safe</span>
                  </div>
                </div>
              </div>

              <!-- Action Buttons -->
              <div class="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  (click)="clearForm()"
                  class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  (click)="submitNote()"
                  [disabled]="isSubmitting() || !selectedLeadId || !noteBody.trim()"
                  class="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
                >
                  {{ isSubmitting() ? 'Posting...' : 'Post Note' }}
                </button>
              </div>
            </div>
          </div>

          <!-- Privacy Notice Card -->
          <div class="rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-xs text-blue-900">
            <div class="font-bold mb-1">Company-Private Note Engine</div>
            <p class="text-blue-800/80 leading-relaxed text-[11px]">
              Notes added here are permanently recorded in the lead audit timeline and shared only with verified members of your company. They are never transmitted over WhatsApp.
            </p>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class CommentsPageComponent implements OnInit, OnDestroy {
  private readonly leadsService = inject(LeadsService);
  private readonly signalR = inject(SignalRService);
  readonly auth = inject(AuthService);

  /** Leads the user may post on (most recent first; Employees only get their assigned leads from the API). */
  readonly leads = signal<{ leadId: string; customerName: string; phoneNumber?: string }[]>([]);
  readonly commentsList = signal<FeedCommentItem[]>([]);
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  selectedLeadId = '';
  noteBody = '';

  private commentSub: Subscription | null = null;

  async ngOnInit(): Promise<void> {
    await this.loadData();

    // Live updates: notes posted by teammates (or from the lead drawer) appear without a reload.
    this.commentSub = this.signalR.leadCommentAdded$.subscribe((c) => {
      if (this.commentsList().some((item) => item.id === c.commentId)) return;
      const leadName = this.leads().find((l) => l.leadId === c.leadId)?.customerName ?? 'Lead';
      this.commentsList.update((prev) => [
        { id: c.commentId, leadId: c.leadId, leadName, authorName: c.authorUserName || 'Team Member', body: c.body, createdAt: c.createdAt },
        ...prev,
      ]);
    });
  }

  ngOnDestroy(): void {
    this.commentSub?.unsubscribe();
  }

  async loadData(): Promise<void> {
    this.errorMessage.set(null);
    try {
      // One request each: the team feed (company-wide, newest first) and the lead picker.
      const [feed, page] = await Promise.all([
        this.leadsService.getRecentComments(50),
        this.leadsService.getLeads({ pageNumber: 1, pageSize: 100, sortBy: 'createdAt', sortDescending: true }),
      ]);

      this.leads.set(page.items.map((l) => ({ leadId: l.id, customerName: l.customerName, phoneNumber: l.phoneNumber })));
      if (page.items.length > 0 && !this.selectedLeadId) {
        this.selectedLeadId = page.items[0].id;
      }

      this.commentsList.set(
        feed.map((c) => ({
          id: c.commentId,
          leadId: c.leadId,
          leadName: c.leadCustomerName,
          authorName: c.authorUserName || 'Team Member',
          body: c.body,
          createdAt: c.createdAt,
        })),
      );
    } catch {
      this.errorMessage.set('Failed to load team notes. Please refresh the page.');
    }
  }

  insertFormat(prefix: string): void {
    this.noteBody = (this.noteBody || '') + prefix;
  }

  clearForm(): void {
    this.noteBody = '';
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }

  async submitNote(): Promise<void> {
    if (!this.selectedLeadId || !this.noteBody.trim()) {
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    try {
      const created = await this.leadsService.addComment(this.selectedLeadId, this.noteBody.trim());
      const selectedLead = this.leads().find((l) => l.leadId === this.selectedLeadId);

      this.commentsList.update((prev) => [
        {
          id: created.commentId,
          leadId: this.selectedLeadId,
          leadName: selectedLead?.customerName || 'Selected Lead',
          authorName: this.auth.currentUser()?.fullName || 'Me',
          body: created.body,
          createdAt: created.createdAt,
        },
        ...prev,
      ]);

      this.noteBody = '';
      this.successMessage.set('Note posted successfully to lead activity timeline!');
      setTimeout(() => this.successMessage.set(null), 4000);
    } catch (err: any) {
      this.errorMessage.set(err?.error?.message || 'Failed to post note. Please try again.');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  formatTimeAgo(isoDate: string): string {
    try {
      const diff = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);
      if (diff < 60) return 'just now';
      if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
      if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
      return `${Math.floor(diff / 86400)}d ago`;
    } catch {
      return '';
    }
  }
}

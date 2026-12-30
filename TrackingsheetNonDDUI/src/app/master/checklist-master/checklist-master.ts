import {
  Component,
  OnInit,
  OnDestroy,
  HostListener,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import {
  Subject,
  Subscription,
  debounceTime,
  distinctUntilChanged,
  finalize,
  takeUntil
} from 'rxjs';

import {
  MasterProject,
  ChecklistMaster,
  SaveChecklistMasterRequest
} from '../models/trackingsheet-master.model';
import {
  TrackingsheetMasterService
} from '../services/trackingsheet-master.service';

export interface ChecklistFormModel {
  checklist: string;
  clientName: string; // Category
  status: string;
}

@Component({
  selector: 'app-checklist-master',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule
  ],
  templateUrl: './checklist-master.html',
  styleUrls: ['./checklist-master.css']
})
export class ChecklistMasterComponent
  implements OnInit, OnDestroy {

  // PROJECT AND CHECKLIST DATA
  projects: MasterProject[] = [];
  checklistList: ChecklistMaster[] = [];
  selectedProjectId: number | null = null;
  editingChecklistId: number | null = null;

  // SEARCH AND PAGINATION
  searchText: string = '';
  pageNumber: number = 1;
  pageSize: number = 20;
  totalRecords: number = 0;
  totalPages: number = 0;
  pageSizes: number[] = [10, 20, 50, 100];
  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();
  private gridSubscription?: Subscription;
  private editSubscription?: Subscription;

  // LOADING AND MESSAGE VARIABLES
  isLoading: boolean = false;
  isProjectsLoading: boolean = false;
  isEditLoading: boolean = false;
  isSaving: boolean = false;
  isDeleting: boolean = false;
  successMessage: string = '';
  errorMessage: string = '';
  gridError: string = '';

  // ACTION MENU
  activeActionId: number | null = null;
  activeActionRow: ChecklistMaster | null = null;
  menuTop: number = 0;
  menuLeft: number = 0;

  // DELETE CONFIRMATION
  showDeletePopup: boolean = false;
  selectedDeleteChecklist: ChecklistMaster | null = null;

  // FORM MODEL
  formData: ChecklistFormModel = this.createEmptyForm();

  constructor(
    private masterService: TrackingsheetMasterService,
    private cdr: ChangeDetectorRef
  ) { }

  // 1. PAGE LOAD
  ngOnInit(): void {
    this.loadProjects();
    this.loadChecklists();

    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(value => {
      this.searchText = value;
      this.pageNumber = 1;
      this.loadChecklists();
    });
  }

  // 2. LOAD PROJECT DROPDOWN
  loadProjects(): void {
    console.time('GetProjects API');
    this.isProjectsLoading = true;

    this.masterService.getProjects().pipe(
      takeUntil(this.destroy$),
      finalize(() => {
        this.isProjectsLoading = false;
        console.timeEnd('GetProjects API');
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: response => {
        console.log('Projects Response:', response);
        this.projects = response;
      },
      error: error => {
        console.error('Projects API Error:', error);
        this.errorMessage = this.getErrorMessage(
          error,
          'Unable to load projects.'
        );
      }
    });
  }

  // 3. PROJECT CHANGE EVENT
  onProjectChange(): void {
    this.clearMessages();
    this.closeActionMenu();
    this.editingChecklistId = null;
    this.formData = this.createEmptyForm();
    this.pageNumber = 1;
    this.loadChecklists();
  }

  // 4. LOAD GRID DATA
  loadChecklists(): void {
    this.gridSubscription?.unsubscribe();

    this.isLoading = true;
    this.gridError = '';

    this.closeActionMenu();

    this.gridSubscription = this.masterService
      .getChecklists({
        projectID: this.selectedProjectId,
        searchText: this.searchText,
        pageNumber: this.pageNumber,
        pageSize: this.pageSize
      })
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.isLoading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: response => {
          console.log('Checklist Grid Response:', response);
          this.checklistList = response.data ?? [];
          this.totalRecords = response.totalRecords;
          this.totalPages = response.totalPages;
          this.pageNumber = response.pageNumber;
          this.pageSize = response.pageSize;
          this.cdr.markForCheck();
        },
        error: error => {
          this.checklistList = [];
          this.totalRecords = 0;
          this.totalPages = 0;

          this.gridError = this.getErrorMessage(
            error,
            'Unable to load checklist records.'
          );

          this.cdr.markForCheck();
        }
      });
  }

  // 5. COMMON SEARCH
  onSearchChange(value: string): void {
    this.searchText = value;
    this.searchSubject.next(value);
  }

  clearSearch(): void {
    this.searchText = '';
    this.pageNumber = 1;
    this.searchSubject.next('');
    this.loadChecklists();
  }

  // 6. PAGINATION
  onPageSizeChange(): void {
    this.pageNumber = 1;
    this.loadChecklists();
  }

  goToPage(page: number): void {
    if (
      page < 1 ||
      page > this.totalPages ||
      page === this.pageNumber
    ) {
      return;
    }

    this.pageNumber = page;
    this.loadChecklists();
  }

  get startRecord(): number {
    return this.totalRecords === 0
      ? 0
      : (this.pageNumber - 1) * this.pageSize + 1;
  }

  get endRecord(): number {
    return Math.min(
      this.pageNumber * this.pageSize,
      this.totalRecords
    );
  }

  get pageNumbers(): number[] {
    const start = Math.max(
      1,
      Math.min(
        this.pageNumber - 2,
        this.totalPages - 4
      )
    );
    const end = Math.min(
      this.totalPages,
      start + 4
    );
    const pages: number[] = [];
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }

  // 7. SAVE AND UPDATE CHECKLIST
  saveChecklist(): void {
    this.clearMessages();

    if (
      this.isSaving ||
      this.isEditLoading ||
      this.isDeleting
    ) {
      return;
    }
    if (!this.selectedProjectId) {
      this.errorMessage = 'Please select project.';
      return;
    }
    const trimmedChecklist = this.formData.checklist?.trim() ?? '';
    if (!trimmedChecklist) {
      this.errorMessage = 'Please enter checklist.';
      return;
    }
    const checklistId = this.editingChecklistId;
    const isEdit = checklistId !== null;
    const request: SaveChecklistMasterRequest = {
      checklistMID: isEdit ? checklistId : 0,
      projectID: this.selectedProjectId,
      checklist: trimmedChecklist,
      clientName: this.cleanValue(this.formData.clientName),
      status: this.cleanValue(this.formData.status)
    };
    this.isSaving = true;
    const apiRequest = isEdit
      ? this.masterService.updateChecklist(checklistId!, request)
      : this.masterService.saveChecklist(request);

    apiRequest.pipe(
      takeUntil(this.destroy$),
      finalize(() => {
        this.isSaving = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: response => {
        if (!response.isSuccess) {
          this.errorMessage = response.message;
          return;
        }

        this.successMessage = response.message;
        this.editingChecklistId = null;
        this.formData = this.createEmptyForm();
        if (!isEdit) {
          this.pageNumber = 1;
          this.searchText = '';
          this.searchSubject.next('');
        }
        this.loadChecklists();
      },
      error: error => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Unable to save checklist details.'
        );
      }
    });
  }

  // 8. EDIT CHECKLIST
  editChecklist(row: ChecklistMaster): void {
    this.closeActionMenu();
    this.clearMessages();

    if (
      this.isSaving ||
      this.isEditLoading ||
      this.isDeleting
    ) {
      return;
    }

    this.editSubscription?.unsubscribe();
    this.isEditLoading = true;

    this.editSubscription = this.masterService
      .getChecklistById(row.checklistMID)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.isEditLoading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: item => {
          this.editingChecklistId = item.checklistMID;
          this.selectedProjectId = item.projectID;

          this.formData = {
            checklist: item.checklist ?? '',
            clientName: item.clientName ?? '',
            status: item.status ?? ''
          };

          this.pageNumber = 1;
          this.searchText = '';
          this.searchSubject.next('');
          this.loadChecklists();
          this.cdr.markForCheck();

          document
            .getElementById('checklist-form')
            ?.scrollIntoView({
              behavior: 'smooth',
              block: 'start'
            });
        },
        error: error => {
          this.errorMessage = this.getErrorMessage(
            error,
            'Unable to load checklist details.'
          );
        }
      });
  }

  // 9. RESET / CANCEL EDIT
  resetForm(): void {
    this.clearMessages();
    this.closeActionMenu();
    this.editSubscription?.unsubscribe();

    this.selectedProjectId = null;
    this.editingChecklistId = null;
    this.formData = this.createEmptyForm();

    this.searchText = '';
    this.searchSubject.next('');
    this.pageNumber = 1;
    this.loadChecklists();
  }

  private createEmptyForm(): ChecklistFormModel {
    return {
      checklist: '',
      clientName: '',
      status: ''
    };
  }

  private cleanValue(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  // 10. THREE-DOT ACTION MENU
  toggleActionMenu(
    row: ChecklistMaster,
    event: MouseEvent
  ): void {
    event.stopPropagation();

    if (this.activeActionId === row.checklistMID) {
      this.closeActionMenu();
      return;
    }

    const button = event.currentTarget as HTMLElement;
    const rect = button.getBoundingClientRect();

    this.menuLeft = Math.max(
      8,
      Math.min(
        rect.left,
        window.innerWidth - 158
      )
    );

    this.menuTop =
      rect.bottom + 95 > window.innerHeight
        ? Math.max(8, rect.top - 95)
        : rect.bottom + 4;

    this.activeActionId = row.checklistMID;
    this.activeActionRow = row;
  }

  closeActionMenu(): void {
    this.activeActionId = null;
    this.activeActionRow = null;
  }

  @HostListener('document:click')
  onOutsideClick(): void {
    this.closeActionMenu();
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  onWindowChange(): void {
    this.closeActionMenu();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeActionMenu();
    this.closeDeletePopup();
  }

  // 11. OPEN DELETE CONFIRMATION
  deleteChecklist(row: ChecklistMaster): void {
    this.closeActionMenu();
    this.clearMessages();

    this.selectedDeleteChecklist = row;
    this.showDeletePopup = true;
  }

  closeDeletePopup(): void {
    if (this.isDeleting) {
      return;
    }

    this.showDeletePopup = false;
    this.selectedDeleteChecklist = null;
  }

  // 12. CONFIRM DELETE
  confirmDelete(): void {
    const item = this.selectedDeleteChecklist;

    if (!item || !item.projectID) {
      this.errorMessage = 'Invalid checklist or project details.';
      return;
    }

    if (this.isDeleting || this.isSaving) {
      return;
    }

    this.isDeleting = true;

    this.masterService.deleteChecklist(
      item.checklistMID,
      item.projectID
    )
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.isDeleting = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: response => {
          if (!response.isSuccess) {
            this.errorMessage = response.message;
            return;
          }

          this.showDeletePopup = false;
          this.selectedDeleteChecklist = null;

          if (this.editingChecklistId === item.checklistMID) {
            this.editingChecklistId = null;
            this.formData = this.createEmptyForm();
          }

          this.successMessage = response.message;
          this.loadChecklists();
        },
        error: error => {
          this.errorMessage = this.getErrorMessage(
            error,
            'Unable to delete checklist.'
          );
        }
      });
  }

  // 13. REFRESH GRID
  refreshGrid(): void {
    this.clearMessages();
    this.loadChecklists();
  }

  trackByChecklistId(
    index: number,
    item: ChecklistMaster
  ): number {
    return item.checklistMID;
  }

  // 14. MESSAGE HANDLING
  clearMessages(): void {
    this.successMessage = '';
    this.errorMessage = '';
  }

  private getErrorMessage(
    error: any,
    fallback: string
  ): string {
    if (error?.status === 401) {
      return 'Authentication required. Please log in again.';
    }

    if (error?.status === 403) {
      return 'You do not have permission for this operation.';
    }

    return error?.error?.message ||
      error?.error?.title ||
      (error instanceof Error
        ? error.message
        : fallback);
  }

  // 15. COMPONENT CLEANUP
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.searchSubject.complete();
    this.gridSubscription?.unsubscribe();
    this.editSubscription?.unsubscribe();
  }
}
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
  switchMap,
  finalize,
  takeUntil
} from 'rxjs';

import {
  MasterProject,
  ClientMasterField,
  ClientMaster,
  SaveClientMasterRequest,
  ClientFieldKey
} from '../models/trackingsheet-master.model';
import {
  TrackingsheetMasterService
} from '../services/trackingsheet-master.service';

@Component({
  selector: 'app-client-master',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule
  ],
  templateUrl: './client-master.html',
  styleUrls: ['./client-master.css']
})
export class ClientMasterComponent
  implements OnInit, OnDestroy {
  // PROJECT AND CLIENT DATA
  projects: MasterProject[] = [];
  visibleFields: ClientMasterField[] = [];
  clientList: ClientMaster[] = [];
  selectedProjectId: number | null = null;
  editingClientId: number | null = null;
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
  private fieldsSubscription?: Subscription;
  private editSubscription?: Subscription;
  // LOADING AND MESSAGE VARIABLES
  isLoading: boolean = false;
  isProjectsLoading: boolean = false;
  isFieldsLoading: boolean = false;
  isEditLoading: boolean = false;
  isSaving: boolean = false;
  isDeleting: boolean = false;
  successMessage: string = '';
  errorMessage: string = '';
  gridError: string = '';
  // ACTION MENU
  activeActionId: number | null = null;
  activeActionRow: ClientMaster | null = null;
  menuTop: number = 0;
  menuLeft: number = 0;
  // DELETE CONFIRMATION
  showDeletePopup: boolean = false;
  selectedDeleteClient: ClientMaster | null = null;
  // DYNAMIC FIELD MAPPING
  private readonly fieldMap:
    Record<string, ClientFieldKey> = {

      ClientName: 'clientName',
      ClientCode: 'clientCode',
      Delivery: 'delivery',
      FloodMap: 'floodMap',
      Product_Type: 'product_Type',
      Software: 'software',
      AerialMapfromACI: 'aerialMapfromACI',
      EffectiveFromDate: 'effectiveFromDate',
      Process: 'process',
      Credits: 'credits'
    };

  formData: Record<ClientFieldKey, string | null> =
    this.createEmptyForm();
  constructor(
    private masterService: TrackingsheetMasterService,
    private cdr: ChangeDetectorRef
  ) { }
  // 1. PAGE LOAD
  ngOnInit(): void {
    this.loadProjects();
    this.loadClients();
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(value => {
      this.searchText = value;
      this.pageNumber = 1;
      this.loadClients();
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
    this.editingClientId = null;
    this.visibleFields = [];
    this.formData = this.createEmptyForm();
    this.pageNumber = 1;
    this.fieldsSubscription?.unsubscribe();
    if (this.selectedProjectId !== null) {
      this.loadClientFields(
        this.selectedProjectId
      );
    }
    this.loadClients();
  }
  // 4. LOAD PROJECT-WISE FIELDS

 loadClientFields(projectId: number): void {
  this.fieldsSubscription?.unsubscribe();
  this.isFieldsLoading = true;
  this.fieldsSubscription = this.masterService
    .getClientFields(projectId)
    .pipe(
      takeUntil(this.destroy$),
      finalize(() => {
        this.isFieldsLoading = false;
        this.cdr.markForCheck();
      })
    )
    .subscribe({
      next: response => {
        this.visibleFields =
          this.prepareFields(response);
        console.log('Client Fields:', response);
        this.cdr.markForCheck();
      },

      error: error => {
        this.visibleFields = [];
        this.errorMessage = this.getErrorMessage(
          error,
          'Unable to load project fields.'
        );
        this.cdr.markForCheck();
      }
    });
}

  private prepareFields(
    fields: ClientMasterField[]
  ): ClientMasterField[] {
    return fields
      .filter(field =>
        Object.prototype.hasOwnProperty.call(
          this.fieldMap,
          field.fieldName
        )
      )
      .sort((a, b) =>
        a.displayOrder - b.displayOrder
      );

  }
  getFieldKey(fieldName: string): ClientFieldKey {
    return this.fieldMap[fieldName];
  }
  //  LOAD GRID DATA
  loadClients(): void {

  this.gridSubscription?.unsubscribe();

  this.isLoading = true;
  this.gridError = '';

  this.closeActionMenu();

  this.gridSubscription = this.masterService
    .getClients({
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
        console.log('Client Grid Response:', response);
        this.clientList = response.data ?? [];
        this.totalRecords = response.totalRecords;
        this.totalPages = response.totalPages;
        this.pageNumber = response.pageNumber;
        this.pageSize = response.pageSize;
        this.cdr.markForCheck();
      },
      error: error => {
        this.clientList = [];
        this.totalRecords = 0;
        this.totalPages = 0;
        this.gridError = this.getErrorMessage(
          error,
          'Unable to load client records.'
        );
        this.cdr.markForCheck();
      }
    });
}

  // 6. COMMON SEARCH

  onSearchChange(value: string): void {
    this.searchText = value;
    this.searchSubject.next(value);
  }

  clearSearch(): void {
    this.searchText = '';
    this.pageNumber = 1;
    this.searchSubject.next('');
    this.loadClients();
  }

  // 7. PAGINATION
  onPageSizeChange(): void {
    this.pageNumber = 1;
    this.loadClients();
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
    this.loadClients();
  }


  get startRecord(): number {
    return this.totalRecords === 0? 0 : (this.pageNumber - 1) * this.pageSize + 1;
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


  // 8. SAVE AND UPDATE CLIENT


  saveClient(): void {
    this.clearMessages();
    if (
      this.isSaving ||
      this.isFieldsLoading ||
      this.isEditLoading ||
      this.isDeleting
    ) {
      return;
    }
    if (!this.selectedProjectId) {
      this.errorMessage =
        'Please select project.';
      return;
    }

    if (this.visibleFields.length === 0) {
      this.errorMessage =
        'Project fields are not available.';
      return;
    }
    // Validate required fields returned by API
    for (const field of this.visibleFields) {
      const key = this.getFieldKey(
        field.fieldName
      );
      if (
        field.isRequired &&
        !this.formData[key]?.trim()
      ) {
        this.errorMessage =
          `Please enter ${field.fieldLabel}.`;
        return;
      }
    }
    const request: SaveClientMasterRequest = {
      projectID: this.selectedProjectId,
      ...this.createEmptyForm()

    };

    // Submit only applicable fields.   // Non-applicable fields remain null.
    for (const field of this.visibleFields) {

      const key = this.getFieldKey(
        field.fieldName
      );

      const value = this.formData[key]?.trim();

      request[key] = value || null;

    }

    const clientId = this.editingClientId;

    const isEdit = clientId !== null;

    this.isSaving = true;

    const apiRequest = isEdit
      ? this.masterService.updateClient(
        clientId!,
        request
      )
      : this.masterService.saveClient(request);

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

        this.editingClientId = null;

        this.formData = this.createEmptyForm();

        if (!isEdit) {

          this.pageNumber = 1;

          this.searchText = '';

          this.searchSubject.next('');

        }

        // Keep the current project selected
        // and refresh its records.

        this.loadClients();

      },

      error: error => {

        this.errorMessage =
          this.getErrorMessage(
            error,
            'Unable to save client details.'
          );

      }

    });

  }


  // ==========================================
  // 9. EDIT CLIENT
  // ==========================================

  editClient(row: ClientMaster): void {

    this.closeActionMenu();

    this.clearMessages();

    if (
      this.isSaving ||
      this.isEditLoading ||
      this.isDeleting
    ) {

      return;

    }

    this.fieldsSubscription?.unsubscribe();

    this.editSubscription?.unsubscribe();

    this.isEditLoading = true;

    this.editSubscription =
      this.masterService
        .getClientById(row.clientID)
        .pipe(

          switchMap(client => {

            if (!client.projectID) {

              throw new Error(
                'Client does not have a valid project.'
              );

            }

            return this.masterService
              .getClientFields(client.projectID)
              .pipe(

                // Combine client and field responses

                switchMap(fields => {

                  return [{
                    client,
                    fields
                  }];

                })

              );

          }),

          takeUntil(this.destroy$),

          finalize(() => {
            this.isEditLoading = false;
          })

        )
        .subscribe({

          next: result => {

            const client = result.client;

            this.editingClientId =
              client.clientID;

            this.selectedProjectId =
              client.projectID;

            this.visibleFields =
              this.prepareFields(result.fields);

            this.formData = {

              clientName: client.clientName,

              clientCode: client.clientCode,

              delivery: client.delivery,

              floodMap: client.floodMap,

              product_Type: client.product_Type,

              software: client.software,

              aerialMapfromACI:
                client.aerialMapfromACI,

              effectiveFromDate:
                client.effectiveFromDate
                  ? client.effectiveFromDate
                    .substring(0, 10)
                  : null,

              process: client.process,

              credits: client.credits

            };

            this.pageNumber = 1;

            this.searchText = '';

            this.searchSubject.next('');

            this.loadClients();

            document
              .getElementById('client-form')
              ?.scrollIntoView({

                behavior: 'smooth',

                block: 'start'

              });

          },

          error: error => {

            this.errorMessage =
              this.getErrorMessage(
                error,
                'Unable to load client details.'
              );

          }

        });

  }


  // ==========================================
  // 10. RESET / CANCEL EDIT
  // ==========================================

  resetForm(): void {

    this.clearMessages();

    this.closeActionMenu();

    this.fieldsSubscription?.unsubscribe();

    this.editSubscription?.unsubscribe();

    this.selectedProjectId = null;

    this.editingClientId = null;

    this.visibleFields = [];

    this.formData = this.createEmptyForm();

    this.searchText = '';

    this.searchSubject.next('');

    this.pageNumber = 1;

    this.loadClients();

  }


  private createEmptyForm():
    Record<ClientFieldKey, string | null> {

    return {

      clientName: null,

      clientCode: null,

      delivery: null,

      floodMap: null,

      product_Type: null,

      software: null,

      aerialMapfromACI: null,

      effectiveFromDate: null,

      process: null,

      credits: null

    };

  }


  // ==========================================
  // 11. THREE-DOT ACTION MENU
  // ==========================================

  toggleActionMenu(
    row: ClientMaster,
    event: MouseEvent
  ): void {

    event.stopPropagation();

    if (this.activeActionId === row.clientID) {

      this.closeActionMenu();

      return;

    }

    const button =
      event.currentTarget as HTMLElement;

    const rect =
      button.getBoundingClientRect();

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

    this.activeActionId = row.clientID;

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


  // ==========================================
  // 12. OPEN DELETE CONFIRMATION
  // ==========================================

  deleteClient(row: ClientMaster): void {

    this.closeActionMenu();

    this.clearMessages();

    this.selectedDeleteClient = row;

    this.showDeletePopup = true;

  }


  closeDeletePopup(): void {

    if (this.isDeleting) {

      return;

    }

    this.showDeletePopup = false;

    this.selectedDeleteClient = null;

  }


  // ==========================================
  // 13. CONFIRM DELETE
  // ==========================================

  confirmDelete(): void {

    const client = this.selectedDeleteClient;

    if (!client || !client.projectID) {

      this.errorMessage =
        'Invalid client or project details.';

      return;

    }

    if (this.isDeleting || this.isSaving) {

      return;

    }

    this.isDeleting = true;

    this.masterService.deleteClient(

      client.clientID,

      client.projectID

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

          this.selectedDeleteClient = null;

          if (
            this.editingClientId === client.clientID
          ) {

            this.editingClientId = null;

            this.formData = this.createEmptyForm();

          }

          this.successMessage = response.message;

          this.loadClients();

        },

        error: error => {

          this.errorMessage =
            this.getErrorMessage(
              error,
              'Unable to delete client.'
            );

        }

      });

  }


  // ==========================================
  // 14. REFRESH GRID
  // ==========================================

  refreshGrid(): void {

    this.clearMessages();

    this.loadClients();

  }


  trackByClientId(
    index: number,
    client: ClientMaster
  ): number {

    return client.clientID;

  }


  // ==========================================
  // 15. MESSAGE HANDLING
  // ==========================================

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


  // ==========================================
  // 16. COMPONENT CLEANUP
  // ==========================================

  ngOnDestroy(): void {

    this.destroy$.next();

    this.destroy$.complete();

    this.searchSubject.complete();

    this.gridSubscription?.unsubscribe();

    this.fieldsSubscription?.unsubscribe();

    this.editSubscription?.unsubscribe();

  }

}
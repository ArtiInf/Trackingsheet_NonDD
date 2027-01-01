import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, NavigationEnd } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { filter, finalize } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { AuthService } from '../services/login.service';
import { ClientMaster, ClientCodeOption } from './models/client-master.model';
import { ClientMasterService } from './services/client-master.service';

import { FeedbackProcess } from '../FeedbackProcess/FeedbackProcess.component';

import { ViewChild, ElementRef } from '@angular/core';

export interface DynamicGridColumn {
  fieldConfigId: number;
  key: string;
  label: string;
  dataType: string;
  options: string[];
  isRequired: boolean;
}

@Component({
  selector: 'app-valuation-sheet',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, FeedbackProcess],
  templateUrl: './valuation-sheet.html',
  styleUrls: ['./valuation-sheet.css']
})


export class ValuationSheet implements OnInit, OnDestroy {

  private statusBackupMap = new Map<string, any>();
  private pendingStatusRowIndex: number = -1;
  private pendingStatusColKey: string = '';
  private previousStatusValue: any = '';
  private feedbackAlreadySaved: boolean = false;
  currentFeedbackPqa: string = '';

  private statusFlowQueue: Array<'rejection' | 'tat' | 'feedback'> = [];
  private statusFlowConfirmed: boolean = false;

  isLoadingProcessTypes: boolean = false;
  isProcessTypePopupOpen: boolean = false;
  processTypeList: any[] = [];
  selectedProcessTypeId: any = '';
  pendingSecondReviewerRowIndex: number = -1;
  pendingSecondReviewerColKey: string = '';

  private openFeedbackAfterRejection: boolean = false;
  feedbackTargetRowIndex: number = -1;
  private feedbackTargetColKey: string = '';

  private pendingRejectionReason: string = '';
  private rejectionFlowMode: 'rejection-only' | 'reason-then-rejection' = 'rejection-only';

  private readonly cacheKey = 'cached_valuation_state';
  private isComponentReady: boolean = false;

  isSystemTimePopupOpen: boolean = false;
  systemTimeRowIndex: number = -1;
  popupSystemReceivedTime: string = '';
  popupSystemDeliveredTime: string = '';

  systemTimeStatusColKey: string = '';
  systemTimeStatusSelectEl: HTMLSelectElement | null = null;

  previousSecondReviewStatus: string = '';
  previousSecondReviewEndDate: string = '';
  previousSecondReviewTat: string = '';

  clientMasterList: ClientMaster[] = [];
  clientCodeOptions: ClientCodeOption[] = [];
  productTypeOptions: string[] = [];

  projectId: number = 0;
  selectedProjectName: string = '';
  selectedFromDate: string = '';
  selectedToDate: string = '';
  today: string = new Date().toISOString().split('T')[0];

  dynamicColumns: DynamicGridColumn[] = [];
  objectKeys: string[] = [];
  trackingData: any[] = [];
  originalTrackingData: any[] = [];
  searchText: string = '';

  isLoading: boolean = false;
  isRefreshing: boolean = false;
  loadingMessage: string = 'Loading valuation data...';
  isProjectManager: boolean = false;
  projectUserCodes: string[] = [];
  loggedInUserCode: string = '';
  loggedInEmpId: string = '0';

  isOrderTrackingPopupOpen: boolean = false;
  isFeedbackPopupOpen: boolean = false;
  selectedRowData: any = null;
  processId: number = 0;
  currentFeedbackProcessName: string = '';
  currentPreviousProcessName: string = '';
  uploadedFilesList: any[] = [];

  private routerSubscription!: Subscription;

  private shouldPromptSaveAfterRejection: boolean = false;

  constructor(
    private router: Router,
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private authService: AuthService,
    private clientMasterService: ClientMasterService
  ) {
    this.loadStateData();
    this.routerSubscription = this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.loadStateData();
      });
  }

  @ViewChild('gridWrapper') gridWrapper?: ElementRef<HTMLElement>;
  private isRestoringScroll = false;
  ngOnInit(): void {
    this.isComponentReady = true;
    this.loggedInUserCode = localStorage.getItem('Code') || '';
    this.loggedInEmpId = localStorage.getItem('EmployeeID') || '0';

    this.authService.isProjectManager$.subscribe(isPm => {
      this.isProjectManager = isPm;
      if (this.isProjectManager && this.projectId > 0) {
        this.fetchUserCode(this.projectId);
      }
    });

    if (this.projectId > 0) {
      this.loadClientMaster();
      this.refreshCurrentData();
    }
  }

  ngOnDestroy(): void {

    if (this.routerSubscription) {
      this.routerSubscription.unsubscribe();
    }
  }

  loadClientMaster(): void {
    if (!this.projectId || this.projectId <= 0) return;

    this.clientMasterService.getClientsByProject(this.projectId).subscribe({
      next: (clients: ClientMaster[]) => {
        this.clientMasterList = Array.isArray(clients) ? clients : [];
        this.buildClientCodeOptions();
        this.buildProductTypeOptions();
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('Failed to load client master:', err);
      }
    });
  }


  private normalizeHeaderKey(key: string): string {
    return (key ?? '')
      .toString()
      .toLowerCase()
      .replace(/[\s_]+/g, '')
      .trim();
  }

  private getFirstReviewerValue(row: any): string {
    if (!row) return '';
    const matchedKey = Object.keys(row).find(k => {
      const norm = this.normalizeHeaderKey(k);
      return (
        norm === '1streviewer' ||
        norm === 'firstreviewer' ||
        norm === '1streviewercode' ||
        norm === '1streviewername'
      );
    });
    const dynamicKey =
      this.findDynamicKey([
        '1st  Reviewer',
        '1st Reviewer',
        '1stReviewer',
        'First Reviewer',
        '1st Reviewer Code',
        '1st Reviewer Name'
      ]) ?? '1st  Reviewer';
    const val =
      row[dynamicKey] ??
      (matchedKey ? row[matchedKey] : '') ??
      row['1st  Reviewer'] ??
      row['1st Reviewer'] ??
      '';
    return val.toString().trim();
  }


  private getSecondReviewerValue(row: any): string {
    if (!row) return '';
    const secondKey =
      this.findDynamicKey([
        '2nd Reviewer',
        '2ndReviewer',
        'Second Reviewer',
        '2nd Reviewer Code',
        '2nd Reviewer Name'
      ]) ?? '2nd Reviewer';

    const matchedKey = Object.keys(row).find(k => {
      const norm = this.normalizeHeaderKey(k);
      return (
        norm === '2ndreviewer' ||
        norm === 'secondreviewer' ||
        norm === '2ndreviewercode' ||
        norm === '2ndreviewername'
      );
    });

    const val =
      row[secondKey] ??
      (matchedKey ? row[matchedKey] : '') ??
      row['2nd Reviewer'] ??
      '';
    return val.toString().trim();
  }

  private resolveSecondReviewerFeedbackKey(row: any): string {
    const exactKey =
      this.findDynamicKey([
        '2nd Reviewer Feedback',
        '2ndReviewerFeedback',
        'Second Reviewer Feedback'
      ]) ??
      Object.keys(row || {}).find(k => this.normalizeHeaderKey(k) === '2ndreviewerfeedback');

    if (exactKey) return exactKey;

    const fallbackKey =
      this.dynamicColumns.find(c => {
        const n = this.normalizeHeaderKey(c.key);
        return (n.includes('2nd') || n.includes('second')) && (n.includes('feedback') || n.includes('reject'));
      })?.key ??
      this.findDynamicKey([
        '2nd Reviewer Rejections',
        '2ndReviewerRejections',
        '2nd Reviewer Rejection',
        'Rejections',
        'Rejection'
      ]);

    return fallbackKey ?? '2nd Reviewer Feedback';
  }



  private hasCompletedFirstReviewer(row: any): boolean {
    if (!row) return false;

    const firstReviewerVal = this.getFirstReviewerValue(row);
    if (!this.hasMeaningfulValue(firstReviewerVal)) {
      return false;
    }

    const firstKey =
      this.findDynamicKey(['1st  Reviewer', '1st Reviewer', '1stReviewer', 'First Reviewer']) ??
      '1st  Reviewer';
    const firstStage = this.resolveStageKeys(firstKey);
    const firstStatusKey =
      firstStage.statusKey ??
      this.findDynamicKey(['1st Reviewer Status', '1stReviewerStatus', 'First Reviewer Status']);

    const rawStatus = firstStatusKey ? row[firstStatusKey] : row['1st Reviewer Status'];
    return this.isReleasedOrDoneStatus(rawStatus);
  }

  private resolveFirstReviewerFeedbackKey(row: any): string {
    const exactKey =
      this.findDynamicKey(['1st Reviewer Feedback', '1stReviewerFeedback', 'First Reviewer Feedback']) ??
      Object.keys(row || {}).find(k => this.normalizeHeaderKey(k) === '1streviewerfeedback');

    if (exactKey) return exactKey;

    const fallbackKey =
      this.dynamicColumns.find(c => {
        const n = this.normalizeHeaderKey(c.key);
        return (n.includes('1st') || n.includes('first')) && (n.includes('feedback') || n.includes('reject'));
      })?.key ??
      this.findDynamicKey([
        '1st Reviewer Rejections',
        '1stReviewerRejections',
        '1st Reviewer Rejection',
        'Rejections',
        'Rejection'
      ]);

    return fallbackKey ?? '1st Reviewer Feedback';
  }

  private findDynamicKey(candidates: string[]): string | undefined {
    const norms = candidates.map(c => this.normalizeHeaderKey(c));
    const found = this.dynamicColumns.find(
      col => norms.includes(this.normalizeHeaderKey(col.key)) || norms.includes(this.normalizeHeaderKey(col.label))
    );
    return found?.key;
  }


  private resolveSystemTimeKeys() {
    const receivedKey =
      this.findDynamicKey(['System Received Time', 'SystemRecievedTime', 'SystemReceivedTime']) ??
      this.dynamicColumns.find(c => {
        const n = this.normalizeHeaderKey(c.key);
        return n.includes('system') && (n.includes('received') || n.includes('recieved'));
      })?.key ??
      'System Received Time';

    const deliveredKey =
      this.findDynamicKey(['System Delivered Time', 'SystemDeliveredTime']) ??
      this.dynamicColumns.find(c => {
        const n = this.normalizeHeaderKey(c.key);
        return n.includes('system') && n.includes('delivered');
      })?.key ??
      'System Delivered Time';

    const businessTatKey =
      this.findDynamicKey(['Business TAT', 'BusinessTAT']) ?? 'Business TAT';

    return { receivedKey, deliveredKey, businessTatKey };
  }

  private resolveStageKeys(stagePrefix: string) {
    const p = stagePrefix.trim();
    return {
      assigneeKey: this.findDynamicKey([p]) ?? p,
      assignedDateKey: this.findDynamicKey([`${p} Assigned Datetime`, `${p} Assign Date`, `${p} Assigned Date`]),
      startDateKey: this.findDynamicKey([`${p} Start Datetime`, `${p} Start Time`, `${p} Start Date`]),
      endDateKey: this.findDynamicKey([`${p} End Datetime`, `${p} End Time`, `${p} End Date`]),
      tatKey: this.findDynamicKey([`${p} TAT`]),
      statusKey: this.findDynamicKey([`${p} Status`])
    };
  }


  private matchesCurrentProject(client: Record<string, any>): boolean {
    if (!this.projectId) return true;

    const rawProjId = client['projectID'] ?? client['ProjectID'] ?? client['ProjectId'] ?? client['projectId'];
    const rawProjName = (client['projectName'] ?? client['ProjectName'] ?? '').toString().trim();

    if (rawProjId === undefined || rawProjId === null) return true;

    return Number(rawProjId) === Number(this.projectId) || rawProjName === String(this.projectId);
  }

  private buildClientCodeOptions(): void {
    const seen = new Set<string>();
    const options: ClientCodeOption[] = [];

    for (const client of this.clientMasterList) {
      if (!this.matchesCurrentProject(client)) continue;
      const code = (client['clientCode'] ?? client['ClientCode'] ?? client['Client Code'] ?? '')
        .toString()
        .trim();
      if (!code) continue;

      const key = code.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);

        options.push({
          label: code,
          value: code
        });
      }
    }
    this.clientCodeOptions = options;
    const codeValues = options.map(o => o.value);
    this.dynamicColumns.forEach(col => {
      if (this.normalizeHeaderKey(col.key) === 'clientcode') {
        col.options = codeValues;
      }
    });
  }

  isProductTypeColumn(colKey: string): boolean {
    return this.normalizeHeaderKey(colKey) === 'producttype';
  }

  private extractClientProductType(client: Record<string, any>): string {
    return (
      client['product_Type'] ??
      client['productType'] ??
      client['ProductType'] ??
      client['Product Type'] ??
      ''
    )
      .toString()
      .trim();
  }

  private buildProductTypeOptions(): void {
    const seen = new Set<string>();
    const options: string[] = [];

    for (const client of this.clientMasterList) {
      if (!this.matchesCurrentProject(client)) continue;

      const rawProductType = this.extractClientProductType(client);
      if (!rawProductType) continue;

      const parts = rawProductType
        .split(',')
        .map(p => p.trim())
        .filter(Boolean);

      for (const item of parts) {
        const key = item.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          options.push(item);
        }
      }
    }

    this.productTypeOptions = options;
    this.dynamicColumns.forEach(col => {
      if (this.normalizeHeaderKey(col.key) === 'producttype') {
        col.options = [...options];
      }
    });
  }

  private ensureProductTypeOptionExists(value: string): string {
    const cleanVal = (value ?? '').toString().trim();
    if (!cleanVal) return '';

    const matchedOption = this.productTypeOptions.find(
      opt => opt.toLowerCase() === cleanVal.toLowerCase()
    );
    const finalVal = matchedOption ?? cleanVal;

    if (!matchedOption) {
      this.productTypeOptions = [...this.productTypeOptions, finalVal];
    }

    this.dynamicColumns.forEach(col => {
      if (this.normalizeHeaderKey(col.key) === 'producttype') {
        const existsInCol = col.options.some(
          opt => opt.toLowerCase() === finalVal.toLowerCase()
        );
        if (!existsInCol) {
          col.options = [...col.options, finalVal];
        }
      }
    });

    return finalVal;
  }

  private bindByClientCode(rowIndex: number, selectedCode: any): void {
    const row = this.trackingData[rowIndex];
    if (!row) return;

    const codeVal = (selectedCode ?? '').toString().trim().toLowerCase();
    if (!codeVal) return;

    const matchedClient = this.clientMasterList.find(client => {
      if (!this.matchesCurrentProject(client)) return false;
      const cCode = (client['clientCode'] ?? client['ClientCode'] ?? client['Client Code'] ?? '')
        .toString()
        .trim()
        .toLowerCase();
      return cCode === codeVal;
    });

    if (!matchedClient) return;

    const clientMap = new Map<string, any>();
    Object.keys(matchedClient).forEach(k => {
      const norm = this.normalizeHeaderKey(k);
      if (norm) clientMap.set(norm, matchedClient[k]);
    });

    const clientProductType = this.extractClientProductType(matchedClient);
    const resolvedProductType = clientProductType
      ? this.ensureProductTypeOptionExists(clientProductType.split(',')[0].trim())
      : '';

    this.dynamicColumns.forEach(col => {
      const normCol = this.normalizeHeaderKey(col.key);
      if (normCol === 'rowid' || normCol === 'trackingsheetid' || normCol === 'projectname') {
        return;
      }

      if (normCol === 'producttype') {
        if (resolvedProductType) {
          row[col.key] = resolvedProductType;
        }
        return;
      }

      if (clientMap.has(normCol)) {
        let val = clientMap.get(normCol);
        if (val && normCol === 'effectivefromdate' && typeof val === 'string' && val.includes('T')) {
          val = val.split('T')[0];
        }
        row[col.key] = val ?? '';
      }
    });

    row.isModify = true;
    row.modifiedColumn = 'Client Code';
    this.cdr.detectChanges();
  }

  isClientCodeColumn(colKey: string): boolean {
    return this.normalizeHeaderKey(colKey) === 'clientcode';
  }

  onClientCodeSelect(event: Event, rowIndex: number, colKey: string, row?: any): void {
    const selectEl = event.target as HTMLSelectElement;
    const selectedCode = selectEl?.value ?? '';
    this.onDropdownChange(event, rowIndex, colKey, row);
    this.bindByClientCode(rowIndex, selectedCode);
  }

  private loadStateData(): void {
    const navigation = this.router.getCurrentNavigation();
    if (navigation?.extras?.state?.['trackingData']) {
      this.parseTrackingSheetData(navigation.extras.state);
    } else if (history.state && history.state.trackingData) {
      this.parseTrackingSheetData(history.state);
    } else {
      const savedState = localStorage.getItem(this.cacheKey);
      if (savedState) {
        this.parseTrackingSheetData(JSON.parse(savedState));
      }
    }
  }

  private parseTrackingSheetData(state: any): void {
    const prevProjectId = this.projectId;
    this.projectId = Number(state['projectId']) || 0;
    if (this.projectId > 0) {
      if (this.isProjectManager) {
        this.fetchUserCode(this.projectId);
      }
      if (this.projectId !== prevProjectId || this.clientMasterList.length === 0) {
        this.loadClientMaster();
      }
    }

    this.selectedProjectName = state['projectName'] || '';
    this.selectedFromDate = state['fromDate'] || '';
    this.selectedToDate = state['toDate'] || '';

    const responseData = state['trackingData'];
    if (responseData && Array.isArray(responseData.columns)) {
      localStorage.setItem(this.cacheKey, JSON.stringify(state));

      this.dynamicColumns = responseData.columns.map((item: any) => {
        let options: string[] = [];
        if (item.OptionsText) {
          options = item.OptionsText.trim()
            .split(/\s{2,}/)
            .map((opt: string) => opt.trim())
            .filter((opt: string) => opt !== '');
        }
        return {
          fieldConfigId: item.FieldConfigId || item.fieldConfigId,
          key: item.FieldName,
          label: item.FieldName,
          dataType: (item.DataType ?? item.dataType ?? 'string').toString().trim().toLowerCase(),
          options,
          isRequired:
            item.IsRequired === true ||
            item.isRequired === true ||
            item.IsRequired === 1 ||
            item.IsRequired === 'true'
        };
      });

      this.objectKeys = this.dynamicColumns.map(col => col.key);
      this.buildClientCodeOptions();
      this.buildProductTypeOptions();

      const rawRows = Array.isArray(responseData.data)
        ? responseData.data
        : Array.isArray(responseData.rows)
          ? responseData.rows
          : Array.isArray(responseData)
            ? responseData
            : [];

      this.trackingData = rawRows.map((row: any) => {
        const normalizedRow: Record<string, any> = { ...row };
        this.dynamicColumns.forEach(col => {
          if (!(col.key in normalizedRow)) {
            const matchedKey = Object.keys(row).find(
              k => this.normalizeHeaderKey(k) === this.normalizeHeaderKey(col.key)
            );
            normalizedRow[col.key] = matchedKey ? row[matchedKey] : '';
          }
        });
        const cachedProc = this.getProcessFromCache(normalizedRow);
        if (cachedProc) {
          normalizedRow['processId'] = cachedProc.processId;
          normalizedRow['processName'] = cachedProc.processName;
          normalizedRow['selectedProcessTypeId'] = cachedProc.processId;
        }
        return normalizedRow;
      });
    } else {
      this.dynamicColumns = [];
      this.objectKeys = [];
      this.trackingData = [];
    }

    this.originalTrackingData = [...this.trackingData];
    //this.cdr.detectChanges();
    this.scrollToFirstReviewer();

  }

  getOrderNumber(row: any): string {
    if (!row) return '';
    return row['Order#'] ?? row['Order Number'] ?? row['orderNumber'] ?? row['OrderNo'] ?? row['order_no'] ?? '';
  }

  getOrderDate(row: any): string {
    if (!row) return '';
    return row['order Date'] ?? row['Order Date'] ?? '';
  }


  isOrderDateColumn(colKey: string): boolean {
    const norm = this.normalizeHeaderKey(colKey);
    return norm === 'orderdate';
  }

isTatColumn(colKey: string): boolean {
    const lower = (colKey ?? '').toLowerCase().trim();
    return (
      /\btat\b/.test(lower) ||
      lower === 'finaltat' ||
      lower === 'final tat' ||
      lower === 'businesstat' ||
      lower === 'business tat'
    );
  }


  isReadOnlyDateTime(colKey: string): boolean {
    const lower = (colKey ?? '').toLowerCase();
    return (
      lower.includes('end datetime') ||
      lower.includes('start datetime') ||
      lower.includes('assigned datetime') ||
      lower.includes('assign date') ||
      lower.includes('start time') ||
      lower.includes('end time') ||
      this.isTatColumn(colKey)
    );
  }

isReadOnlyTextField(colKey: string, row: any): boolean {
    const lower = (colKey ?? '').toLowerCase();
    const isOrderCol = lower === 'order#' || lower === 'order number';
    return (
      (isOrderCol && !row?.isNew && !this.isProjectManager) ||
      this.isTatColumn(colKey) ||
      (!this.isProjectManager && this.isOrderDateColumn(colKey))
    );
  }

  private hasMeaningfulValue(val: any): boolean {
    if (val === undefined || val === null) return false;
    const str = val.toString().trim().toLowerCase();
    return str !== '' && str !== '-- select --' && str !== 'select' && str !== 'null' && str !== 'undefined';
  }

  private getStagePrefixFromKey(colKey: string): string {
    return (colKey ?? '')
      .replace(
        /\s*(assigned\s*datetime|assign\s*date|assigned\s*date|start\s*datetime|start\s*time|start\s*date|end\s*datetime|end\s*time|end\s*date|tat|status|rejections?|comments?|remarks?)\s*$/i,
        ''
      )
      .trim();
  }

  private isFirstReviewKey(keyOrPrefix: string): boolean {
    const norm = this.normalizeHeaderKey(this.getStagePrefixFromKey(keyOrPrefix));
    return norm.startsWith('1streviewer') || norm.startsWith('firstreviewer');
  }

  private isSecondReviewStatusClosed(row: any): boolean {
    if (!row) return false;
    const statusKey = this.findDynamicKey(['2nd Reviewer Status', '2ndReviewerStatus']);
    const rawStatus = statusKey ? row[statusKey] : row['2nd Reviewer Status'];
    if (!this.hasMeaningfulValue(rawStatus)) return false;

    const st = rawStatus.toString().trim().toLowerCase();
    return st !== 'on hold' && st !== 'onhold';
  }



  private hasSecondOrLaterStageActivity(row: any): boolean {
    if (!row) return false;

    return Object.keys(row).some(key => {
      const norm = this.normalizeHeaderKey(key);
      const isTargetStage =
        norm.startsWith('2ndreviewer') ||
        norm.startsWith('secondreviewer') ||
        norm.startsWith('auditor') ||
        norm.startsWith('pqa') ||
        norm.startsWith('yqa') ||
        norm.startsWith('disp');

      if (!isTargetStage || norm.endsWith('tat')) return false;
      return this.hasMeaningfulValue(row[key]);
    });
  }

  isFirstReviewLocked(row: any, colKey?: string): boolean {
    if (!row || row.isNew) return false;
    if (colKey && !this.isFirstReviewKey(colKey)) {
      return false;
    }

    const firstKey =
      this.findDynamicKey(['1st  Reviewer', '1st Reviewer', '1stReviewer', 'First Reviewer']) ??
      '1st  Reviewer';
    const firstAssigneeVal = row[firstKey] ?? row['1st  Reviewer'] ?? row['1st Reviewer'];

    return !this.hasMeaningfulValue(firstAssigneeVal) && this.hasSecondOrLaterStageActivity(row);
  }


  private isStageLockedForLoggedInUser(colKey: string, row: any): boolean {
    if (!row || this.isProjectManager) return false;

    const currentUser = (this.loggedInUserCode || '').trim().toLowerCase();
    const psuedoName = (localStorage.getItem('PsuedoName') || '').trim().toLowerCase();
    if (!currentUser && !psuedoName) return false;

    const stagePrefix = this.getStagePrefixFromKey(colKey);
    if (!stagePrefix) return false;

    const matchedStagePrefix = this.getStagePrefixes().find(
      p => this.normalizeHeaderKey(p) === this.normalizeHeaderKey(stagePrefix)
    );
    if (!matchedStagePrefix) return false;

    const stage = this.resolveStageKeys(matchedStagePrefix);
    const assignedUser = (stage.assigneeKey ? row[stage.assigneeKey] : row[matchedStagePrefix] ?? '')
      .toString()
      .trim()
      .toLowerCase();

    if (!this.hasMeaningfulValue(assignedUser)) {
      return false;
    }

    const isOwnStage =
      (Boolean(currentUser) && assignedUser === currentUser) ||
      (Boolean(psuedoName) && assignedUser === psuedoName);

    return !isOwnStage;
  }

  isColumnInRangeToDisable(colKey: string, row: any): boolean {
    if (!row) return false;
    const norm = this.normalizeHeaderKey(colKey);

    if (norm === 'orderdate' && !this.isProjectManager) {
      return true;
    }

    // 1. Always-locked calculated / auto-set system fields
    if (
      norm === 'finaltat' ||
      norm === 'systemreceivedtime' ||
      norm === 'systemrecievedtime' ||
      norm === 'systemdeliveredtime' ||
      norm === 'businesstat' ||
      norm === '1streviewerfeedback' ||
      norm === 'firstreviewerfeedback' ||
      norm === '2ndreviewerfeedback' ||
      norm === 'secondreviewerfeedback'
    ) {
      return true;
    }

    const colDef = this.dynamicColumns.find(c => c.key === colKey);
    if (colDef && colDef.dataType === 'formula') {
      return true;
    }

    // Lock 1st Reviewer when 2nd/later stage is active and 1st Reviewer is blank (e.g. 55555)
    if (!row.isNew && this.isFirstReviewLocked(row, colKey)) {
      return true;
    }

    // const colDef = this.dynamicColumns.find(c => c.key === colKey);
    // if (colDef && colDef.dataType === 'formula') {
    //   return true;
    // }

    // // 2. Direct 2nd/later stage started -> lock 1st Reviewer fields immediately (e.g. 55555)
    // if (!row.isNew && this.isFirstReviewLocked(row, colKey)) {
    //   return true;
    // }

    // Non-PM users can only edit rows actively assigned to them (orange rows)
    // Exceptions:
    //  1) allow re-editing their own stage if its status is 'On Hold'
    //  2) allow selecting an unassigned (blank) reviewer stage dropdown

    if (!this.isProjectManager && !row.isNew && !this.isCurrentUserActiveRow(row)) {
      const stagePrefix = this.getStagePrefixFromKey(colKey);
      if (stagePrefix && !this.isStageLockedForLoggedInUser(colKey, row)) {
        const stage = this.resolveStageKeys(stagePrefix);
        const stNorm = stage.statusKey
          ? (row[stage.statusKey] ?? '').toString().trim().toLowerCase()
          : '';
        if (stNorm === 'on hold' || stNorm === 'onhold' || stNorm === 'hold') {
          return false;
        }

        const isStageAssigneeCol = Boolean(stage.assigneeKey) && this.normalizeHeaderKey(colKey) === this.normalizeHeaderKey(stage.assigneeKey);

        const assignedVal = stage.assigneeKey ? row[stage.assigneeKey] : '';
        if (isStageAssigneeCol && !this.hasMeaningfulValue(assignedVal)) {
          return false;
        }
      }
      return true;
    }

    // 3. Logged-in user only gets edit rights for their own assigned stage
    if (this.isStageLockedForLoggedInUser(colKey, row)) {
      return true;
    }


    // 4. If this stage's status is 'On Hold', allow the assigned user to edit it again
    const stagePrefix = this.getStagePrefixFromKey(colKey);
    if (stagePrefix) {
      const stage = this.resolveStageKeys(stagePrefix);
      if (stage.statusKey) {
        const stageStatusNorm = (row[stage.statusKey] ?? '').toString().trim().toLowerCase();
        if (stageStatusNorm === 'on hold' || stageStatusNorm === 'onhold' || stageStatusNorm === 'hold') {
          return false;
        }
      }
    }


    //  If 2nd Reviewer status is set and not 'On Hold', lock fields up to 2nd Reviewer Status
    if (!row.isNew && !row.isModify && this.isSecondReviewStatusClosed(row)) {
      const colKeys = this.dynamicColumns.map(c => c.key);
      const currentIndex = colKeys.indexOf(colKey);
      const secondStatusKey = this.findDynamicKey(['2nd Reviewer Status', '2ndReviewerStatus']);
      const secondStatusIndex = secondStatusKey ? colKeys.indexOf(secondStatusKey) : -1;

      if (secondStatusIndex !== -1 && currentIndex <= secondStatusIndex) {
        return true;
      }
    }
    return false;
  }

  private hasDuplicateStageUser(row: any, currentColKey: string, selectedUser: string): boolean {
    const selectedNorm = (selectedUser ?? '').trim().toLowerCase();
    if (!selectedNorm) return false;

    const currentNorm = this.normalizeHeaderKey(currentColKey);
    const stageKeys = [
      this.findDynamicKey(['1st  Reviewer', '1st Reviewer', '1stReviewer']),
      this.findDynamicKey(['2nd Reviewer', '2ndReviewer']),
      this.findDynamicKey(['3rd Reviewer', '3rdReviewer', 'Auditor'])
    ].filter((k): k is string => Boolean(k));

    return stageKeys.some(key => {
      if (this.normalizeHeaderKey(key) === currentNorm) return false;
      const otherVal = (row[key] ?? '').toString().trim().toLowerCase();
      return otherVal !== '' && otherVal === selectedNorm;
    });
  }


  // private isReleasedOrDoneStatus(rawStatus: any): boolean {
  //   if (!this.hasMeaningfulValue(rawStatus)) return false;
  //   const st = rawStatus.toString().trim().toLowerCase();
  //   if (st === 'on hold' || st === 'onhold' || st === 'hold') return false;
  //   return true;
  // }

  private isReleasedOrDoneStatus(rawStatus: any): boolean {
    return this.hasMeaningfulValue(rawStatus);
  }

  private findActiveOrderForUser(userCode: string, excludeRowIndex: number = -1): any | null {
    const userNorm = (userCode ?? '').trim().toLowerCase();
    if (!userNorm) return null;

    const stagePrefixes = this.getStagePrefixes();

    return (
      this.trackingData.find((row, idx) => {
        if (idx === excludeRowIndex) return false;

        return stagePrefixes.some(prefix => {
          const stage = this.resolveStageKeys(prefix);
          const assigned = (row[stage.assigneeKey] ?? '').toString().trim().toLowerCase();
          if (assigned !== userNorm) return false;

          const rawStatus = stage.statusKey ? (row[stage.statusKey] ?? '') : '';
          return !this.isReleasedOrDoneStatus(rawStatus);
        });
      }) || null
    );
  }


  isCurrentUserActiveRow(row: any): boolean {
    if (!row) return false;
    const currentUser = (this.loggedInUserCode || '').trim().toLowerCase();
    const psuedoName = (localStorage.getItem('PsuedoName') || '').trim().toLowerCase();
    if (!currentUser && !psuedoName) return false;

    const stagePrefixes = this.getStagePrefixes();

    return stagePrefixes.some(prefix => {
      const stage = this.resolveStageKeys(prefix);
      const assigned = (row[stage.assigneeKey] ?? '').toString().trim().toLowerCase();
      const isMine =
        (Boolean(currentUser) && assigned === currentUser) ||
        (Boolean(psuedoName) && assigned === psuedoName);
      if (!isMine) return false;

      const rawStatus = stage.statusKey ? (row[stage.statusKey] ?? '') : '';
      return !this.isReleasedOrDoneStatus(rawStatus);
    });
  }


  canUserUpdateRow(row: any): boolean {
    if (!row) return false;
    if (this.isProjectManager || row.isNew) return true;

    const currentUser = (this.loggedInUserCode || '').trim().toLowerCase();
    const psuedoName = (localStorage.getItem('PsuedoName') || '').trim().toLowerCase();
    if (!currentUser && !psuedoName) return false;

    const isAssignedToLoggedInUser = this.getStagePrefixes().some(prefix => {
      const stage = this.resolveStageKeys(prefix);
      const assigned = (row[stage.assigneeKey] ?? '').toString().trim().toLowerCase();
      return (
        (Boolean(currentUser) && assigned === currentUser) ||
        (Boolean(psuedoName) && assigned === psuedoName)
      );
    });

    if (isAssignedToLoggedInUser) return true;

    return this.isCurrentUserActiveRow(row);
  }


  private isFirstOrSecondReviewerStatusKey(colKey: string): boolean {
    const norm = this.normalizeHeaderKey(colKey);
    return (
      norm === '1streviewerstatus' ||
      norm === 'firstreviewerstatus' ||
      norm === '2ndreviewerstatus' ||
      norm === 'secondreviewerstatus' ||
      norm === 'auditorstatus'
    );
  }

  private promptAndSaveAfterStatusChange(rowIndex: number): void {
    Swal.fire({
      icon: 'question',
      title: 'Confirm Save',
      text: 'Do you want to save this record?',
      showCancelButton: true,
      confirmButtonText: 'Yes',
      cancelButtonText: 'No',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#6c757d'
    }).then(result => {
      if (result.isConfirmed) {
        this.saveOrUpdateRow(rowIndex);
      }
      else if (result.dismiss === Swal.DismissReason.cancel) {
        this.refreshCurrentData();
      }
    });
  }

  private getStagePrefixes(): string[] {
    const prefixes: string[] = [];
    const seen = new Set<string>();
    this.dynamicColumns.forEach(col => {
      if (col.dataType === 'process') {
        const norm = this.normalizeHeaderKey(col.key);
        if (!seen.has(norm)) {
          seen.add(norm);
          prefixes.push(col.key);
        }
      }
    });
    return prefixes.length > 0 ? prefixes : ['1st  Reviewer', '2nd Reviewer', 'Auditor', 'PQA', 'YQA', 'Disp'];
  }


  shouldShowStartButton(row: any): boolean {
    if (!row || this.isProjectManager) return false;
    const userCode = (this.loggedInUserCode || '').trim().toLowerCase();
    const psuedoName = (localStorage.getItem('PsuedoName') || '').trim().toLowerCase();
    if (!userCode && !psuedoName) return false;

    const isValidUser = (val: any) => {
      const v = (val ?? '').toString().trim().toLowerCase();
      return Boolean(v) && ((Boolean(userCode) && v === userCode) || (Boolean(psuedoName) && v === psuedoName));
    };


    return this.getStagePrefixes().some(prefix => {
      const stage = this.resolveStageKeys(prefix);
      return isValidUser(row[stage.assigneeKey]);
    });
  }

  hasPendingStartDatetime(row: any): boolean {
    if (!row) return false;
    const isEmpty = (val: any) => !val || val.toString().trim() === '';

    return this.getStagePrefixes().some(prefix => {
      const stage = this.resolveStageKeys(prefix);
      if (!stage.assignedDateKey || !stage.startDateKey) return false;
      return Boolean(row[stage.assignedDateKey]) && isEmpty(row[stage.startDateKey]);
    });
  }

  startUserProcess(rowIndex: number): void {
    const row = this.trackingData[rowIndex];
    if (!row) return;

    const nowStr = this.getCurrentDateTimeString();
    const isEmpty = (val: any) => !val || val.toString().trim() === '';

    for (const prefix of this.getStagePrefixes()) {
      const stage = this.resolveStageKeys(prefix);
      if (stage.assignedDateKey && stage.startDateKey && row[stage.assignedDateKey] && isEmpty(row[stage.startDateKey])) {
        row[stage.startDateKey] = nowStr;
        row.isModify = true;
        row.modifiedColumn = stage.startDateKey;
        this.cdr.detectChanges();

        Swal.fire({
          icon: 'success',
          title: `${prefix.trim()} Process Started`,
          text: `${prefix.trim()} Process started successfully at ${nowStr}.`,
          confirmButtonColor: '#3085d6',
          timer: 2000
        });
        return;
      }
    }
  }


 addRow(): void {
    if (this.dynamicColumns.length === 0) return;

    const todayOrderDate = this.getTodayDateForOrder();
    const newRow: any = { isNew: true, isModify: true, RowId: 0 };

    this.dynamicColumns.forEach(col => {
      newRow[col.key] = (this.isOrderDateColumn(col.key) || col.fieldConfigId === 2933) ? todayOrderDate : '';
    });

    this.trackingData = [...this.trackingData, newRow];
    this.originalTrackingData = [...this.trackingData];

    const newRowIndex = this.trackingData.length - 1;
    this.cdr.detectChanges();

    // Fetch authoritative server date for new row's Order Date (keeps fallback on error)
    this.http
      .get<any>(`${this.authService.baseUrl}/TrackingSheet/GetServerDate`)
      .subscribe({
        next: (res) => {
          const serverDate = (res?.serverDate ?? res?.ServerDate ?? '').toString().trim();
          const row = this.trackingData[newRowIndex];
          if (!serverDate || !row) return;

          this.dynamicColumns.forEach(col => {
            if (this.isOrderDateColumn(col.key) || col.fieldConfigId === 2933) {
              row[col.key] = serverDate;
            }
          });

          this.originalTrackingData = [...this.trackingData];
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.warn('Failed to fetch server date, using local fallback:', err);
        }
      });

    // Focus Order# / Order Number input on the newly added row
    setTimeout(() => {
      const orderCol = this.dynamicColumns.find(col => {
        const norm = this.normalizeHeaderKey(col.key);
        return norm === 'order#' || norm === 'ordernumber' || norm === 'orderno';
      });

      let targetEl: HTMLElement | null = null;
      if (orderCol) {
        const baseId = orderCol.key.replace(/ /g, '-').toLowerCase();
        targetEl =
          document.getElementById(`${baseId}-${newRowIndex}`) ||
          (document.querySelector(`[id*="${baseId}-${newRowIndex}"]`) as HTMLElement);
      }

      if (!targetEl) {
        const rows = document.querySelectorAll('table tbody tr');
        const lastRow = rows[rows.length - 1];
        targetEl = lastRow?.querySelector('input:not([disabled]):not([readonly])') as HTMLElement;
      }

      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        targetEl.focus();
      }
    }, 100);
  }

  //
  onDynamicProcessChange(event: Event, rowIndex: number, colKey: string): void {

    console.log('[HIT] onDynamicProcessChange', { rowIndex, colKey, val: (event.target as HTMLSelectElement)?.value });

    const target = event.target as HTMLSelectElement;
    const selectedUserCode = (target?.value ?? '').trim();
    const row = this.trackingData[rowIndex];
    if (!row) return;

    if (selectedUserCode !== '') {
      // Validation: if 2nd/later stage already started, prevent assigning 1st Reviewer directly
      if (this.isFirstReviewLocked(row, colKey)) {
        row[colKey] = '';
        if (target) {
          target.value = '';
        }
        this.cdr.detectChanges();
        Swal.fire({
          icon: 'warning',
          title: 'Process Restriction',
          text: '2nd Review has already started for this order. 1st Reviewer cannot be assigned now.',
          confirmButtonColor: '#3085d6'
        });
        return;
      }


      // Allow direct 2nd Reviewer when 1st Reviewer is unassigned;
      // block 2nd Reviewer only if 1st Reviewer IS assigned and not yet released/done.

      console.log('[DBG] reached popup check', {
        norm: this.normalizeHeaderKey(colKey),
        isOpen: this.isProcessTypePopupOpen,
        isLoading: this.isLoadingProcessTypes,
        projectId: this.projectId
      });
      // const isSecondStage = this.normalizeHeaderKey(colKey).startsWith('2ndreviewer');
      // if (isSecondStage) {
      //   const firstKey =
      //     this.findDynamicKey(['1st  Reviewer', '1st Reviewer', '1stReviewer', 'First Reviewer']) ??
      //     '1st  Reviewer';
      //   const firstAssignee = row[firstKey] ?? row['1st  Reviewer'] ?? row['1st Reviewer'];

      //   if (this.hasMeaningfulValue(firstAssignee)) {
      //     const firstStage = this.resolveStageKeys(firstKey);
      //     const firstStatus = firstStage.statusKey ? row[firstStage.statusKey] : '';
      //     if (!this.isReleasedOrDoneStatus(firstStatus)) {
      //       row[colKey] = '';
      //       if (target) {
      //         target.value = '';
      //       }
      //       this.cdr.detectChanges();
      //       Swal.fire({
      //         icon: 'warning',
      //         title: 'Validation Error',
      //         text: '1st Reviewer process is incomplete,so take it later',
      //         confirmButtonColor: '#3085d6'
      //       });
      //       return;
      //     }
      //   }
      // }

      // Auditor (3rd Reviewer) can only be assigned after 2nd Reviewer is completed
      const normColKey = this.normalizeHeaderKey(colKey);
      const isAuditorStage =
        normColKey.startsWith('auditor') || normColKey.startsWith('3rdreviewer');

      if (isAuditorStage) {
        const secondKey =
          this.findDynamicKey(['2nd Reviewer', '2ndReviewer', 'Second Reviewer']) ??
          '2nd Reviewer';
        const secondAssignee =
          row[secondKey] ?? row['2nd Reviewer'] ?? row['2ndReviewer'];

        if (!this.hasMeaningfulValue(secondAssignee)) {
          row[colKey] = '';
          if (target) {
            target.value = '';
          }
          this.cdr.detectChanges();
          Swal.fire({
            icon: 'warning',
            title: 'Validation Error',
            text: '2nd Reviewer is not assigned yet, so Auditor cannot be assigned.',
            confirmButtonColor: '#3085d6'
          });
          return;
        }
      }

      if (this.hasDuplicateStageUser(row, colKey, selectedUserCode)) {
        row[colKey] = '';
        if (target) {
          target.value = '';
        }
        this.cdr.detectChanges();
        Swal.fire({
          icon: 'warning',
          title: 'Process Restriction',
          text: 'Same user cannot perform another review for the same order. Please assign a different user.',
          confirmButtonColor: '#3085d6'
        });
        return;
      }

      const activeOrder = this.findActiveOrderForUser(selectedUserCode, rowIndex);
      if (activeOrder) {
        row[colKey] = '';
        if (target) {
          target.value = '';
        }
        this.cdr.detectChanges();
        const activeOrderNo = this.getOrderNumber(activeOrder) || 'Unknown';
        Swal.fire({
          icon: 'warning',
          title: 'Process Restriction',
          text: `You Have Already Assigned The(Order# '${activeOrderNo}')`,
          confirmButtonColor: '#3085d6'
        });
        return;
      }
    }


    row[colKey] = selectedUserCode;
    row.isModify = true;
    row.modifiedColumn = colKey;

    const stage = this.resolveStageKeys(colKey);
    const currentDateTime = this.getCurrentDateTimeString();

    if (selectedUserCode !== '') {
      if (stage.assignedDateKey && !row[stage.assignedDateKey]) {
        row[stage.assignedDateKey] = currentDateTime;
      }
      const currentLoggedInUser = (this.loggedInUserCode || '').trim().toLowerCase();
      const psuedoName = (localStorage.getItem('PsuedoName') || '').trim().toLowerCase();
      const selectedLower = selectedUserCode.toLowerCase();
      const isSelfAssigned =
        (Boolean(currentLoggedInUser) && selectedLower === currentLoggedInUser) ||
        (Boolean(psuedoName) && selectedLower === psuedoName);

      if (stage.startDateKey) {
        if (!this.isProjectManager || isSelfAssigned) {
          if (!row[stage.startDateKey]) {
            row[stage.startDateKey] = currentDateTime;
          }
        } else {
          row[stage.startDateKey] = '';
        }
      }
      //Process pop up
      if (
        this.normalizeHeaderKey(colKey).startsWith('2ndreviewer') &&
        !this.isProcessTypePopupOpen &&
        !this.isLoadingProcessTypes
      ) {
        this.openProcessTypePopup(rowIndex, colKey);
      }
    } else {
      if (stage.assignedDateKey) row[stage.assignedDateKey] = '';
      if (stage.startDateKey) row[stage.startDateKey] = '';
    }
    this.cdr.detectChanges();
  }



  onDropdownChange(event: Event, rowIndex: number, colKey: string, _row?: any): void {
    const target = event.target as HTMLSelectElement;
    const selectedValue = (target?.value ?? '').trim();
    const row = this.trackingData[rowIndex];
    if (!row) return;
    row.isModify = true;
    row.modifiedColumn = colKey;

    if (this.normalizeHeaderKey(colKey) === 'clientcode') {
      row[colKey] = selectedValue;
      this.bindByClientCode(rowIndex, selectedValue);
      return;
    }

    const lowerKey = colKey.toLowerCase();
    if (lowerKey.endsWith('status')) {
      const stagePrefix = colKey.replace(/status$/i, '').trim();
      const stage = this.resolveStageKeys(stagePrefix);

      if (selectedValue !== '') {
        const startStr = stage.startDateKey ? row[stage.startDateKey] : '';
        if (stage.startDateKey && (!startStr || startStr.toString().trim() === '')) {
          target.value = '';
          row[colKey] = '';
          Swal.fire({
            icon: 'warning',
            title: 'Validation Error',
            text: `Please start the ${stagePrefix} process first! (${stage.startDateKey} is required)`,
            confirmButtonColor: '#3085d6'
          });
          return;
        }


        if (this.isCompletionStatus(selectedValue)) {
          const { labels: missingFields, keys: missingKeys } =
            this.validateConfigRequiredFields(row, colKey);

          if (missingFields.length > 0) {
            target.value = '';
            row[colKey] = '';
            this.cdr.detectChanges();

            const missingFieldsText = missingFields.join(', ');
            const originalColumnKey = colKey;
            const originalRowIndex = rowIndex;

            Swal.fire({
              icon: 'warning',
              title: 'Required Fields Missing',
              text: `Please enter ${missingFieldsText} fields before selecting the ${stagePrefix} Status to '${selectedValue}'!`,
              confirmButtonColor: '#3085d6',
              returnFocus: false
            }).then((result) => {
              if (result.isConfirmed) {
                const findAndFocusNextMissing = () => {
                  const currentMissingCol = missingFields.find(fieldLabel => {
                    const cleanKey = fieldLabel.replace(/"/g, '').trim();
                    const colObj = this.dynamicColumns.find(
                      c => c.label.toLowerCase() === cleanKey.toLowerCase()
                    );
                    if (colObj) {
                      const val = this.trackingData[originalRowIndex]?.[colObj.key];
                      return !this.hasMeaningfulValue(val);
                    }
                    return false;
                  });


                  if (currentMissingCol) {
                    const cleanKey = currentMissingCol.replace(/"/g, '').trim();
                    const baseId = cleanKey.replace(/ /g, '-').toLowerCase();

                    setTimeout(() => {
                      const targetElement =
                        (document.getElementById(`${baseId}-${originalRowIndex}`) as HTMLElement) ||
                        (document.querySelector(`[id*="${baseId}-${originalRowIndex}"]`) as HTMLElement);

                      if (targetElement) {
                        if (
                          targetElement instanceof HTMLInputElement ||
                          targetElement instanceof HTMLSelectElement
                        ) {
                          targetElement.focus();
                          if (targetElement instanceof HTMLInputElement) {
                            targetElement.select();
                          }

                          const handleKeyDown = (e: KeyboardEvent) => {
                            if (e.key === 'Tab') {
                              const currentVal = (targetElement as HTMLInputElement).value;
                              if (currentVal && currentVal.toString().trim() !== '') {
                                targetElement.removeEventListener('keydown', handleKeyDown as EventListener);
                                setTimeout(() => {
                                  findAndFocusNextMissing();
                                }, 100);
                              }
                            }
                          };
                          targetElement.addEventListener('keydown', handleKeyDown as EventListener);
                        }


                        let scrollContainer = targetElement.parentElement;
                        while (
                          scrollContainer &&
                          scrollContainer.scrollWidth <= scrollContainer.clientWidth
                        ) {
                          scrollContainer = scrollContainer.parentElement;
                        }

                        if (scrollContainer) {
                          const containerRect = scrollContainer.getBoundingClientRect();
                          const elementRect = targetElement.getBoundingClientRect();
                          const stickyOffset = 570; //
                          const scrollLeftOffset = elementRect.left - containerRect.left;

                          scrollContainer.scrollBy({
                            left: scrollLeftOffset - stickyOffset,
                            behavior: 'smooth'
                          });
                        } else {
                          targetElement.scrollIntoView({
                            behavior: 'smooth',
                            block: 'nearest',
                            inline: 'center'
                          });
                        }
                      }
                    }, 350);
                  } else {
                    setTimeout(() => {
                      const originalBaseId = originalColumnKey.replace(/ /g, '-').toLowerCase();
                      const originalElement =
                        (document.getElementById(`${originalBaseId}-${originalRowIndex}`) as HTMLElement) ||
                        (document.querySelector(`[id*="${originalBaseId}-${originalRowIndex}"]`) as HTMLElement);

                      if (
                        originalElement instanceof HTMLInputElement ||
                        originalElement instanceof HTMLSelectElement
                      ) {
                        originalElement.focus();
                      }
                    }, 100);
                  }
                };

                findAndFocusNextMissing();
              }
            });
            return;
          }
        }

        row[colKey] = selectedValue;
        if (stage.endDateKey) {
          row[stage.endDateKey] = this.getCurrentDateTimeString();
        }
        this.calculateProcessTAT(rowIndex, stagePrefix);

        const normCol = this.normalizeHeaderKey(colKey);
        const isFirstOrSecondStatus = this.isFirstOrSecondReviewerStatusKey(colKey);

        //First Reviewer Validation on status
        if (normCol === '1streviewerstatus' || normCol === 'firstreviewerstatus') {
          const statusNorm = selectedValue
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ' ')
            .trim();


          const rejectionColKey =
            this.dynamicColumns.find(c => {
              const n = this.normalizeHeaderKey(c.key);
              return (n.includes('1st') || n.includes('first')) && n.includes('reject');
            })?.key ??
            this.findDynamicKey([
              '1st Reviewer Rejections',
              '1stReviewerRejections',
              '1st Reviewer Rejection',
              'Rejections',
              'Rejection'
            ]) ?? '1st Reviewer Rejections';


          // 1. Pass / Delivered -> 'No Rejection'
          if (statusNorm === 'pass' || statusNorm === 'delivered') {
            row[rejectionColKey] = 'No Rejection';
            row.isModify = true;
            row.modifiedColumn = rejectionColKey;
            this.trackingData = [...this.trackingData];
            this.cdr.detectChanges();
            this.promptAndSaveAfterStatusChange(rowIndex);
            return;
          }

          // 2. Fail / Rejected -> Open Rejection Modal
          if (statusNorm === 'fail' || statusNorm === 'rejected') {
            this.pendingStatusRowIndex = rowIndex;
            this.pendingStatusColKey = colKey;
            this.isSystemTimePopupOpen = false;
            this.shouldPromptSaveAfterRejection = true;
            this.cdr.detectChanges();
            this.openRejectionModal(rowIndex, rejectionColKey);
            return;
          }


          // 3. Cancelled -> Enter Reason popup -> set 'Reason :<value>'
          if (statusNorm === 'cancelled' || statusNorm === 'canceled') {
            Swal.fire({
              title: 'Enter Reason',
              input: 'textarea',
              inputPlaceholder: 'Enter cancelled reason...',
              showCancelButton: true,
              confirmButtonText: 'OK',
              cancelButtonText: 'Cancel',
              preConfirm: (value) => {
                const trimmed = (value ?? '').toString().trim();
                if (!trimmed) {
                  Swal.showValidationMessage('Please enter a reason.');
                  return false;
                }
                return trimmed;
              }
            }).then((result) => {
              if (!result.isConfirmed || !result.value) {
                row[colKey] = '';
                if (target) target.value = '';
                this.cdr.detectChanges();
                return;
              }


              row[rejectionColKey] = `Reason :${result.value}`;
              row.isModify = true;
              row.modifiedColumn = rejectionColKey;
              this.trackingData = [...this.trackingData];
              this.cdr.detectChanges();
              this.promptAndSaveAfterStatusChange(rowIndex);
            });
            return;
          }

          // 4. On-Hold Review Completed -> Enter Reason -> OK -> Rejection Modal
          if (statusNorm === 'on hold review completed') {
            Swal.fire({
              title: 'Enter Reason',
              input: 'textarea',
              inputPlaceholder: 'Enter reason...',
              showCancelButton: true,
              confirmButtonText: 'OK',
              cancelButtonText: 'Cancel',
              preConfirm: (value) => {
                const trimmed = (value ?? '').toString().trim();
                if (!trimmed) {
                  Swal.showValidationMessage('Please enter a reason.');
                  return false;
                }
                return trimmed;
              }
            }).then((result) => {
              if (!result.isConfirmed || !result.value) {
                row[colKey] = '';
                if (target) target.value = '';
                this.pendingRejectionReason = '';
                this.rejectionFlowMode = 'rejection-only';
                this.cdr.detectChanges();
                return;
              }

              const reasonText = `Reason :${result.value}`;
              row[rejectionColKey] = reasonText;
              row.isModify = true;
              row.modifiedColumn = rejectionColKey;
              this.trackingData = [...this.trackingData];

              this.pendingStatusRowIndex = rowIndex;
              this.pendingStatusColKey = colKey;
              this.pendingRejectionReason = reasonText;
              this.rejectionFlowMode = 'reason-then-rejection';
              this.shouldPromptSaveAfterRejection = true;
              this.cdr.detectChanges();

              this.openRejectionModal(rowIndex, rejectionColKey);

            });
            return;
          }

          // 5. On-Hold Review Pending -> Enter Reason only
          if (statusNorm === 'on hold review pending') {
            this.pendingRejectionReason = '';
            this.rejectionFlowMode = 'rejection-only';

            Swal.fire({
              title: 'Enter Reason',
              input: 'textarea',
              inputPlaceholder: 'Enter reason...',
              showCancelButton: true,
              confirmButtonText: 'OK',
              cancelButtonText: 'Cancel',
              preConfirm: (value) => {
                const trimmed = (value ?? '').toString().trim();
                if (!trimmed) {
                  Swal.showValidationMessage('Please enter a reason.');
                  return false;
                }
                return trimmed;
              }
            }).then((result) => {
              if (!result.isConfirmed || !result.value) {
                row[colKey] = '';
                if (target) target.value = '';
                this.cdr.detectChanges();
                return;
              }

              row[rejectionColKey] = `Reason :${result.value}`;
              row.isModify = true;
              row.modifiedColumn = rejectionColKey;
              this.trackingData = [...this.trackingData];
              this.cdr.detectChanges();
              this.promptAndSaveAfterStatusChange(rowIndex);
            });
            return;
          }

          // 6. Incorrect Report -> Direct text, no popup
          if (statusNorm === 'incorrect report') {
            this.pendingRejectionReason = '';
            this.rejectionFlowMode = 'rejection-only';
            row[rejectionColKey] = 'Incorrect Report';
            row.isModify = true;
            row.modifiedColumn = rejectionColKey;
            this.trackingData = [...this.trackingData];
            this.cdr.detectChanges();
            this.promptAndSaveAfterStatusChange(rowIndex);
            return;
          }

          this.cdr.detectChanges();
          this.promptAndSaveAfterStatusChange(rowIndex);
          return;
        }



        if (normCol === '2ndreviewerstatus') {

          const { businessTatKey } = this.resolveSystemTimeKeys();

          const firstKey =
            this.findDynamicKey(['1st  Reviewer', '1st Reviewer', '1stReviewer', 'First Reviewer']) ??
            '1st  Reviewer';

          const firstAssignee = row[firstKey] ?? row['1st  Reviewer'] ?? row['1st Reviewer'];

          if (this.hasMeaningfulValue(firstAssignee)) {
            const firstStage = this.resolveStageKeys(firstKey);
            const firstStatus = firstStage.statusKey ? row[firstStage.statusKey] : '';
            if (!this.isReleasedOrDoneStatus(firstStatus)) {
              target.value = '';
              row[colKey] = '';
              this.cdr.detectChanges();
              Swal.fire({
                icon: 'warning',
                title: 'Validation Error',
                text: '1st Reviewer status is INCOMPLETE.. Please complete 1st Reviewer status before updating 2nd Reviewer status.',
                confirmButtonColor: '#3085d6'
              });
              return;
            }
          }



          const statusNorm = selectedValue
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ' ')
            .trim();

          const rejectionColKey =
            this.dynamicColumns.find(c => {
              const n = this.normalizeHeaderKey(c.key);
              return (n.includes('2nd') || n.includes('second')) && n.includes('reject');
            })?.key ??
            this.findDynamicKey([
              '2nd Reviewer Rejections',
              '2ndReviewerRejections',
              '2nd Reviewer Rejection',
              'Rejections',
              'Rejection'
            ]) ??
            colKey;

          // 1) Rejected -> Direct Rejection Modal -> OK opens Process Feedback popup

          if (statusNorm === 'rejected') {
            this.statusFlowQueue = ['tat', 'feedback'];
            this.pendingStatusRowIndex = rowIndex;
            this.pendingStatusColKey = colKey;
            this.feedbackTargetRowIndex = rowIndex;
            this.feedbackTargetColKey = rejectionColKey;
            this.isSystemTimePopupOpen = false;
            this.cdr.detectChanges();
            this.openRejectionModal(rowIndex, rejectionColKey);
            return;
          }
          // 2. PASS
          if (
            statusNorm === 'delivered' ||
            statusNorm === 'deliverd' ||
            statusNorm === 'pass'

          ) {
            this.statusFlowQueue = ['feedback'];
            this.pendingStatusRowIndex = rowIndex;
            this.pendingStatusColKey = colKey;
            this.feedbackTargetRowIndex = rowIndex;
            this.feedbackTargetColKey = rejectionColKey;
            this.pendingRejectionReason = '';
            this.rejectionFlowMode = 'rejection-only';
            this.openFeedbackAfterRejection = false;
            this.isRejectionModalOpen = false;

            row[rejectionColKey] = 'No Rejection';


            row.isModify = true;
            row.modifiedColumn = rejectionColKey;
            this.trackingData = [...this.trackingData];
            this.cdr.detectChanges();

            this.openSystemTimePopup(rowIndex, colKey, target);
            return;
          }

          // 3. Cancelled
          if (statusNorm === 'cancelled' || statusNorm === 'canceled') {
            this.promptForReason('Enter cancelled reason...').then((reason) => {
              if (!reason) {
                row[colKey] = '';
                if (target) target.value = '';
                this.statusFlowQueue = [];
                this.cdr.detectChanges();
                return;
              }

              row[rejectionColKey] = `Reason :${reason}`;
              if (businessTatKey) row[businessTatKey] = '0:00';
              row.isModify = true;
              row.modifiedColumn = rejectionColKey;
              this.statusFlowQueue = [];
              this.pendingRejectionReason = '';
              this.rejectionFlowMode = 'rejection-only';
              this.openFeedbackAfterRejection = false;
              this.isRejectionModalOpen = false;
              this.isSystemTimePopupOpen = false;
              this.trackingData = [...this.trackingData];
              this.cdr.detectChanges();

              this.promptAndSaveAfterStatusChange(rowIndex);
            });
            return;
          }

          //4 ) Incorrect Report -> NO Business TAT popup, direct save prompt

          if (statusNorm === 'incorrect report') {
            this.statusFlowQueue = [];
            this.pendingRejectionReason = '';
            this.rejectionFlowMode = 'rejection-only';
            this.openFeedbackAfterRejection = false;
            this.isRejectionModalOpen = false;
            this.isSystemTimePopupOpen = false;

            row[rejectionColKey] = 'Incorrect Report';
            if (businessTatKey) row[businessTatKey] = '00:00';
            row.isModify = true;
            row.modifiedColumn = rejectionColKey;
            this.trackingData = [...this.trackingData];
            this.cdr.detectChanges();

            this.promptAndSaveAfterStatusChange(rowIndex);
            return;
          }

          // 4)  NO Business TAT popup, direct save prompt

          if (statusNorm.includes('on hold review completed')) {
            this.pendingRejectionReason = '';
            this.rejectionFlowMode = 'rejection-only';
            this.isSystemTimePopupOpen = false;
            this.openFeedbackAfterRejection = false;
            this.promptForReason('Enter reason...').then((reason) => {
              if (!reason) {
                row[colKey] = '';
                if (target) target.value = '';
                this.statusFlowQueue = [];
                this.pendingStatusRowIndex = -1;
                this.pendingStatusColKey = '';
                this.pendingRejectionReason = '';
                this.rejectionFlowMode = 'rejection-only';
                this.cdr.detectChanges();
                return;
              }

              const reasonText = `Reason :${reason}\n`;
              row[rejectionColKey] = reasonText;
              if (businessTatKey) row[businessTatKey] = '00:00';
              row.isModify = true;
              row.modifiedColumn = rejectionColKey;
              this.pendingRejectionReason = reasonText;
              this.rejectionFlowMode = 'reason-then-rejection';
              this.statusFlowQueue = [];
              this.shouldPromptSaveAfterRejection = true;
              this.pendingStatusRowIndex = rowIndex;
              this.pendingStatusColKey = colKey;
              this.feedbackTargetRowIndex = rowIndex;
              this.feedbackTargetColKey = rejectionColKey;
              this.trackingData = [...this.trackingData];
              this.cdr.detectChanges();
              this.openRejectionModal(rowIndex, rejectionColKey);
            });
            return;
          }

          // On-Hold Review Completed -> Enter Reason -> System Time popup -> Feedback (if 1st Reviewer completed)
          if (statusNorm.includes('on hold review pending')) {
            this.pendingRejectionReason = '';
            this.rejectionFlowMode = 'rejection-only';
            this.isSystemTimePopupOpen = false;
            this.isRejectionModalOpen = false;
            this.openFeedbackAfterRejection = false;

            this.promptForReason('Enter reason...').then((reason) => {
              if (!reason) {
                row[colKey] = '';
                if (target) target.value = '';
                this.statusFlowQueue = [];
                this.pendingStatusRowIndex = -1;
                this.pendingStatusColKey = '';
                this.pendingRejectionReason = '';
                this.rejectionFlowMode = 'rejection-only';
                this.cdr.detectChanges();
                return;
              }

              row[rejectionColKey] = `Reason :${reason}\n`;
              if (businessTatKey) row[businessTatKey] = '00:00';
              row.isModify = true;
              row.modifiedColumn = rejectionColKey;

              this.statusFlowQueue = ['feedback'];
              this.pendingStatusRowIndex = rowIndex;
              this.pendingStatusColKey = colKey;
              this.feedbackTargetRowIndex = rowIndex;
              this.feedbackTargetColKey = rejectionColKey;

              this.trackingData = [...this.trackingData];
              this.cdr.detectChanges();

              this.promptAndSaveAfterStatusChange(rowIndex);
            });
            return;
          }
          if (businessTatKey) row[businessTatKey] = '00:00';
          this.statusFlowQueue = [];
          this.isRejectionModalOpen = false;
          this.openFeedbackAfterRejection = false;
          this.isSystemTimePopupOpen = false;
          this.cdr.detectChanges();
          this.promptAndSaveAfterStatusChange(rowIndex);
          return;
        }



        // Auditors Status Change Code (No Business TAT / System Time popup)
        if (normCol === 'auditorstatus') {
          const secondKey =
            this.findDynamicKey(['2nd Reviewer', '2ndReviewer', 'Second Reviewer']) ??
            '2nd Reviewer';
          const secondAssignee = row[secondKey] ?? row['2nd Reviewer'] ?? row['2ndReviewer'];
          const secondStage = this.resolveStageKeys(secondKey);
          const secondStatus = secondStage.statusKey ? row[secondStage.statusKey] : '';

          if (
            !this.hasMeaningfulValue(secondAssignee) ||
            !this.isReleasedOrDoneStatus(secondStatus)
          ) {
            target.value = '';
            row[colKey] = '';
            this.cdr.detectChanges();
            Swal.fire({
              icon: 'warning',
              title: 'Validation Error',
              text: '2nd Reviewer status is INCOMPLETE. Please complete 2nd Reviewer status before updating Auditor status.',
              confirmButtonColor: '#3085d6'
            });
            return;
          }

          const statusNorm = selectedValue
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ' ')
            .trim();

          const rejectionColKey =
            this.dynamicColumns.find(c => {
              const n = this.normalizeHeaderKey(c.key);
              return (n.includes('auditor') || n.includes('3rd')) && n.includes('reject');
            })?.key ??
            this.findDynamicKey([
              'Auditor Rejections',
              'AuditorRejection',
              '3rd Reviewer Rejections',
              'Rejections',
              'Rejection'
            ]) ??
            colKey;

          const secondReviewerFeedbackKey = this.resolveSecondReviewerFeedbackKey(row);

          // 1) Rejected -> Rejection Modal -> Feedback (2nd Reviewer)
          if (statusNorm === 'rejected') {
            this.statusFlowQueue = ['feedback'];
            this.pendingStatusRowIndex = rowIndex;
            this.pendingStatusColKey = colKey;
            this.feedbackTargetRowIndex = rowIndex;
            this.feedbackTargetColKey = secondReviewerFeedbackKey;
            this.isSystemTimePopupOpen = false;
            this.cdr.detectChanges();
            this.openRejectionModal(rowIndex, rejectionColKey);
            return;
          }

          // 2) Delivered / Pass / Incorrect Report -> Feedback (2nd Reviewer)
          if (
            statusNorm === 'delivered' ||
            statusNorm === 'deliverd' ||
            statusNorm === 'pass' ||
            statusNorm === 'incorrect report'
          ) {
            this.statusFlowQueue = ['feedback'];
            this.pendingStatusRowIndex = rowIndex;
            this.pendingStatusColKey = colKey;
            this.feedbackTargetRowIndex = rowIndex;
            this.feedbackTargetColKey = secondReviewerFeedbackKey;
            this.pendingRejectionReason = '';
            this.rejectionFlowMode = 'rejection-only';
            this.openFeedbackAfterRejection = false;
            this.isRejectionModalOpen = false;

            row[rejectionColKey] =
              statusNorm === 'incorrect report' ? 'Incorrect Report' : 'No Rejection';
            row.isModify = true;
            row.modifiedColumn = rejectionColKey;
            this.trackingData = [...this.trackingData];
            this.cdr.detectChanges();

            this.openAuditorFeedbackDirect(rowIndex, colKey);
            return;
          }

          // 3) Cancelled -> Reason -> Feedback (2nd Reviewer)
          if (statusNorm === 'cancelled' || statusNorm === 'canceled') {
            this.promptForReason('Enter cancelled reason...').then((reason) => {
              if (!reason) {
                row[colKey] = '';
                if (target) target.value = '';
                this.statusFlowQueue = [];
                this.cdr.detectChanges();
                return;
              }

              row[rejectionColKey] = `Reason :${reason}`;
              row.isModify = true;
              row.modifiedColumn = rejectionColKey;
              this.statusFlowQueue = ['feedback'];
              this.pendingStatusRowIndex = rowIndex;
              this.pendingStatusColKey = colKey;
              this.feedbackTargetRowIndex = rowIndex;
              this.feedbackTargetColKey = secondReviewerFeedbackKey;
              this.openFeedbackAfterRejection = false;
              this.isRejectionModalOpen = false;
              this.trackingData = [...this.trackingData];
              this.cdr.detectChanges();
              this.openAuditorFeedbackDirect(rowIndex, colKey);
            });
            return;
          }

          // 4) On-Hold Review Completed -> Reason -> Rejection Modal -> Feedback (2nd Reviewer)
          if (statusNorm.includes('on hold review completed')) {
            this.pendingRejectionReason = '';
            this.rejectionFlowMode = 'rejection-only';
            this.isSystemTimePopupOpen = false;
            this.openFeedbackAfterRejection = false;

            this.promptForReason('Enter reason...').then((reason) => {
              if (!reason) {
                row[colKey] = '';
                if (target) target.value = '';
                this.statusFlowQueue = [];
                this.pendingStatusRowIndex = -1;
                this.pendingStatusColKey = '';
                this.pendingRejectionReason = '';
                this.rejectionFlowMode = 'rejection-only';
                this.cdr.detectChanges();
                return;
              }

              const reasonText = `Reason :${reason}\n`;
              row[rejectionColKey] = reasonText;
              row.isModify = true;
              row.modifiedColumn = rejectionColKey;
              this.pendingRejectionReason = reasonText;
              this.rejectionFlowMode = 'reason-then-rejection';
              this.statusFlowQueue = ['feedback'];
              this.pendingStatusRowIndex = rowIndex;
              this.pendingStatusColKey = colKey;
              this.feedbackTargetRowIndex = rowIndex;
              this.feedbackTargetColKey = secondReviewerFeedbackKey;
              this.trackingData = [...this.trackingData];
              this.cdr.detectChanges();
              this.openRejectionModal(rowIndex, rejectionColKey);
            });
            return;
          }

          // 5) On-Hold Review Pending -> Reason -> Feedback (2nd Reviewer)
          if (statusNorm.includes('on hold review pending')) {
            this.pendingRejectionReason = '';
            this.rejectionFlowMode = 'rejection-only';
            this.isSystemTimePopupOpen = false;
            this.isRejectionModalOpen = false;
            this.openFeedbackAfterRejection = false;

            this.promptForReason('Enter reason...').then((reason) => {
              if (!reason) {
                row[colKey] = '';
                if (target) target.value = '';
                this.statusFlowQueue = [];
                this.pendingStatusRowIndex = -1;
                this.pendingStatusColKey = '';
                this.pendingRejectionReason = '';
                this.rejectionFlowMode = 'rejection-only';
                this.cdr.detectChanges();
                return;
              }

              row[rejectionColKey] = `Reason :${reason}\n`;
              row.isModify = true;
              row.modifiedColumn = rejectionColKey;
              this.statusFlowQueue = ['feedback'];
              this.pendingStatusRowIndex = rowIndex;
              this.pendingStatusColKey = colKey;
              this.feedbackTargetRowIndex = rowIndex;
              this.feedbackTargetColKey = secondReviewerFeedbackKey;
              this.trackingData = [...this.trackingData];
              this.cdr.detectChanges();

              this.openAuditorFeedbackDirect(rowIndex, colKey);
            });
            return;
          }

          // 6) All other Auditor statuses -> Save prompt directly (no System Time popup)
          this.isRejectionModalOpen = false;
          this.openFeedbackAfterRejection = false;
          this.cdr.detectChanges();
          this.promptAndSaveAfterStatusChange(rowIndex);
          return;
        }

        this.cdr.detectChanges();
        if (isFirstOrSecondStatus) {
          this.promptAndSaveAfterStatusChange(rowIndex);
        }
        return;
      } else {
        row[colKey] = '';
        if (stage.endDateKey) row[stage.endDateKey] = '';
        if (stage.tatKey) row[stage.tatKey] = '';
        this.calculateFinalTAT(rowIndex);

        const clearedNorm: string = this.normalizeHeaderKey(colKey);
        if (clearedNorm === '2ndreviewerstatus') {
          const { receivedKey, deliveredKey, businessTatKey } = this.resolveSystemTimeKeys();

          if (receivedKey in row) row[receivedKey] = '';
          if (deliveredKey in row) row[deliveredKey] = '';
          if (businessTatKey in row) row[businessTatKey] = '';
        }
      }
      this.cdr.detectChanges();
      return;
    }
    row[colKey] = selectedValue;
    this.cdr.detectChanges();
  }



  private promptForReason(placeholder: string): Promise<string | null> {
    return Swal.fire({
      title: 'Enter Reason',
      input: 'textarea',
      inputPlaceholder: placeholder,
      showCancelButton: true,
      confirmButtonText: 'OK',
      cancelButtonText: 'Cancel',
      target: document.body,
      heightAuto: false,
      preConfirm: (value) => {
        const trimmed = (value ?? '').toString().trim();
        if (!trimmed) {
          Swal.showValidationMessage('Please enter a reason.');
          return false;
        }
        return trimmed;
      }
    }).then((result) => (result.isConfirmed && result.value ? result.value : null));
  }

  captureStatusSnapshot(rowIndex: number, colKey: string, currentValue: any): void {
    const norm = this.normalizeHeaderKey(colKey);
    if (
      norm !== '1streviewerstatus' &&
      norm !== 'firstreviewerstatus' &&
      norm !== '2ndreviewerstatus' &&
      norm !== 'auditorstatus'
    ) {
      return;
    }

    if (
      this.pendingStatusRowIndex === rowIndex &&
      this.pendingStatusColKey === colKey &&
      this.statusFlowQueue.length > 0
    ) {
      return;
    }

    this.statusBackupMap.set(`${rowIndex}_${colKey}`, currentValue ?? '');
  }


  calculateProcessTAT(rowIndex: number, stagePrefix: string): void {
    const row = this.trackingData[rowIndex];
    if (!row) return;
    const stage = this.resolveStageKeys(stagePrefix);
    const startStr = stage.startDateKey ? row[stage.startDateKey] : '';
    const endStr = stage.endDateKey ? row[stage.endDateKey] : '';
    if (stage.tatKey) {
      if (startStr && endStr) {
        const start = this.parseMmDdYyyyDate(startStr);
        const end = this.parseMmDdYyyyDate(endStr);
        if (start && end) {
          const differenceInMs = end.getTime() - start.getTime();
          if (differenceInMs > 0) {
            const totalMinutes = Math.floor(differenceInMs / (1000 * 60));
            const hours = Math.floor(totalMinutes / 60);
            const minutes = totalMinutes % 60;
            row[stage.tatKey] = `${hours}h ${minutes}m`;
          } else {
            row[stage.tatKey] = '0h 0m';
          }
        } else {
          row[stage.tatKey] = '';
        }
      } else {
        row[stage.tatKey] = '';
      }
    }

    this.calculateFinalTAT(rowIndex);
  }


  calculateFinalTAT(rowIndex: number): void {
    const row = this.trackingData[rowIndex];
    if (!row) return;
    const parseTatToMinutes = (tatStr: string): number => {
      if (!tatStr || tatStr.toString().trim() === '') return 0;
      const hoursMatch = tatStr.toString().match(/(\d+)\s*h/);
      const minutesMatch = tatStr.toString().match(/(\d+)\s*m/);
      const hours = hoursMatch ? parseInt(hoursMatch[1], 10) : 0;
      const minutes = minutesMatch ? parseInt(minutesMatch[1], 10) : 0;
      return hours * 60 + minutes;
    };
    let totalMinutes = 0;
    this.dynamicColumns.forEach(col => {
      const norm = this.normalizeHeaderKey(col.key);
      if (norm.endsWith('tat') && norm !== 'finaltat' && norm !== 'businesstat') {
        totalMinutes += parseTatToMinutes(row[col.key] || '');
      }
    });
    const finalValue = totalMinutes > 0
      ? `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`
      : '0h 0m';
    const finalTatKey = this.findDynamicKey(['Final TAT', 'FinalTAT']);
    if (finalTatKey) {
      row[finalTatKey] = finalValue;
    }
  }

  private parseMmDdYyyyDate(dateStr: string): Date | null {
    try {
      const parts = dateStr.toString().trim().split(' ');
      const dateParts = parts[0].split('/');
      const timeParts = (parts[1] || '00:00').split(':');
      if (dateParts.length === 3) {
        const mm = parseInt(dateParts[0], 10) - 1;
        const dd = parseInt(dateParts[1], 10);
        const yyyy = parseInt(dateParts[2], 10);
        const hours = parseInt(timeParts[0] || '0', 10);
        const minutes = parseInt(timeParts[1] || '0', 10);
        return new Date(yyyy, mm, dd, hours, minutes);
      }
      return null;
    } catch {
      return null;
    }
  }

  updateSelectValue(event: Event, rowIndex: number, colKey: string): void {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    const val = target?.value ?? '';
    const row = this.trackingData[rowIndex];
    if (!row) return;
    row[colKey] = val;
    row.isModify = true;
    row.modifiedColumn = colKey;
    if (this.normalizeHeaderKey(colKey) === 'clientcode') {
      this.bindByClientCode(rowIndex, val);
    }
  }

  onPmDateSelection(event: Event, rowIndex: number, colKey: string): void {
    const target = event.target as HTMLInputElement;
    if (!target?.value) return;
    const parts = target.value.split('-');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const formattedDate = `${parts[2]}-${months[parseInt(parts[1], 10) - 1]}-${parts[0]}`;
    this.updateSelectValue({ target: { value: formattedDate } } as any, rowIndex, colKey);
  }

  onDateTimeFocus(_event: FocusEvent, _rowIndex: number, _colKey: string): void { }

  setDefaultDate(_event: FocusEvent, rowIndex: number, col: any): void {
    if (!this.trackingData[rowIndex] || this.trackingData[rowIndex][col.key]) return;
    if (col.dataType === 'date') {
      this.trackingData[rowIndex][col.key] = this.getTodayDateForOrder();
      this.trackingData[rowIndex].isModify = true;
    }
  }


  onProcessBlur(_colKey: string, _row: any): void { }

  moveRow(_event: KeyboardEvent): void { }

  saveOrUpdateRow(rowIndex: number): void {
    const currentRow = this.trackingData[rowIndex];
    if (!currentRow) return;

    const orderNo = this.getOrderNumber(currentRow);
    if (!orderNo || orderNo.toString().trim() === '') {
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: "Please enter 'Order#' before saving.",
        confirmButtonColor: '#3085d6'
      });
      return;
    }


    const orderDate = this.getOrderDate(currentRow);

    if (!orderDate || orderDate.toString().trim() === '') {
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: "Please enter 'Order Date' before saving.",
        confirmButtonColor: '#3085d6'
      });
      return;
    }

    if (!this.canUserUpdateRow(currentRow)) {
      Swal.fire({
        icon: 'warning',
        title: 'Permission Denied',
        text: 'You can only update orders that are currently assigned to you.',
        confirmButtonColor: '#3085d6'
      });
      return;
    }

    const rowId = Number(currentRow['RowId'] || currentRow['TrackingSheetID'] || currentRow['id'] || 0);
    const empId = Number(localStorage.getItem('EmployeeID') || this.loggedInEmpId || 0);

    const endingUpdatePattern = /(?:^|[\s\-_./])(u+p+d+a*t+e+[a-z]*)$/i;
    const normalizeEndingUpdate = (val: string): string => {
      const trimmedEnd = val.trimEnd();
      if (!endingUpdatePattern.test(trimmedEnd)) return val;
      const trailingSpace = val.slice(trimmedEnd.length);
      return `${trimmedEnd.replace(/(u+p+d+a*t+e+[a-z]*)$/i, 'Update')}${trailingSpace}`;
    };

    const orderNoCol = this.dynamicColumns.find(col => {
      const norm = this.normalizeHeaderKey(col.key);
      return col.fieldConfigId === 2925 || norm === 'order#' || norm === 'ordernumber';
    });

    const orderNameCol = this.dynamicColumns.find(col => {
      const norm = this.normalizeHeaderKey(col.key);
      return norm === 'ordername' || norm === 'order_name';
    });

    const updateValueInRow = (colKey?: string) => {
      if (!colKey || currentRow[colKey] === undefined || currentRow[colKey] === null) return;
      const raw = currentRow[colKey].toString();
      const normalized = normalizeEndingUpdate(raw);
      if (normalized !== raw) {
        currentRow[colKey] = normalized;
        currentRow.isModify = true;
        currentRow.modifiedColumn = colKey;
      }
    };

    updateValueInRow(orderNoCol?.key);
    updateValueInRow(orderNameCol?.key);

    const payload = this.dynamicColumns
      .filter(col => currentRow[col.key] !== undefined && currentRow[col.key] !== null)
      .map(col => {
        const isOrderDate = this.isOrderDateColumn(col.key) || col.fieldConfigId === 2933;
        let formattedVal = isOrderDate
          ? this.formatToDdMmmYyyy(currentRow[col.key])
          : currentRow[col.key].toString();

        if (isOrderDate) {
          currentRow[col.key] = formattedVal;
        }

        const normCol = this.normalizeHeaderKey(col.key);
        const isOrderField =
          col.fieldConfigId === 2925 ||
          normCol === 'order#' ||
          normCol === 'ordernumber' ||
          normCol === 'ordername' ||
          normCol === 'order_name';

        if (isOrderField) {
          const normalized = normalizeEndingUpdate(formattedVal);
          if (normalized !== formattedVal) {
            formattedVal = normalized;
            currentRow[col.key] = formattedVal;
          }
        }

        return {
          RowId: rowId,
          FieldConfigId: col.fieldConfigId,
          FieldName: col.key,
          DataType: col.dataType,
          FieldValue: formattedVal,
          ProjectId: this.projectId,
          EmployeeId: empId
        };
      });

    if (payload.length === 0) {
      Swal.fire('Info', 'No changes to save.', 'info');
      return;
    }

    console.log('[SAVE-DEBUG]', {
      orderNo: this.getOrderNumber(currentRow),
      allCols: this.dynamicColumns.map(c => ({ id: c.fieldConfigId, key: c.key })),
      payloadOrderField: payload.find(
        p => p.FieldConfigId === 2925 || this.normalizeHeaderKey(p.FieldName) === 'ordername'
      )
    });

    this.isLoading = true;
    this.loadingMessage = 'Saving valuation data...';
    this.cdr.detectChanges();
    this.http
      .post(`${this.authService.baseUrl}/TrackingSheet/UpdateTrackingSheetValues`, payload)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res: any) => {
          this.isLoading = false;
          const isOk =
            res === true ||
            res?.success === true ||
            res?.Success === true ||
            res?.isSuccess === true ||
            res?.status === 200 ||
            (typeof res?.message === 'string' && res.message.toLowerCase().includes('success'));
          if (isOk) {
            currentRow.isNew = false;
            currentRow.isModify = false;
            this.cdr.detectChanges();
            Swal.fire('Success', 'Order Saved Successfully.', 'success').then(() => {
              this.refreshCurrentData();
            });
          } else {
            this.cdr.detectChanges();
            Swal.fire('Warning', res?.message || 'Save completed with warnings.', 'warning');
            this.refreshCurrentData();
          }
        },
        error: (err: any) => {
          this.isLoading = false;
          this.cdr.detectChanges();
          console.error('Save error:', err);
          Swal.fire('Error', err?.error?.message || 'Failed to save valuation record.', 'error');
          this.refreshCurrentData();
        }
      });
  }

  onRefreshClick(): void {
    this.isRefreshing = true;
    this.refreshCurrentData();
    setTimeout(() => {
      this.isRefreshing = false;
      this.cdr.detectChanges();
    }, 500);
  }


  refreshCurrentData(): void {
    const fromParam = this.toIsoDateString(this.selectedFromDate);
    const toParam = this.toIsoDateString(this.selectedToDate);
    const apiUrl = `${this.authService.baseUrl}/TrackingSheet/GetTrackingSheetData?projectId=${this.projectId}&fromDate=${encodeURIComponent(fromParam)}&toDate=${encodeURIComponent(toParam)}`;
    this.http.get(apiUrl).subscribe({
      next: (response: any) => {
        if (response) {
          const resolvedTrackingData =
            response.columns && response.data
              ? response
              : response.trackingData
                ? response.trackingData
                : Array.isArray(response)
                  ? { columns: this.dynamicColumns, data: response }
                  : response;
          const stateToSave = {
            projectId: this.projectId,
            projectName: this.selectedProjectName,
            fromDate: this.selectedFromDate,
            toDate: this.selectedToDate,
            trackingData: resolvedTrackingData
          };
          this.parseTrackingSheetData(stateToSave);
          this.originalTrackingData = [...this.trackingData];
          this.cdr.detectChanges();
          this.scrollToFirstReviewer();

        }
      },
      error: (err: any) => {
        console.error('Refresh error:', err);
        this.cdr.detectChanges();
      }
    });
  }

  onSearchChange(): void {
    if (!this.searchText || this.searchText.trim() === '') {
      this.trackingData = [...this.originalTrackingData];
      return;
    }
    const q = this.searchText.toLowerCase().trim();
    this.trackingData = this.originalTrackingData.filter(row =>
      Object.values(row).some(val => val !== null && val !== undefined && val.toString().toLowerCase().includes(q))
    );
  }

  goBack(event: Event): void {
    event.preventDefault();
    localStorage.removeItem(this.cacheKey);
    this.router.navigate(['/dashboard']);
  }

  closeOrderTrackingPopup(): void {
    this.isOrderTrackingPopupOpen = false;
  }


  onFileUploadedSuccess(_event: any): void { }

  onFileSelectedForUpload(_event: any): void { }



  //feedback
  onFeedbackSubmitted(feedbackData: any): void {
    if (!feedbackData) return;

    const rowIndex = typeof feedbackData.rowIndex === 'number' && feedbackData.rowIndex >= 0
      ? feedbackData.rowIndex
      : this.feedbackTargetRowIndex;
    const row = rowIndex >= 0 ? this.trackingData?.[rowIndex] : this.selectedRowData;

    const isAuditorFeedback = this.normalizeHeaderKey(this.pendingStatusColKey) === 'auditorstatus';

   const isNoFeedback =
      (feedbackData?.errorType ?? '').toString().trim().toLowerCase() === 'no feedback' ||
      (feedbackData?.feedbackType ?? '').toString().trim().toLowerCase() === 'no feedback';

    const errorText = isNoFeedback
      ? 'No Feedback'
      : (feedbackData?.feedback ?? feedbackData?.errorDescription ?? '').toString().trim();

    const rawShouldBe = isNoFeedback ? '' : (feedbackData?.shouldBe ?? '').toString().trim();
    const shouldBeText = rawShouldBe.replace(/^should\s*be\s*:?\s*/i, '').trim();

    const combinedFeedback = isNoFeedback
      ? 'No Feedback'
      : [errorText, shouldBeText ? `ShouldBe: ${shouldBeText}` : '']
          .filter(Boolean)
          .join(' | ');



    const parsedOrderDate = feedbackData.orderDate
      ? this.parseFlexibleDateTime(feedbackData.orderDate) ?? new Date(feedbackData.orderDate)
      : null;
    const formattedOrderDate =
      parsedOrderDate && !isNaN(parsedOrderDate.getTime())
        ? parsedOrderDate
          .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
          .replace(/ /g, '-')
          .replace(/sept/gi, 'sep')
        : null;


    // const parsedOrderDate = feedbackData.orderDate
    //   ? this.parseFlexibleDateTime(feedbackData.orderDate) ?? new Date(feedbackData.orderDate)
    //   : null;

    // const formattedOrderDate = new Date()
    //   .toLocaleDateString('en-GB', {
    //     day: '2-digit',
    //     month: 'short',
    //     year: 'numeric',
    //     timeZone: 'America/New_York'
    //   })
    //   .replace(/ /g, '-')
    //   .replace(/sept/gi, 'sep');


    const parsedReceivedDate = feedbackData.feedbackReceivedDate
      ? this.parseFlexibleDateTime(feedbackData.feedbackReceivedDate) ??
      new Date(feedbackData.feedbackReceivedDate)
      : null;

    const formattedReceivedDate = parsedReceivedDate && !isNaN(parsedReceivedDate.getTime())
      ? parsedReceivedDate.toISOString()
      : null;

    const resolvedEmpId = Number(feedbackData.empId || this.loggedInEmpId) || 0;
    const resolvedProcessId = Number(feedbackData.processId || this.processId) || 0;
    const resolvedOrderNumber = (
      feedbackData.orderNumber ||
      (row ? this.getOrderNumber(row) : '') ||
      ''
    )
      .toString()
      .trim();


    const resolvedErrorDoneBy = isAuditorFeedback
      ? (row ? this.getSecondReviewerValue(row) : '') ||
      (feedbackData.pqa || this.currentFeedbackPqa || '').toString().trim()
      : (feedbackData.pqa || this.currentFeedbackPqa || '').toString().trim();

    const payload = {
      projectId: this.projectId,
      processId: resolvedProcessId,
      orderNumber: resolvedOrderNumber,
      processName: (
        feedbackData.processName ||
        this.currentFeedbackProcessName ||
        row?.processName ||
        ''
      )
        .toString()
        .trim(),
      previousProcessName: (
        feedbackData.previousProcessName ||
        this.currentPreviousProcessName ||
        row?.processName ||
        ''
      )
        .toString()
        .trim(),
      feedback: combinedFeedback,
      empId: resolvedEmpId,
      rowIndex,
      dealNo: feedbackData.dealNo || '',
      criticality: feedbackData.criticality || '',
      orderDate: formattedOrderDate,
      errorType: feedbackData.errorType || '',
      errorField: feedbackData.errorField || '',
      feedbackType: feedbackData.feedbackType || '',
      feedbackReceivedDate: formattedReceivedDate,
      shouldBe: shouldBeText,
      remark: (feedbackData.remark ?? '').toString().trim(),
      errorDoneBy: resolvedErrorDoneBy,
      feedbackGivenBy: (feedbackData.empcode || this.loggedInUserCode || '').toString().trim(),
      //addedBy: resolvedEmpId ? String(resolvedEmpId) : ''
      addedBy: resolvedEmpId,
      errorDescription: errorText
    };

    const apiUrl = `${this.authService.baseUrl}/TrackingSheet/SaveProcessFeedback`;

    this.isLoading = true;
    this.loadingMessage = 'Saving feedback...';
    this.cdr.detectChanges();

    this.http
      .post(apiUrl, payload)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          const targetFeedbackKey = isAuditorFeedback
            ? (this.feedbackTargetColKey && !this.normalizeHeaderKey(this.feedbackTargetColKey).endsWith('status')
              ? this.feedbackTargetColKey
              : this.resolveSecondReviewerFeedbackKey(row))
            : this.resolveFirstReviewerFeedbackKey(row);

          if (row && combinedFeedback) {
            const existing = (row[targetFeedbackKey] ?? '').toString().trim();
            const isPlaceholder =
              !existing ||
              existing.toLowerCase() === 'no rejection' ||
              existing.toLowerCase() === 'rejection';

            row[targetFeedbackKey] = isPlaceholder
              ? combinedFeedback
              : `${existing}\n${combinedFeedback}`;
            row.isModify = true;
            row.modifiedColumn = targetFeedbackKey;
            this.trackingData = [...this.trackingData];
            this.originalTrackingData = [...this.trackingData];
          }

          this.feedbackAlreadySaved = true;
          this.closeFeedbackPopup();
          this.cdr.detectChanges();

          Swal.fire({
            icon: 'success',
            title: 'Saved',
            text: isAuditorFeedback
              ? 'Feedback saved to 2nd Reviewer Feedback.'
              : 'Feedback saved to 1st Reviewer Feedback.',
            confirmButtonColor: '#3085d6',
            heightAuto: false
          }).then(() => {
            if (rowIndex >= 0) {
              this.promptAndSaveAfterStatusChange(rowIndex);
            }
          });
        },

        error: (err: any) => {
          console.error('Feedback save error:', err);
          console.error('Validation errors:', JSON.stringify(err?.error?.errors ?? err?.error, null, 2));
          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: err?.error?.message || err?.error?.title || 'Failed to save feedback.',
            confirmButtonColor: '#3085d6',
            heightAuto: false,
            didOpen: (popup: HTMLElement) => {
              const container = popup.closest('.swal2-container') as HTMLElement | null;
              if (container) {
                container.style.position = 'fixed';
                container.style.inset = '0';
                container.style.zIndex = '200000';
              }
            }
          });
        }
      });
  }

  closeFeedbackPopup(rollback: boolean = false): void {
    const rowIndex = this.pendingStatusRowIndex >= 0
      ? this.pendingStatusRowIndex
      : this.feedbackTargetRowIndex;
    const statusColKey = this.pendingStatusColKey;
    const shouldRollback = rollback && !this.feedbackAlreadySaved;

    this.feedbackAlreadySaved = false;
    this.isFeedbackPopupOpen = false;
    this.feedbackTargetRowIndex = -1;
    this.feedbackTargetColKey = '';
    this.selectedRowData = null;

    if (shouldRollback) {
      this.statusFlowQueue = [];
      this.openFeedbackAfterRejection = false;
      this.pendingRejectionReason = '';
      this.rejectionFlowMode = 'rejection-only';

      const row = this.trackingData?.[rowIndex];
      if (row && statusColKey) {
        const backupKey = `${rowIndex}_${statusColKey}`;
        const restoredValue = this.statusBackupMap.has(backupKey)
          ? this.statusBackupMap.get(backupKey)
          : '';
        row[statusColKey] = restoredValue ?? '';
        this.statusBackupMap.delete(backupKey);

        const stagePrefix = statusColKey.replace(/status$/i, '').trim();
        const stage = this.resolveStageKeys(stagePrefix);
        if (!restoredValue) {
          if (stage.endDateKey) row[stage.endDateKey] = '';
          if (stage.tatKey) row[stage.tatKey] = '';
          this.calculateFinalTAT(rowIndex);
        }

        this.trackingData = [...this.trackingData];
      }

      this.pendingStatusRowIndex = -1;
      this.pendingStatusColKey = '';
    }

    this.cdr.detectChanges();
  }


  private fetchUserCode(projectId: number): void {
    this.http.get<any>(`${this.authService.baseUrl}/TrackingSheet/GetUserCode?projectId=${projectId}`).subscribe({
      next: (res: any) => {
        const list = Array.isArray(res) ? res : (res?.data || res?.userCodes || []);
        this.projectUserCodes = list.map((item: any) => item.Code).filter(Boolean);
      },
      error: (err: any) => console.error('User code fetch error:', err)
    });
  }

  private getCurrentDateTimeString(): string {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return `${mm}/${dd}/${yyyy} ${hh}:${min}`;
  }

  
  private getTodayDateForOrder(): string {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[now.getMonth()];
    const year = now.getFullYear();
    return `${day}-${month}-${year}`;
  }

  private toIsoDateString(val: string): string {
    if (!val) return '';
    const str = val.toString().trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    const dmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmy) {
      return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    }
    return str;
  }


  private formatToDdMmmYyyy(val: any): string {
    if (!val) return '';
    const str = val.toString().trim();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (/^\d{2}-[A-Za-z]{3}-\d{4}$/.test(str)) {
      return str;
    }

    const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmyMatch) {
      const dd = dmyMatch[1].padStart(2, '0');
      const mmIdx = parseInt(dmyMatch[2], 10) - 1;
      const yyyy = dmyMatch[3];
      if (mmIdx >= 0 && mmIdx < 12) {
        return `${dd}-${months[mmIdx]}-${yyyy}`;
      }
    }

    const ymdMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (ymdMatch) {
      const yyyy = ymdMatch[1];
      const mmIdx = parseInt(ymdMatch[2], 10) - 1;
      const dd = ymdMatch[3].padStart(2, '0');
      if (mmIdx >= 0 && mmIdx < 12) {
        return `${dd}-${months[mmIdx]}-${yyyy}`;
      }
    }
    return str;
  }

  openSystemTimePopup(rowIndex: number, statusColKey?: string, selectEl?: HTMLSelectElement | null): void {
    const row = this.trackingData[rowIndex];
    if (!row) return;

    const resolvedStatusKey =
      statusColKey ||
      this.findDynamicKey(['2nd Reviewer Status', '2ndReviewerStatus']) ||
      '2nd Reviewer Status';

    const { receivedKey, deliveredKey } = this.resolveSystemTimeKeys();

    this.systemTimeRowIndex = rowIndex;
    this.systemTimeStatusColKey = resolvedStatusKey;
    this.systemTimeStatusSelectEl = selectEl || null;
    this.popupSystemReceivedTime = this.toDatetimeLocalInput(row[receivedKey]);
    this.popupSystemDeliveredTime = this.toDatetimeLocalInput(row[deliveredKey]);
    this.isSystemTimePopupOpen = true;
    this.cdr.detectChanges();
  }

  closeSystemTimePopup(): void {
    const rowIndex = this.systemTimeRowIndex;
    const statusColKey = this.systemTimeStatusColKey;
    const selectEl = this.systemTimeStatusSelectEl;
    this.isSystemTimePopupOpen = false;
    this.systemTimeRowIndex = -1;
    this.systemTimeStatusColKey = '';
    this.systemTimeStatusSelectEl = null;

    if (rowIndex >= 0 && statusColKey) {
      if (selectEl) {
        selectEl.value = '';
      }
      const fakeEvent = { target: { value: '' } } as unknown as Event;
      this.onDropdownChange(fakeEvent, rowIndex, statusColKey);
      return;
    }

    this.cdr.detectChanges();
  }

  isRejectionModalOpen: boolean = false;
  isLoadingRejections: boolean = false;
  isSavingRejection: boolean = false;
  rejectionSearchText: string = '';
  rejectionList: Array<{
    rejectionId: number;
    rejection: string;
    addedBy?: string;
    addedDate?: string;
  }> = [];
  selectedRejectionMaster: { rejectionId: number; rejection: string } | null = null;
  previousRejectionText: string = '';
  newRejectionText: string = '';
  rejectionOrderNumber: string = '';
  rejectionTargetRowIndex: number = -1;
  rejectionTargetColKey: string = '';

 openRejectionModal(rowIndex: number, colKey: string): void {
    const row = this.trackingData[rowIndex];
    if (!row) return;

    this.rejectionTargetRowIndex = rowIndex;
    this.rejectionTargetColKey = colKey;
    this.rejectionOrderNumber = this.getOrderNumber(row) || '';
    this.previousRejectionText =
      this.rejectionFlowMode === 'reason-then-rejection'
        ? ''
        : (row[colKey] ?? '').toString();

    this.newRejectionText = '';
    this.rejectionSearchText = '';
    this.selectedRejectionMaster = null;
    this.isRejectionModalOpen = true;
    this.cdr.detectChanges();
  }

  saveAndApplyRejection(): void {

    const finalText = (this.newRejectionText ?? '').trim();

    if (!finalText) {
      this.showSwalAboveRejectionModal({
        icon: 'info',
        title: 'Info',
        text: 'Please enter a rejection before clicking Add.'
      });
      return;
    }

    this.isSavingRejection = false;

    this.showSwalAboveRejectionModal({
      title: 'Confirm Rejection',
      text: 'Do you want to add this rejection?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'OK',
      cancelButtonText: 'Cancel'
    }).then((result: any) => {
      if (!result.isConfirmed) {
        return;
      }

      const rowIndex = this.rejectionTargetRowIndex;
      const colKey = this.rejectionTargetColKey;
      const row = this.trackingData?.[rowIndex];

      if (row && colKey) {
        const hasReasonStep =
          this.rejectionFlowMode === 'reason-then-rejection' &&
          Boolean((this.pendingRejectionReason ?? '').trim());

        const normalizedReason = (this.pendingRejectionReason ?? '').trim();
        const formattedReason = normalizedReason.toLowerCase().startsWith('reason :')
          ? normalizedReason
          : `Reason :${normalizedReason}`;

        row[colKey] = hasReasonStep
          ? `${formattedReason}\nRejection :${finalText}`
          : finalText;

        row.isModify = true;
        row.modifiedColumn = colKey;
        this.trackingData = [...this.trackingData];
      }

      const flowRowIndex =
        this.pendingStatusRowIndex >= 0 ? this.pendingStatusRowIndex : rowIndex;
      const flowColKey = this.pendingStatusColKey;
      const shouldPromptSave = this.shouldPromptSaveAfterRejection;
      this.shouldPromptSaveAfterRejection = false;

      this.closeRejectionModal(false);

      const flowNorm = this.normalizeHeaderKey(flowColKey);
      if (
        flowNorm === '2ndreviewerstatus' &&
        this.statusFlowQueue.includes('tat') &&
        flowRowIndex >= 0
      ) {
        this.statusFlowQueue = this.statusFlowQueue.filter(step => step !== 'tat');
        this.openSystemTimePopup(flowRowIndex, flowColKey);
      } else if (
        flowNorm === 'auditorstatus' &&
        this.statusFlowQueue.includes('feedback') &&
        flowRowIndex >= 0
      ) {
        this.openAuditorFeedbackDirect(flowRowIndex, flowColKey);
      } else if (shouldPromptSave && flowRowIndex >= 0) {
        this.pendingStatusRowIndex = -1;
        this.pendingStatusColKey = '';
        this.promptAndSaveAfterStatusChange(flowRowIndex);
      }

      this.cdr.detectChanges();
    });
  }

  private rejBackdropMouseDown = false;

  onRejBackdropMouseDown(event: MouseEvent): void {
    this.rejBackdropMouseDown = event.target === event.currentTarget;
  }


  onRejBackdropClick(event: MouseEvent): void {
    const shouldClose =
      this.rejBackdropMouseDown && event.target === event.currentTarget;
    this.rejBackdropMouseDown = false;

    if (shouldClose) {
      this.closeRejectionModal(true);
    }
  }


  closeRejectionModal(rollback: boolean = false): void {
    const rowIndex = this.pendingStatusRowIndex >= 0
      ? this.pendingStatusRowIndex
      : this.rejectionTargetRowIndex;
    const statusColKey = this.pendingStatusColKey;

    this.isRejectionModalOpen = false;
    this.selectedRejectionMaster = null;
    this.newRejectionText = '';
    this.rejectionTargetRowIndex = -1;
    this.rejectionTargetColKey = '';

    if (rollback) {
      this.shouldPromptSaveAfterRejection = false;
      this.statusFlowQueue = [];
      this.openFeedbackAfterRejection = false;
      this.pendingRejectionReason = '';
      this.rejectionFlowMode = 'rejection-only';

      const row = this.trackingData?.[rowIndex];
      if (row && statusColKey) {
        const backupKey = `${rowIndex}_${statusColKey}`;
        const restoredValue = this.statusBackupMap.has(backupKey)
          ? this.statusBackupMap.get(backupKey)
          : '';
        row[statusColKey] = restoredValue ?? '';
        this.statusBackupMap.delete(backupKey);

        const stagePrefix = statusColKey.replace(/status$/i, '').trim();
        const stage = this.resolveStageKeys(stagePrefix);
        if (!restoredValue) {
          if (stage.endDateKey) row[stage.endDateKey] = '';
          if (stage.tatKey) row[stage.tatKey] = '';
          this.calculateFinalTAT(rowIndex);
        }

        this.trackingData = [...this.trackingData];
      }

      this.pendingStatusRowIndex = -1;
      this.pendingStatusColKey = '';
    }

    this.cdr.detectChanges();
  }


  openProcessTypePopup(rowIndex: number, colKey: string): void {
    if (this.isLoadingProcessTypes) return;

    this.isLoadingProcessTypes = true;
    this.pendingSecondReviewerRowIndex = rowIndex;
    this.pendingSecondReviewerColKey = colKey;
    this.selectedProcessTypeId = '';

    const effectiveProjectId =
      this.projectId && Number(this.projectId) !== 213 ? this.projectId : 18;

    const url = `${this.authService.baseUrl}/TrackingsheetMaster/GetProcessTypesByProjectId?projectId=${effectiveProjectId}`;

    this.http
      .get<any[]>(url)
      .pipe(finalize(() => {
        this.isLoadingProcessTypes = false;
        this.cdr.detectChanges();
      }))
      .subscribe({
        next: (res) => {
          console.log('[DBG] processTypes res:', res);
          this.processTypeList = Array.isArray(res) ? res : [];
          this.isProcessTypePopupOpen = true;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Error loading process types:', err);
          Swal.fire({
            icon: 'error',
            title: `Error (${err?.status || 'API'})`,
            text: err?.error?.message || err?.message || 'Failed to load process types.'
          });
        }
      });
  }

  confirmProcessTypePopup(): void {
    if (!this.selectedProcessTypeId) {
      Swal.fire({
        icon: 'warning',
        title: 'Required',
        text: 'Please select a Process Type.'
      });
      return;
    }

    const selectedProcess = this.processTypeList.find(
      p => String(p.processId ?? p.ProcessId) === String(this.selectedProcessTypeId)
    );

    const rowIndex = this.pendingSecondReviewerRowIndex;
    const row = this.trackingData?.[rowIndex];

    if (row && selectedProcess) {
      const resolvedId = Number(selectedProcess.processId ?? selectedProcess.ProcessId) || 0;
      const resolvedName = (
        selectedProcess.processAlias ??
        selectedProcess.ProcessAlias ??
        selectedProcess.processName ??
        selectedProcess.ProcessName ??
        ''
      ).toString().trim();

      row.processId = resolvedId;
      row.processName = resolvedName;
      row.selectedProcessTypeId = this.selectedProcessTypeId;
      row.isModify = true;
      if (this.pendingSecondReviewerColKey) {
        row.modifiedColumn = this.pendingSecondReviewerColKey;
      }

      this.processId = resolvedId;
      this.currentPreviousProcessName = resolvedName;
      this.currentFeedbackProcessName = resolvedName;
      this.saveProcessToCache(row, resolvedId, resolvedName);
      this.currentFeedbackPqa = this.getFirstReviewerValue(row);
      this.selectedRowData = row;
      this.feedbackTargetRowIndex = rowIndex;

      console.log('1) PROCESS POPUP OK:', {
        selectedProcessTypeId: this.selectedProcessTypeId,
        resolvedId,
        resolvedName,
        firstReviewer: this.currentFeedbackPqa
      });

      this.trackingData = [...this.trackingData];
      this.cdr.detectChanges();
    }

    this.closeProcessTypePopup(false);
  }

  closeProcessTypePopup(rollback: boolean = true): void {
    if (rollback && this.pendingSecondReviewerRowIndex >= 0 && this.pendingSecondReviewerColKey) {
      const row = this.trackingData?.[this.pendingSecondReviewerRowIndex];
      if (row) {
        row[this.pendingSecondReviewerColKey] = '';
        this.trackingData = [...this.trackingData];
      }
    }
    this.isProcessTypePopupOpen = false;
    this.selectedProcessTypeId = '';
    this.pendingSecondReviewerRowIndex = -1;
    this.pendingSecondReviewerColKey = '';
    this.cdr.detectChanges();
  }
  searchRejections(): void {
    this.isLoadingRejections = true;
    const q = encodeURIComponent((this.rejectionSearchText || '').trim());
    const url = `${this.authService.baseUrl}/TrackingsheetMasterRejection/GetRejectionMaster?search=${q}`;

    this.http
      .get<any[]>(url)
      .pipe(
        finalize(() => {
          this.isLoadingRejections = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res) => {
          this.rejectionList = Array.isArray(res) ? res : [];
        },
        error: (err) => {
          console.error('Failed to load rejections:', err);
          this.rejectionList = [];
        }
      });
  }

  selectRejectionMaster(item: { rejectionId: number; rejection: string }): void {
    this.selectedRejectionMaster = item;

    const selectedText = (item?.rejection ?? '').trim();
    if (!selectedText) return;

    const currentPrev = (this.previousRejectionText ?? '').trim();
    const existingLines = currentPrev
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean);

    const alreadyPresent = existingLines.some(
      line => line.toLowerCase() === selectedText.toLowerCase()
    );

    if (!alreadyPresent) {
      this.previousRejectionText = currentPrev
        ? `${currentPrev}\n${selectedText}`
        : selectedText;
    }

    this.cdr.detectChanges();
  }


  copyRejectionToNew(item: { rejectionId: number; rejection: string }): void {
    this.selectedRejectionMaster = item;
    this.newRejectionText = item.rejection;
  }


  addNewRejection(): void {
    const text = (this.newRejectionText || '').trim();
    if (!text) {
      Swal.fire({
        icon: 'warning',
        title: 'Required',
        text: 'Please enter a rejection before clicking Add.',
        confirmButtonColor: '#1d4ed8'
      });
      return;
    }

    this.isSavingRejection = true;
    const payload = {
      rejection: text,
      addedBy: this.loggedInUserCode || localStorage.getItem('Code') || this.loggedInEmpId || 'System'
    };

    this.http
      .post<any>(`${this.authService.baseUrl}/TrackingsheetMasterRejection/AddRejectionMaster`, payload)
      .pipe(
        finalize(() => {
          this.isSavingRejection = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res) => {
          const saved = res?.data;
          if (saved?.rejectionId) {
            this.rejectionList = [
              saved,
              ...this.rejectionList.filter((x) => x.rejectionId !== saved.rejectionId)
            ];
            this.selectedRejectionMaster = saved;
          }

          const currentPrev = (this.previousRejectionText ?? '').trim();
          const existingLines = currentPrev
            .split(/\r?\n/)
            .map(line => line.trim().toLowerCase())
            .filter(Boolean);

          if (!existingLines.includes(text.toLowerCase())) {
            this.previousRejectionText = currentPrev
              ? `${currentPrev}\n${text}`
              : text;
          }

          this.newRejectionText = '';
          this.cdr.detectChanges();

          Swal.fire({
            icon: res?.duplicate ? 'info' : 'success',
            title: res?.duplicate ? 'Already in Master' : 'Added',
            text: res?.duplicate
              ? 'Matching rejection already exists in master; added to Previous Rejection.'
              : 'Rejection added to master.',
            confirmButtonColor: '#1d4ed8',
            timer: 1600,
            showConfirmButton: false
          });
        },
        error: (err) => {
          console.error('Failed to add rejection:', err);
          Swal.fire('Error', err?.error?.message || 'Could not save rejection.', 'error');
        }
      });
  }


  // 

  confirmRejectionModal(): void {
    const finalText = (this.previousRejectionText ?? '').trim();

    if (!finalText) {
      this.showSwalAboveRejectionModal({
        icon: 'info',
        title: 'Info',
        text: 'Please select or enter a rejection before clicking OK.'
      });
      return;
    }

    this.showSwalAboveRejectionModal({
      title: 'Confirm Rejection',
      text: 'Do you want to add these rejections?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'OK',
      cancelButtonText: 'Cancel'
    }).then((result: any) => {
      if (!result.isConfirmed) {
        return;
      }

      const row = this.trackingData?.[this.rejectionTargetRowIndex];
      if (row && this.rejectionTargetColKey) {
        const hasReasonStep =
          this.rejectionFlowMode === 'reason-then-rejection' &&
          Boolean((this.pendingRejectionReason ?? '').trim());

        const normalizedReason = (this.pendingRejectionReason ?? '').trim();
        const formattedReason = normalizedReason.toLowerCase().startsWith('reason :')
          ? normalizedReason
          : `Reason :${normalizedReason}`;

        row[this.rejectionTargetColKey] = hasReasonStep
          ? `${formattedReason}\nRejection :${finalText}`
          : finalText;

        row.isModify = true;
        row.modifiedColumn = this.rejectionTargetColKey;
        this.trackingData = [...this.trackingData];
      }

      const flowRowIndex =
        this.pendingStatusRowIndex >= 0 ? this.pendingStatusRowIndex : this.rejectionTargetRowIndex;
      const flowColKey = this.pendingStatusColKey;

      this.closeRejectionModal();


      const shouldPromptSave = this.shouldPromptSaveAfterRejection;
      this.shouldPromptSaveAfterRejection = false;

      const flowNorm: string = this.normalizeHeaderKey(flowColKey);
      if (
        flowNorm === '2ndreviewerstatus' &&
        this.statusFlowQueue.includes('tat') &&
        flowRowIndex >= 0
      ) {
        this.statusFlowQueue = this.statusFlowQueue.filter(step => step !== 'tat');
        this.openSystemTimePopup(flowRowIndex, flowColKey);
      } else if (
        flowNorm === 'auditorstatus' &&
        this.statusFlowQueue.includes('feedback') &&
        flowRowIndex >= 0
      ) {
        this.openAuditorFeedbackDirect(flowRowIndex, flowColKey);
      } else if (shouldPromptSave && flowRowIndex >= 0) {
        this.pendingStatusRowIndex = -1;

        this.pendingStatusColKey = '';
        this.promptAndSaveAfterStatusChange(flowRowIndex);
      }
      this.cdr?.detectChanges();
    });
  }


  private showSwalAboveRejectionModal(options: any) {
    const modalBackdrop = document.querySelector('.rej-modal-backdrop') as HTMLElement | null;

    return Swal.fire({
      ...options,
      target: modalBackdrop || document.body,
      heightAuto: false,
      didOpen: (popup: HTMLElement) => {
        const container = popup.closest('.swal2-container') as HTMLElement | null;
        if (container) {
          container.style.position = 'fixed';
          container.style.inset = '0';
          container.style.zIndex = '200000';
        }
        if (typeof options.didOpen === 'function') {
          options.didOpen(popup);
        }
      }
    });
  }

  applySystemTimesAndTat(): void {
    const rowIndex = this.systemTimeRowIndex;
    const statusColKey = this.systemTimeStatusColKey;
    const row = this.trackingData[rowIndex];
    if (!row) return;

    const receivedStr = (this.popupSystemReceivedTime ?? '').toString().trim();
    const deliveredStr = (this.popupSystemDeliveredTime ?? '').toString().trim();

    if (!receivedStr || !deliveredStr) {
      Swal.fire({
        icon: 'warning',
        title: 'Required Fields Missing',
        text: 'Please select both System Received Time and System Delivered Time before clicking Set!',
        confirmButtonColor: '#3085d6'
      });
      return;
    }

    const receivedDate = this.parseFlexibleDateTime(receivedStr) ?? new Date(receivedStr);
    const deliveredDate = this.parseFlexibleDateTime(deliveredStr) ?? new Date(deliveredStr);
    if (isNaN(receivedDate.getTime()) || isNaN(deliveredDate.getTime())) {
      Swal.fire({
        icon: 'warning',
        title: 'Invalid Date/Time',
        text: 'Please enter valid System Received Time and System Delivered Time!',
        confirmButtonColor: '#3085d6'
      });
      return;
    }

    if (receivedDate.getTime() >= deliveredDate.getTime()) {
      Swal.fire({
        icon: 'warning',
        title: 'Invalid Date Range',
        text: 'System Delivered Time must be greater than System Received Time!',
        confirmButtonColor: '#075dad'
      });
      return;
    }

    const { receivedKey, deliveredKey, businessTatKey } = this.resolveSystemTimeKeys();

    const receivedFormatted = this.formatDateTimeForSheet(receivedStr);
    const deliveredFormatted = this.formatDateTimeForSheet(deliveredStr);
    const businessTat = this.calculateBusinessTatDaysHoursMinutes(receivedStr, deliveredStr);

    row[receivedKey] = receivedFormatted;
    row[deliveredKey] = deliveredFormatted;
    if (businessTatKey) {
      row[businessTatKey] = businessTat;
    }

    row.isModify = true;
    row.modifiedColumn = businessTatKey || deliveredKey;
    const shouldPromptSave = this.isFirstOrSecondReviewerStatusKey(statusColKey);
    const statusNormKey: string = this.normalizeHeaderKey(statusColKey);
    const isSecondReviewerFlow = statusNormKey === '2ndreviewerstatus';
    const isAuditorFlow = statusNormKey === 'auditorstatus';

    this.isSystemTimePopupOpen = false;
    this.systemTimeRowIndex = -1;
    this.systemTimeStatusColKey = '';
    this.systemTimeStatusSelectEl = null;
    this.cdr.detectChanges();

    if ((isSecondReviewerFlow || isAuditorFlow) && this.statusFlowQueue.includes('feedback') && row) {
      this.statusFlowQueue = this.statusFlowQueue.filter(step => step !== 'feedback');

      // 1st Reviewer completed asel tarach Feedback popup open kara; nasel tar direct save prompt
      if (isSecondReviewerFlow && !this.hasCompletedFirstReviewer(row)) {
        if (shouldPromptSave && rowIndex >= 0) {
          this.promptAndSaveAfterStatusChange(rowIndex);
        }
        return;
      }

      this.selectedRowData = row;
      this.feedbackTargetRowIndex = rowIndex;
      this.currentFeedbackPqa = isAuditorFlow
        ? this.getSecondReviewerValue(row)
        : this.getFirstReviewerValue(row);

      if (isAuditorFlow) {
        this.feedbackTargetColKey = this.resolveSecondReviewerFeedbackKey(row);
      }

      const processLookupId = row.selectedProcessTypeId ?? this.selectedProcessTypeId;
      const selectedProcess = this.processTypeList?.find(
        p => String(p.processId ?? p.ProcessId) === String(processLookupId)
      );
      const dropdownProcessName = (
        selectedProcess?.processAlias ??
        selectedProcess?.ProcessAlias ??
        selectedProcess?.processName ??
        selectedProcess?.ProcessName ??
        ''
      ).toString().trim();

      const resolvedProcessName = (
        dropdownProcessName ||
        row.processName ||
        this.currentPreviousProcessName ||
        this.currentFeedbackProcessName ||
        ''
      ).toString().trim();

      this.currentPreviousProcessName = resolvedProcessName;
      this.currentFeedbackProcessName = resolvedProcessName;
      row.processName = resolvedProcessName;

      const resolvedProcessId =
        Number(selectedProcess?.processId ?? selectedProcess?.ProcessId ?? row.processId ?? this.processId) || 0;
      if (resolvedProcessId > 0) {
        this.processId = resolvedProcessId;
        row.processId = resolvedProcessId;
      }

      console.log('2) BEFORE FEEDBACK OPEN:', {
        currentPreviousProcessName: this.currentPreviousProcessName,
        currentFeedbackProcessName: this.currentFeedbackProcessName,
        currentFeedbackPqa: this.currentFeedbackPqa,
        processId: this.processId,
        rowKeys: Object.keys(row || {})
      });

      this.isFeedbackPopupOpen = true;
      this.cdr.detectChanges();
      return;
    }

    if (shouldPromptSave && rowIndex >= 0) {
      this.promptAndSaveAfterStatusChange(rowIndex);
    }
  }


  private openAuditorFeedbackDirect(rowIndex: number, statusColKey: string): void {
    const row = this.trackingData[rowIndex];
    if (!row) return;

    this.statusFlowQueue = this.statusFlowQueue.filter(step => step !== 'feedback');
    this.selectedRowData = row;
    this.feedbackTargetRowIndex = rowIndex;
    this.pendingStatusRowIndex = rowIndex;
    this.pendingStatusColKey = statusColKey;
    this.currentFeedbackPqa = this.getSecondReviewerValue(row);
    this.feedbackTargetColKey = this.resolveSecondReviewerFeedbackKey(row);

    const processLookupId = row.selectedProcessTypeId ?? this.selectedProcessTypeId;
    const selectedProcess = this.processTypeList?.find(
      p => String(p.processId ?? p.ProcessId) === String(processLookupId)
    );
    const dropdownProcessName = (
      selectedProcess?.processAlias ??
      selectedProcess?.ProcessAlias ??
      selectedProcess?.processName ??
      selectedProcess?.ProcessName ??
      ''
    ).toString().trim();

    const resolvedProcessName = (
      dropdownProcessName ||
      row.processName ||
      this.currentPreviousProcessName ||
      this.currentFeedbackProcessName ||
      ''
    ).toString().trim();

    this.currentPreviousProcessName = resolvedProcessName;
    this.currentFeedbackProcessName = resolvedProcessName;
    row.processName = resolvedProcessName;

    const resolvedProcessId =
      Number(selectedProcess?.processId ?? selectedProcess?.ProcessId ?? row.processId ?? this.processId) || 0;
    if (resolvedProcessId > 0) {
      this.processId = resolvedProcessId;
      row.processId = resolvedProcessId;
    }

    this.isFeedbackPopupOpen = true;
    this.cdr.detectChanges();
  }


  private calculateBusinessTatDaysHoursMinutes(receivedVal: any, deliveredVal: any): string {
    const start = this.parseFlexibleDateTime(receivedVal);
    const end = this.parseFlexibleDateTime(deliveredVal);
    if (!start || !end) return '';

    const diffMs = end.getTime() - start.getTime();
    if (diffMs <= 0) return '0:00:00';

    const totalMinutes = Math.floor(diffMs / (1000 * 60));
    const days = Math.floor(totalMinutes / (60 * 24));
    const remMinutes = totalMinutes % (60 * 24);
    const hours = Math.floor(remMinutes / 60);
    const minutes = remMinutes % 60;

    return `${days}:${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }


  private formatDateTimeForSheet(val: string): string {
    const d = this.parseFlexibleDateTime(val);
    if (!d) return (val ?? '').toString().trim();

    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${mm}/${dd}/${yyyy} ${hh}:${min}`;
  }

  private toDatetimeLocalInput(val: any): string {
    const d = this.parseFlexibleDateTime(val);
    if (!d) return '';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
  }

  private parseFlexibleDateTime(val: any): Date | null {
    if (!val) return null;
    if (val instanceof Date && !isNaN(val.getTime())) return val;
    const str = val.toString().trim();
    if (!str) return null;

    const mmddMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
    if (mmddMatch) {
      const mm = parseInt(mmddMatch[1], 10) - 1;
      const dd = parseInt(mmddMatch[2], 10);
      const yyyy = parseInt(mmddMatch[3], 10);
      const hh = parseInt(mmddMatch[4] || '0', 10);
      const min = parseInt(mmddMatch[5] || '0', 10);
      return new Date(yyyy, mm, dd, hh, min, 0);
    }
    const parsed = new Date(str);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  private validateReviewerMandatoryFields(row: any): string[] {
    const mandatoryCandidates = [
      { label: 'Review Type', keys: ['Review Type', 'ReviewType'] },
      { label: 'AMP USER', keys: ['AMP USER', 'AMPUser', 'AMP User'] },
      { label: 'Client Name', keys: ['Client Name', 'ClientName'] },
      { label: 'Client Code', keys: ['Client Code', 'ClientCode'] },
      { label: 'Order to review', keys: ['Order to review', 'OrderToReview', 'Order To Review'] },
      { label: 'Product Type', keys: ['Product Type', 'ProductType'] }
    ];
    const missingLabels: string[] = [];
    for (const item of mandatoryCandidates) {
      const colKey = this.findDynamicKey(item.keys);
      if (!colKey) continue;
      const val = row[colKey];
      if (!this.hasMeaningfulValue(val)) {
        missingLabels.push(`"${item.label}"`);
      }
    }
    return missingLabels;
  }

  private isCompletionStatus(rawStatus: any): boolean {
    return this.hasMeaningfulValue(rawStatus);
  }

  private validateConfigRequiredFields(row: any, excludeColKey?: string
  ): { labels: string[]; keys: string[] } {
    const labels: string[] = [];
    const keys: string[] = [];
    const excludeNorm = this.normalizeHeaderKey(excludeColKey ?? '');

    this.dynamicColumns.forEach(col => {
      if (!col.isRequired) return;

      const norm = this.normalizeHeaderKey(col.key);
      if (
        norm === excludeNorm ||
        norm === 'finaltat' ||
        norm === 'finalstatus' ||
        norm === 'businesstat' ||
        norm === 'systemreceivedtime' ||
        norm === 'systemrecievedtime' ||
        norm === 'systemdeliveredtime'
      ) {
        return;
      }

      if (!this.hasMeaningfulValue(row[col.key])) {
        labels.push(`"${col.label}"`);
        keys.push(col.key);
      }
    });
    return { labels, keys };
  }

  private focusDynamicField(rowIndex: number, colKey: string): void {
    console.log('1) focusDynamicField called:', { rowIndex, colKey });
    requestAnimationFrame(() => {
      setTimeout(() => {
        const wrapper = this.gridWrapper?.nativeElement;
        console.log('2) wrapper found?', Boolean(wrapper));
        if (!wrapper) return;

        const targetNorm = this.normalizeHeaderKey(colKey);
        const headers = Array.from(wrapper.querySelectorAll('thead th')) as HTMLElement[];
        const headerIndex = headers.findIndex(th =>
          this.normalizeHeaderKey(th.textContent || '').includes(targetNorm)
        );
        console.log('3) headerIndex:', headerIndex, 'headers:', headers.map(h => h.textContent?.trim()));
        const rows = wrapper.querySelectorAll('tbody tr');
        const targetRow = rows[rowIndex] as HTMLElement | undefined;
        const targetCell = (headerIndex >= 0 ? targetRow?.children[headerIndex] : null) as HTMLElement | undefined;
        const targetEl = targetCell?.querySelector(
          'input:not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled])'
        ) as HTMLElement | null;

        console.log('4) targetCell / targetEl:', targetCell, targetEl);

        if (targetCell) {
          const stickyWidth = headers
            .filter(th => getComputedStyle(th).position === 'sticky')
            .reduce((sum, th) => sum + th.offsetWidth, 0);
          wrapper.scrollLeft = Math.max(0, targetCell.offsetLeft - stickyWidth - 8);
        }

        if (targetEl) {
          targetEl.focus({ preventScroll: true });
        }
      }, 150);
    });
  }

  // scrolling step validation..

  private scrollToFirstReviewer(): void {
    if (!this.isComponentReady) return;

    let attempts = 0;
    const tryScroll = () => {
      attempts++;
      const wrapper = this.gridWrapper?.nativeElement;
      if (!wrapper) {
        if (attempts < 10) setTimeout(tryScroll, 150);
        return;
      }

      // Skip if grid has no horizontal overflow yet
      if (wrapper.scrollWidth <= wrapper.clientWidth) {
        if (attempts < 10) setTimeout(tryScroll, 150);
        return;
      }

      const headerCells = Array.from(wrapper.querySelectorAll('thead th')) as HTMLElement[];
      const firstReviewerHeader = headerCells.find((th) =>
        (th.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase().includes('1st reviewer')
      );

      if (!firstReviewerHeader) {
        if (attempts < 10) setTimeout(tryScroll, 150);
        return;
      }


      // Scroll so 1st Reviewer aligns cleanly past the sticky Actions column (150px)
      const stickyOffset = 600;
      const targetLeft = Math.max(0, firstReviewerHeader.offsetLeft - stickyOffset);

      this.isRestoringScroll = true;
      wrapper.scrollLeft = targetLeft;
      wrapper.scrollTop = 0;

      setTimeout(() => {
        this.isRestoringScroll = false;
      }, 100);

      if (Math.abs(wrapper.scrollLeft - targetLeft) > 4 && attempts < 10) {
        setTimeout(tryScroll, 150);
      }
    };
    requestAnimationFrame(() => setTimeout(tryScroll, 100));
  }


  //Region: Proceess Type Storage

  private readonly processCacheKey = 'cached_row_process_types';

  private getProcessCacheKey(row: any): string {
    const rowId = Number(row?.RowId || 0);
    if (rowId > 0) return `row_${rowId}`;
    const orderNo = String(this.getOrderNumber(row) || '').trim().toLowerCase();
    return orderNo ? `order_${orderNo}` : '';
  }

  private saveProcessToCache(row: any, processId: number, processName: string): void {
    const key = this.getProcessCacheKey(row);
    if (!key) return;
    try {
      const map = JSON.parse(localStorage.getItem(this.processCacheKey) || '{}');
      map[key] = { processId, processName, savedAt: Date.now() };
      localStorage.setItem(this.processCacheKey, JSON.stringify(map));
    } catch { }
  }

  private getProcessFromCache(row: any): { processId: number; processName: string } | null {
    const key = this.getProcessCacheKey(row);
    if (!key) return null;
    try {
      const map = JSON.parse(localStorage.getItem(this.processCacheKey) || '{}');
      const entry = map[key];
      if (!entry) return null;

      // 24 hours nantar automatic expire
      if (Date.now() - (entry.savedAt || 0) > 24 * 60 * 60 * 1000) {
        delete map[key];
        localStorage.setItem(this.processCacheKey, JSON.stringify(map));
        return null;
      }
      return { processId: entry.processId, processName: entry.processName };
    } catch {
      return null;
    }
  }

  private removeProcessFromCache(row: any): void {
    const key = this.getProcessCacheKey(row);
    if (!key) return;
    try {
      const map = JSON.parse(localStorage.getItem(this.processCacheKey) || '{}');
      if (map[key]) {
        delete map[key];
        localStorage.setItem(this.processCacheKey, JSON.stringify(map));
      }
    } catch { }
  }


}
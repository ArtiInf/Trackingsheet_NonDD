import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../services/login.service';

@Component({
  selector: 'app-feedback-process',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './FeedbackProcess.component.html',
  styleUrls: ['./FeedbackProcess.component.css']
})
export class FeedbackProcess {
  @Input() projectId: any;
  @Input() orderNumber: any;
  @Input() processName: any;          
  @Input() previousProcessName: any;
  @Input() currentRowIndex: number = 0;
  @Input() empId: any; 
  @Input() projectName: any;
  @Input() orderDate: any;
  @Input() pqa: any;
  @Input() empcode: any; 
  private _processId: number = 0;
  @Input() 
  get processId(): number {
    return this._processId;
  }
  set processId(value: number) {
    this._processId = value;
  //  console.log('Received updated processId in child:', value);
  }  
  
  
  errorType: string = '';
  criticality: string = '';
  feedbackType: string = '';
  errorField: string = '';
  feedbackReceivedDate: string = '';
  errorDescription: string = '';  
  shouldBe: string = '';          
  remark: string = '';            
  maxDate: string = new Date().toISOString().split('T')[0]; 
  @Output() feedbackSubmitted = new EventEmitter<any>();
  @Output() closePopupEvent = new EventEmitter<any>(); 

  

constructor(private http: HttpClient,private authService: AuthService) {}

  ngOnInit(): void {
    if (!this.feedbackReceivedDate) {
      this.feedbackReceivedDate = this.maxDate;
    }
    this.fetchProjectProcessId();
  }


  onErrorTypeChange(): void {
    if (this.errorType === 'No Feedback') {
      this.criticality = '';
      this.feedbackType = '';
      this.errorField = '';
      this.feedbackReceivedDate = this.maxDate;
      this.errorDescription = '';
      this.shouldBe = '';
    }
  }

private showFeedbackAlert(title: string, text: string): void {
    Swal.fire({
      icon: 'warning',
      title,
      text,
      confirmButtonText: 'OK',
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

fetchProjectProcessId(): void {
    if (this.projectId && this.previousProcessName) {

      const url = `${this.authService.baseUrl}/TrackingSheet/getProjectProcessId?projectId=${this.projectId}&processName=${this.previousProcessName}`;
      this.http.get<any>(url).subscribe({
        next: (response) => {
         this._processId = response.processId; 
          //console.log('Fetched processId inside child:', this._processId);
        },
        error: (error) => {
          console.error('Error fetching process ID:', error);
        }
      });
    }
  }

  // submitFeedback(): void {
  //   // const isNoFeedback = this.errorType === 'No Feedback';
  //   // if (!isNoFeedback &&(!this.errorDescription || this.errorDescription.trim() === '')) {
  //   //   Swal.fire({
  //   //     icon: 'warning',
  //   //     title: 'Feedback Mandatory',
  //   //     text: 'Please enter the Error/Feedback description. It is mandatory!',
  //   //     confirmButtonText: 'OK',
  //   //     target: document.querySelector('.custom-modal-content') as HTMLElement
  //   //   });
  //   //   return;
  //   // }

  //   const isNoFeedback = this.errorType === 'No Feedback';
  //   if (!isNoFeedback && (!this.errorDescription || this.errorDescription.trim() === '')) {
  //     Swal.fire({
  //       icon: 'warning',
  //       title: 'Feedback Mandatory',
  //       text: 'Please enter the Error/Feedback description. It is mandatory!',
  //       confirmButtonText: 'OK',
  //       heightAuto: false,
  //       didOpen: (popup: HTMLElement) => {
  //         const container = popup.closest('.swal2-container') as HTMLElement | null;
  //         if (container) {
  //           container.style.position = 'fixed';
  //           container.style.inset = '0';
  //           container.style.zIndex = '200000';
  //         }
  //       }
  //     });
  //     return;
  //   }

  //   const feedbackData = {
  //     projectId: this.projectId,
  //     empId: this.empId,
  //     projectName: this.projectName,
  //     orderDate: this.orderDate,
  //     orderNumber: this.orderNumber,
  //     processId: this._processId,
  //     processName: this.processName, 
  //     previousProcessName: this.previousProcessName,
  //     pqa: this.pqa,          
  //     empcode: this.empcode,
  //     rowIndex: this.currentRowIndex,
  //     errorType: this.errorType,
  //     criticality: this.criticality,
  //     feedbackType: this.feedbackType,
  //     errorField: this.errorField,
  //     feedbackReceivedDate: this.feedbackReceivedDate,
  //     feedback: this.errorDescription, 
  //     shouldBe: this.shouldBe,
  //     remark: this.remark
  //   };

  //   this.feedbackSubmitted.emit(feedbackData);
  // }


  submitFeedback(): void {
    const selectedErrorType = (this.errorType || '').trim();
    const isNoFeedback = selectedErrorType === 'No Feedback';

    if (!selectedErrorType) {
      this.showFeedbackAlert('Error Type Mandatory', 'Please select Error Type.');
      return;
    }

    if (!isNoFeedback) {
      if (!(this.criticality || '').trim()) {
        this.showFeedbackAlert('Criticality Mandatory', 'Please select Critical/Non-Critical.');
        return;
      }

      if (!(this.feedbackType || '').trim()) {
        this.showFeedbackAlert('Feedback Type Mandatory', 'Please select FeedBack Type.');
        return;
      }

      if (!(this.errorField || '').trim()) {
        this.showFeedbackAlert('Error Field Mandatory', 'Please enter Error Field.');
        return;
      }

      if (!(this.feedbackReceivedDate || '').trim()) {
        this.showFeedbackAlert('Date Mandatory', 'Please select Feedback Received Date.');
        return;
      }

      if (!(this.errorDescription || '').trim()) {
        this.showFeedbackAlert(
          'Feedback Mandatory',
          'Please enter the Error/Feedback description. It is mandatory!'
        );
        return;
      }
    }

    const feedbackData = {
      projectId: this.projectId,
      empId: this.empId,
      projectName: this.projectName,
      orderDate: this.orderDate,
      orderNumber: this.orderNumber,
      processId: this._processId,
      processName: this.processName,
      previousProcessName: this.previousProcessName,
      pqa: this.pqa,
      empcode: this.empcode,
      rowIndex: this.currentRowIndex,
      errorType: this.errorType,
      criticality: isNoFeedback ? '' : this.criticality,
      feedbackType: isNoFeedback ? '' : this.feedbackType,
      errorField: isNoFeedback ? '' : this.errorField,
      feedbackReceivedDate: this.feedbackReceivedDate || this.maxDate,
      feedback: isNoFeedback ? 'No Feedback' : this.errorDescription,
      shouldBe: isNoFeedback ? '' : this.shouldBe,
      remark: this.remark
    };

    this.feedbackSubmitted.emit(feedbackData);
  }

}



import { Component, OnInit ,ChangeDetectorRef} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, Router, RouterLink, RouterLinkActive, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { Subscription } from 'rxjs';
import { AuthService } from '../services/login.service';
import { ProjectDetails } from '../ProjectDetails/ProjectDetails.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, ProjectDetails],
  templateUrl: './main-layout.component.html',
  styleUrls: ['./main-layout.component.css']
})
export class MainLayoutComponent implements OnInit {
  userName: string | null = null;
  isAssignProjectOpen: boolean = false;
showMasterButton: boolean = false;

  isValuationSheetRoute: boolean = false;
  hideCreateOrderButton: boolean = false;
  private routerSubscription?: Subscription;
private codeSubscription?: Subscription;
  constructor(private authService: AuthService, private router: Router,private cdr: ChangeDetectorRef) {
    this.updateValuationSheetRouteState(this.router.url);

    this.routerSubscription = this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd)
    ).subscribe((event) => {
      this.closeAssignProjectPopup();
      this.updateValuationSheetRouteState(event.urlAfterRedirects || event.url);
    });
  }

  private updateValuationSheetRouteState(url: string): void {
    const currentUrl = (url || '').toLowerCase();
    this.isValuationSheetRoute = currentUrl.includes('/dashboard/valuation-sheet');
    this.hideCreateOrderButton =
      this.isValuationSheetRoute || currentUrl.includes('/dashboard/master');
  }

  
  ngOnInit(): void {
    this.authService.userName$.subscribe(name => {
      this.userName = name;
    });
   this.codeSubscription = this.authService.Code$.subscribe(code => {
      if (code && code !== 'N/A') {
        this.loadDomainByUserCode(code);
      } else {
        this.showMasterButton = false;
        this.cdr.detectChanges();
      }
    });
  }
  

private loadDomainByUserCode(userCode: string): void {
    this.authService.getUserByCode(userCode).subscribe({
      next: (rows) => {
        const domainVal = rows?.[0]?.Domain ?? rows?.[0]?.domain ?? rows?.[0]?.DomainId;
        this.showMasterButton = Number(domainVal) === 4;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error calling GetUserByCode:', err);
        this.showMasterButton = false;
        this.cdr.detectChanges();
      }
    });
  }

  openAssignProjectPopup() {
    this.isAssignProjectOpen = true;
  }

  closeAssignProjectPopup() {
    this.isAssignProjectOpen = false;
  }



  openNotifications() {
    console.log('Notification bell clicked');
  }

  logout() {
    this.showMasterButton = false;
    this.authService.logout();
    this.router.navigate(['/login']);
  }
  refreshPage() {
  window.location.reload();
}
}
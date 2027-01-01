import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { ActivatedRoute ,Router } from '@angular/router';
import { AuthService } from '../services/login.service';
import { LoginRequest, LoginResponse } from '../models/user.model';
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent implements OnInit {
  loginForm!: FormGroup;
  errorMessage: string = '';
isLoading: boolean = false;
  constructor(private authService: AuthService,
     private router: Router,
     private route: ActivatedRoute) { }

  ngOnInit(): void {
    this.loginForm = new FormGroup({
      email: new FormControl('', [Validators.required]),
      password: new FormControl('', [Validators.required])
    });
  }

  // onSubmit() {
  //   if (this.loginForm.valid) {
  //     this.isLoading = true; 
  //     this.errorMessage = ''; 
  //     this.authService.login(this.loginForm.value).subscribe({
  //       next: (response: LoginResponse) => {
  //         this.isLoading = false;
  //         this.router.navigate(['/dashboard']);
  //       },
  //       error: (err: any) => {
  //         this.isLoading = false;
  //         this.errorMessage = 'Incorrect Password';
  //       }
  //     });
  //   } else {
  //     this.isLoading = false;
  //     this.errorMessage = 'Fill Correct Information';
  //   }
  // }


  onSubmit() {
    if (this.loginForm.valid) {
      this.isLoading = true;
      this.errorMessage = '';
      this.authService.login(this.loginForm.value).subscribe({
        next: (response: LoginResponse) => {
          this.isLoading = false;

          // 👇 Replace this.router.navigate(['/dashboard']); with:
          const returnUrl = this.route.snapshot.queryParams['returnUrl'];
          const safeReturnUrl =
            returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('/login')
              ? returnUrl
              : '/dashboard';

          this.router.navigateByUrl(safeReturnUrl);
        },
        error: (err: any) => {
          this.isLoading = false;
          this.errorMessage = 'Incorrect Password';
        }
      });
    } else {
      this.isLoading = false;
      this.errorMessage = 'Fill Correct Information';
    }
  }
}
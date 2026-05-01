import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html'
})
export class LoginComponent {
  email    = '';
  password = '';
  error    = '';
  loading  = false;

  constructor(private auth: AuthService, private router: Router) {
    if (this.auth.isLoggedIn) this.auth.redirectByRole();
  }

  onSubmit() {
    if (!this.email || !this.password) { this.error = 'Please fill all fields'; return; }
    this.loading = true;
    this.error   = '';
    this.auth.login(this.email, this.password).subscribe({
      next: () => { this.loading = false; this.auth.redirectByRole(); },
      error: err => { this.loading = false; this.error = err.error?.error || 'Login failed'; }
    });
  }
}

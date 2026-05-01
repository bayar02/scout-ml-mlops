import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './users.component.html'
})
export class UsersComponent implements OnInit {
  users: any[]       = [];
  delegations: any[] = [];
  units: any[]       = [];
  loading            = true;
  showModal          = false;
  editMode           = false;
  saving             = false;
  error              = '';
  success            = '';

  form: any = {
    email: '', password: '', first_name: '', last_name: '',
    role: 'unit_leader', delegation_id: null, unit_id: null, is_active: true
  };

  roles = [
    { value: 'admin',       label: 'Administrator' },
    { value: 'chief',       label: 'Chief Scout Group Leader' },
    { value: 'treasurer',   label: 'Treasurer' },
    { value: 'unit_leader', label: 'Units Leader' }
  ];

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.load();
    this.api.getDelegations().subscribe(d => this.delegations = d);
    this.api.getUnits().subscribe(u => this.units = u);
  }

  load() {
    this.loading = true;
    this.api.getUsers().subscribe({
      next: u => { this.users = u; this.loading = false; },
      error: () => this.loading = false
    });
  }

  openCreate() {
    this.form = {
      email: '', password: '', first_name: '', last_name: '',
      role: 'unit_leader', delegation_id: null, unit_id: null, is_active: true
    };
    this.editMode = false; this.showModal = true; this.error = '';
  }

  openEdit(u: any) {
    this.form = { ...u, password: '' };
    this.editMode = true; this.showModal = true; this.error = '';
  }

  save() {
    this.saving = true; this.error = '';
    const obs = this.editMode
      ? this.api.updateUser(this.form.id, this.form)
      : this.api.createUser(this.form);
    obs.subscribe({
      next: () => {
        this.saving = false; this.showModal = false;
        this.success = this.editMode ? 'User updated!' : 'User created!';
        this.load();
        setTimeout(() => this.success = '', 3000);
      },
      error: err => { this.saving = false; this.error = err.error?.error || 'Error'; }
    });
  }

  deactivate(id: number) {
    if (!confirm('Deactivate this user?')) return;
    this.api.deleteUser(id).subscribe(() => this.load());
  }

  roleLabel(role: string): string {
    return this.roles.find(r => r.value === role)?.label ?? role;
  }

  roleBadge(role: string): string {
    return role === 'admin'       ? 'bg-red-100 text-red-700'
         : role === 'chief'       ? 'bg-blue-100 text-blue-700'
         : role === 'treasurer'   ? 'bg-yellow-100 text-yellow-700'
         :                          'bg-green-100 text-green-700';
  }
}

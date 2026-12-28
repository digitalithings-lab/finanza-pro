import { Routes } from '@angular/router';
import { LoginComponent } from './components/login/login.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { HomeComponent } from './components/home/home.component';
import { ClientsComponent } from './components/clients/clients.component';
import { ClientDetailComponent } from './components/client-detail/client-detail.component';
import { ReportsComponent } from './components/reports/reports.component';
import { PersonalcomponentComponent } from './components/personalcomponent/personalcomponent.component';
import { UsuariosComponent } from './components/usuarios/usuarios.component';
import { DocumentsInboxComponent } from './components/documents-inbox/documents-inbox.component';
import { PortfolioLedgerComponent } from './components/portfolio-ledger/portfolio-ledger.component';
import { AgendaFiscalComponent } from './components/agenda-fiscal/agenda-fiscal.component';
import { PeachtreeHubComponent } from './components/peachtree-hub/peachtree-hub.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: 'dashboard',
    component: DashboardComponent,
    children: [
      { path: '', component: HomeComponent },
      { path: 'clients', component: ClientsComponent },
      { path: 'clients/:id', component: ClientDetailComponent },
      { path: 'documents', component: DocumentsInboxComponent },
      { path: 'cartera', component: PortfolioLedgerComponent },
      { path: 'agenda', component: AgendaFiscalComponent },
      { path: 'reports', component: ReportsComponent },
      { path: 'peachtree', component: PeachtreeHubComponent },
      { path: 'personal', component: PersonalcomponentComponent },
      { path: 'usuarios', component: UsuariosComponent }
    ]
  },
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  { path: '**', redirectTo: '/login' }
];

import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./components/scanner/scanner.component').then((m) => m.ScannerComponent),
  },
  { path: '**', redirectTo: '' },
];

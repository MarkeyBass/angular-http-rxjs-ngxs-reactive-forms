import { Routes } from '@angular/router';
import { PostsPageComponent } from './features/posts/ui/posts-page.component';

export const routes: Routes = [
  { path: 'posts', component: PostsPageComponent },
  { path: '', redirectTo: 'posts', pathMatch: 'full' },
];

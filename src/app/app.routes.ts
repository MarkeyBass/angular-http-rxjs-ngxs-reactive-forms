import { Routes } from '@angular/router';
import { HomePageComponent } from './features/home/ui/home-page.component';
import { PostsPageComponent } from './features/posts/ui/posts-page.component';

export const routes: Routes = [
  { path: '', component: HomePageComponent },
  { path: 'posts', component: PostsPageComponent },
];
import { AsyncPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PostsApiService } from '../data-access/posts-api.service';
@Component({
  selector: 'app-posts-page',
  imports: [AsyncPipe],
  templateUrl: './posts-page.component.html',
  styleUrl: './posts-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostsPageComponent {
  private postsApi = inject(PostsApiService);
  posts$ = this.postsApi.getPosts();
}
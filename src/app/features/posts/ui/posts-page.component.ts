import { Component, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { PostsApiService } from '../data-access/posts-api.service';

@Component({
  selector: 'app-posts-page',
  imports: [AsyncPipe],
  templateUrl: './posts-page.component.html',
})
export class PostsPageComponent {
  private postsApi = inject(PostsApiService);

  posts$ = this.postsApi.getPosts();
}

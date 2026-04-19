import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { PostDto, PostListItem } from '../models/post.model';

@Injectable({ providedIn: 'root' })
export class PostsApiService {
  private http = inject(HttpClient);
  private baseUrl = 'https://jsonplaceholder.typicode.com/posts';

  getPosts(): Observable<PostListItem[]> {
    return this.http.get<PostDto[]>(this.baseUrl).pipe(
      map((posts) =>
        posts.map((post) => ({
          id: post.id,
          title: post.title,
          body: post.body,
          userLabel: `User ${post.userId}`,
        }))
      )
    );
  }
}

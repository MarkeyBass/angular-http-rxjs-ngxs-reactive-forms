export interface PostDto {
  userId: number;
  id: number;
  title: string;
  body: string;
}

export interface PostListItem {
  id: number;
  title: string;
  body: string;
  userLabel: string;
}

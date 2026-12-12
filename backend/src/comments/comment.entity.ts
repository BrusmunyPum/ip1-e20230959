import type { Role } from '../users/user.entity.js';

export interface CommentItem {
  id: number;
  applicationId: number;
  authorId: number;
  authorName: string;
  authorRole: Role;
  body: string;
  createdAt: string;
}

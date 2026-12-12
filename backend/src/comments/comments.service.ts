import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { CommentItem } from './comment.entity.js';
import type { User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { UpdateCommentDto } from './dto/update-comment.dto.js';

// Access to the parent application is checked by CommentsController (through ApplicationsService)
// before these methods run, so this service needs no ApplicationsService and there is no cycle.
@Injectable()
export class CommentsService {
  private comments: CommentItem[] = [
    { id: 1, applicationId: 1, authorId: 1, authorName: 'Mr. CHUN Thavorac', authorRole: 'ADVISOR', body: 'Prepare two questions about their mobile banking stack.', createdAt: '2026-11-02T08:00:00.000Z' },
    { id: 2, applicationId: 1, authorId: 2, authorName: 'PUM Brusmuny', authorRole: 'STUDENT', body: 'Thanks, interview is on Friday.', createdAt: '2026-11-02T09:00:00.000Z' },
  ];
  private nextId = 3;

  constructor(users: UsersService) {
    // deleting a user also deletes what they wrote (the database will do this with a cascade in M3)
    users.onRemoved((userId) => (this.comments = this.comments.filter((c) => c.authorId !== userId)));
  }

  findAll(applicationId: number): CommentItem[] {
    return this.comments.filter((c) => c.applicationId === applicationId); // oldest first
  }

  count(applicationId: number): number {
    return this.findAll(applicationId).length;
  }

  create(user: User, applicationId: number, dto: CreateCommentDto): CommentItem {
    const comment: CommentItem = {
      id: this.nextId++,
      applicationId,
      authorId: user.id,
      authorName: user.fullName,
      authorRole: user.role,
      body: dto.body,
      createdAt: new Date().toISOString(),
    };
    this.comments.push(comment);
    return comment;
  }

  // Only the author can edit or delete a comment; it must belong to the application in the URL
  private ownComment(user: User, applicationId: number, id: number): CommentItem {
    const comment = this.comments.find((c) => c.id === id && c.applicationId === applicationId);
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.authorId !== user.id) throw new ForbiddenException('You can only change your own comments');
    return comment;
  }

  update(user: User, applicationId: number, id: number, dto: UpdateCommentDto): CommentItem {
    const comment = this.ownComment(user, applicationId, id);
    comment.body = dto.body;
    return comment;
  }

  remove(user: User, applicationId: number, id: number): void {
    const comment = this.ownComment(user, applicationId, id);
    this.comments = this.comments.filter((c) => c !== comment);
  }

  removeForApplication(applicationId: number): void {
    this.comments = this.comments.filter((c) => c.applicationId !== applicationId);
  }
}

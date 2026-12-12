import { Module } from '@nestjs/common';
import { CommentsService } from './comments.service.js';

// The comments store. Its HTTP routes (CommentsController) live in ApplicationsModule because
// they are nested under /applications/:id and need ApplicationsService.
@Module({ providers: [CommentsService], exports: [CommentsService] })
export class CommentsModule {}

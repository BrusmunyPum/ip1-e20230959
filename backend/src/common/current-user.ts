import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { UsersService } from '../users/users.service.js';
import type { User } from '../users/user.entity.js';

// M2 stand-in for real login (JWT arrives in M4): the caller says who they are with
// an `X-User-Id` header. Missing or unknown id -> 401. Controllers never trust a
// user id from the body; they always use this one.
@Injectable()
export class UserHeaderGuard implements CanActivate {
  constructor(private readonly users: UsersService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request & { user?: User }>();
    const id = Number(req.header('x-user-id'));
    const user = Number.isInteger(id) ? this.users.findById(id) : undefined;
    if (!user) throw new UnauthorizedException('Missing or unknown X-User-Id header');
    req.user = user;
    return true;
  }
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): User => {
  return ctx.switchToHttp().getRequest<{ user: User }>().user;
});

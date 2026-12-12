import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import type { StoredUser, User } from './user.entity.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

// Strip the hash before anything leaves the service
function toPublic({ passwordHash: _hash, ...user }: StoredUser): User {
  return user;
}

// Same demo people as the frontend mock (frontend/src/mocks/data.ts), password "password123".
// In M3 this becomes a Prisma query on the users table.
@Injectable()
export class UsersService {
  private users: StoredUser[] = this.seed();
  private nextId = this.users.length + 1;
  private removedListeners: Array<(userId: number) => void> = [];

  private seed(): StoredUser[] {
    const passwordHash = bcrypt.hashSync('password123', 10);
    const at = '2026-10-21T08:00:00.000Z';
    const make = (id: number, email: string, fullName: string, role: StoredUser['role'], advisorId: number | null): StoredUser => ({
      id, email, fullName, role, advisorId, createdAt: at, passwordHash,
    });
    return [
      make(1, 'advisor@itc.edu.kh', 'Mr. CHUN Thavorac', 'ADVISOR', null),
      make(2, 'brusmuny@itc.edu.kh', 'PUM Brusmuny', 'STUDENT', 1),
      make(3, 'dara@itc.edu.kh', 'SOK Dara', 'STUDENT', 1),
      make(4, 'other.advisor@itc.edu.kh', 'Ms. Other Advisor', 'ADVISOR', null),
      make(5, 'vannak@itc.edu.kh', 'CHAN Vannak', 'STUDENT', 4),
    ];
  }

  // Other services use this to clean up what belonged to a deleted user (applications, comments)
  onRemoved(listener: (userId: number) => void) {
    this.removedListeners.push(listener);
  }

  findById(id: number): User | undefined {
    const stored = this.users.find((u) => u.id === id);
    return stored && toPublic(stored);
  }

  studentsOf(advisorId: number): User[] {
    return this.users.filter((u) => u.role === 'STUDENT' && u.advisorId === advisorId).map(toPublic);
  }

  nameOf(id: number | null): string | null {
    return id === null ? null : (this.findById(id)?.fullName ?? null);
  }

  // A student sees only themself; an advisor sees their own students.
  findAll(user: User): User[] {
    const visible = user.role === 'ADVISOR' ? this.studentsOf(user.id) : [user];
    return visible.sort((a, b) => a.fullName.localeCompare(b.fullName));
  }

  // Another person's profile looks like it does not exist (404, not 403)
  findOne(user: User, id: number): User {
    const found = this.findById(id);
    const allowed = found && (found.id === user.id || (user.role === 'ADVISOR' && found.advisorId === user.id));
    if (!found || !allowed) throw new NotFoundException('User not found');
    return found;
  }

  // Public sign-up: always a STUDENT, assigned to the first advisor (advisors only come from the seed)
  create(dto: CreateUserDto): User {
    if (this.users.some((u) => u.email === dto.email)) throw new ConflictException('Email is already registered');
    const advisor = this.users.find((u) => u.role === 'ADVISOR');
    const stored: StoredUser = {
      id: this.nextId++,
      email: dto.email,
      fullName: dto.fullName,
      role: 'STUDENT',
      advisorId: advisor?.id ?? null,
      createdAt: new Date().toISOString(),
      passwordHash: bcrypt.hashSync(dto.password, 10),
    };
    this.users.push(stored);
    return toPublic(stored);
  }

  update(user: User, id: number, dto: UpdateUserDto): User {
    this.findOne(user, id); // 404 if invisible
    if (id !== user.id) throw new ForbiddenException('You can only edit your own profile');
    const stored = this.users.find((u) => u.id === id)!;
    if (dto.fullName !== undefined) stored.fullName = dto.fullName;
    if (dto.password !== undefined) stored.passwordHash = bcrypt.hashSync(dto.password, 10);
    return toPublic(stored);
  }

  remove(user: User, id: number): void {
    this.findOne(user, id);
    if (id !== user.id) throw new ForbiddenException('You can only delete your own account');
    this.users = this.users.filter((u) => u.id !== id);
    this.removedListeners.forEach((listener) => listener(id));
  }
}

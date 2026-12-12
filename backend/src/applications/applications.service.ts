import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Application, ApplicationStatus, StoredApplication } from './application.entity.js';
import type { User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { CommentsService } from '../comments/comments.service.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { UpdateApplicationDto } from './dto/update-application.dto.js';
import { ListApplicationsQuery } from './dto/list-applications.query.js';
import { seedApplications } from './seed.js';

const ACTIVE: ApplicationStatus[] = ['APPLIED', 'INTERVIEW', 'OFFER'];
const MAX_ACTIVE = 5; // BR-1
const NEXT_STEP: Partial<Record<ApplicationStatus, ApplicationStatus>> = {
  APPLIED: 'INTERVIEW',
  INTERVIEW: 'OFFER',
};

// Today as YYYY-MM-DD in the school timezone, so "future" does not shift around midnight (BR-5)
function today(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Phnom_Penh' });
}

// True only for real calendar dates: 2026-02-31 matches the DTO pattern but is not a date
function isRealDate(s: string): boolean {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}

// The service holds the data and the business rules. It knows nothing about HTTP
// except that it throws Nest exceptions, which the filter turns into the error JSON.
@Injectable()
export class ApplicationsService {
  private applications: StoredApplication[] = seedApplications();
  private nextId = this.applications.length + 1;

  constructor(
    private readonly users: UsersService,
    private readonly comments: CommentsService,
  ) {
    // deleting a student also deletes their applications and the comments on them (cascade, as in M3)
    users.onRemoved((userId) => {
      for (const app of this.applications.filter((a) => a.studentId === userId)) this.comments.removeForApplication(app.id);
      this.applications = this.applications.filter((a) => a.studentId !== userId);
    });
  }

  // ---------- access (BR-7: someone else's record looks like it does not exist) ----------

  private canSee(user: User, app: StoredApplication): boolean {
    if (user.role === 'STUDENT') return app.studentId === user.id;
    return this.users.findById(app.studentId)?.advisorId === user.id;
  }

  private requireStudent(user: User) {
    if (user.role !== 'STUDENT') throw new ForbiddenException('Only students can do this');
  }

  private requireAdvisor(user: User) {
    if (user.role !== 'ADVISOR') throw new ForbiddenException('Only advisors can do this');
  }

  private present(app: StoredApplication): Application {
    return {
      ...app,
      studentName: this.users.nameOf(app.studentId) ?? 'Unknown',
      approvedByName: this.users.nameOf(app.approvedById),
      commentsCount: this.comments.count(app.id),
    };
  }

  /** The stored application the user may see, or 404. */
  private find(user: User, id: number): StoredApplication {
    const app = this.applications.find((a) => a.id === id);
    if (!app || !this.canSee(user, app)) throw new NotFoundException('Application not found');
    return app;
  }

  findOne(user: User, id: number): Application {
    return this.present(this.find(user, id));
  }

  // The application plus its discussion, oldest comment first
  findDetail(user: User, id: number) {
    return { ...this.findOne(user, id), comments: this.comments.findAll(id) };
  }

  // ---------- list ----------

  findAll(user: User, query: ListApplicationsQuery = {}) {
    const visible = this.applications.filter((a) => this.canSee(user, a));

    // stats ignore the filters, so the tabs/KPIs keep their numbers while searching
    const count = (s: ApplicationStatus) => visible.filter((a) => a.status === s).length;
    const stats = {
      total: visible.length,
      applied: count('APPLIED'),
      interview: count('INTERVIEW'),
      offer: count('OFFER'),
      accepted: count('ACCEPTED'),
      rejected: count('REJECTED'),
      activeCount: visible.filter((a) => ACTIVE.includes(a.status)).length,
      pendingApprovalCount: visible.filter((a) => a.status === 'OFFER' && a.approvedById === null).length,
    };

    const q = query.search?.trim().toLowerCase() ?? '';
    const filtered = visible
      .filter((a) => !query.status || a.status === query.status)
      .filter((a) => user.role !== 'ADVISOR' || !query.studentId || a.studentId === query.studentId)
      .filter((a) => !query.pendingApproval || (a.status === 'OFFER' && a.approvedById === null))
      .filter(
        (a) =>
          q === '' ||
          a.company.toLowerCase().includes(q) ||
          a.position.toLowerCase().includes(q) ||
          (user.role === 'ADVISOR' && (this.users.nameOf(a.studentId) ?? '').toLowerCase().includes(q)),
      )
      .sort((a, b) => b.appliedAt.localeCompare(a.appliedAt) || b.id - a.id);

    const pageSize = query.pageSize ?? 10;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const page = Math.min(query.page ?? 1, totalPages); // past the end -> last page
    return {
      items: filtered.slice((page - 1) * pageSize, page * pageSize).map((a) => this.present(a)),
      total: filtered.length,
      page,
      pageSize,
      totalPages,
      activeCount: stats.activeCount,
      stats,
      ...(user.role === 'ADVISOR' ? { assignedStudents: this.assignedStudents(user) } : {}),
    };
  }

  // One row per supervised student, for the advisor's sidebar badge, header bell and student pickers
  private assignedStudents(advisor: User) {
    const rank: ApplicationStatus[] = ['ACCEPTED', 'OFFER', 'INTERVIEW', 'APPLIED', 'REJECTED'];
    return this.users.studentsOf(advisor.id).map((s) => {
      const apps = this.applications.filter((a) => a.studentId === s.id);
      return {
        id: s.id,
        fullName: s.fullName,
        email: s.email,
        totalApplications: apps.length,
        activeApplications: apps.filter((a) => ACTIVE.includes(a.status)).length,
        hasPendingOffer: apps.some((a) => a.status === 'OFFER' && a.approvedById === null),
        highestStatus: rank.find((r) => apps.some((a) => a.status === r)) ?? 'NONE',
      };
    });
  }

  // ---------- create / update / delete (students only) ----------

  create(user: User, dto: CreateApplicationDto): Application {
    this.requireStudent(user);
    this.checkAppliedAt(dto.appliedAt);
    const active = this.applications.filter((a) => a.studentId === user.id && ACTIVE.includes(a.status)).length;
    if (active >= MAX_ACTIVE) throw new BadRequestException(`You already have ${MAX_ACTIVE} active applications`);

    const now = new Date().toISOString();
    const app: StoredApplication = {
      id: this.nextId++,
      studentId: user.id,
      company: dto.company,
      position: dto.position,
      appliedAt: dto.appliedAt,
      status: 'APPLIED',
      notes: dto.notes?.trim() || null,
      cvFileName: null,
      approvedById: null,
      approvedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.applications.push(app);
    return this.present(app);
  }

  update(user: User, id: number, dto: UpdateApplicationDto): Application {
    this.requireStudent(user);
    const app = this.find(user, id);
    const locked = new ForbiddenException('This application is locked');

    // BR-4: finished applications never change; an approved offer can only be rejected
    if (app.status === 'ACCEPTED' || app.status === 'REJECTED') throw locked;
    const { status, ...details } = dto;
    const sentDetails = Object.values(details).some((v) => v !== undefined);
    if (app.approvedById !== null && (sentDetails || status !== 'REJECTED')) throw locked;

    if (details.appliedAt !== undefined) this.checkAppliedAt(details.appliedAt);

    // BR-2: status only moves one step forward, or to REJECTED
    if (status !== undefined && status !== app.status) {
      if (status === 'ACCEPTED') throw new ForbiddenException('Your advisor must approve this offer first');
      if (status !== 'REJECTED' && NEXT_STEP[app.status] !== status) {
        throw new BadRequestException('Status can only move forward');
      }
      app.status = status;
    }
    if (details.company !== undefined) app.company = details.company;
    if (details.position !== undefined) app.position = details.position;
    if (details.appliedAt !== undefined) app.appliedAt = details.appliedAt;
    if (details.notes !== undefined) app.notes = details.notes?.trim() || null;
    app.updatedAt = new Date().toISOString();
    return this.present(app);
  }

  remove(user: User, id: number): void {
    this.requireStudent(user);
    const app = this.find(user, id);
    if (app.status === 'ACCEPTED' || app.status === 'REJECTED' || app.approvedById !== null) {
      throw new ForbiddenException('This application is locked');
    }
    this.applications = this.applications.filter((a) => a.id !== id);
    this.comments.removeForApplication(id);
  }

  // ---------- offer gate ----------

  approve(user: User, id: number): Application {
    this.requireAdvisor(user);
    const app = this.find(user, id);
    if (app.status !== 'OFFER') throw new BadRequestException('Only applications in OFFER status can be approved');
    if (app.approvedById !== null) throw new ConflictException('Offer has already been approved');
    app.approvedById = user.id;
    app.approvedAt = new Date().toISOString();
    app.updatedAt = app.approvedAt;
    return this.present(app);
  }

  accept(user: User, id: number): Application {
    this.requireStudent(user);
    const app = this.find(user, id);
    if (app.status !== 'OFFER') throw new BadRequestException('Only applications in OFFER status can be accepted');
    if (app.approvedById === null) throw new ForbiddenException('Your advisor must approve this offer first');
    if (this.applications.some((a) => a.studentId === user.id && a.status === 'ACCEPTED')) {
      throw new ConflictException('You have already accepted an internship offer');
    }
    app.status = 'ACCEPTED';
    app.updatedAt = new Date().toISOString();
    return this.present(app);
  }

  // BR-5
  private checkAppliedAt(date: string) {
    if (!isRealDate(date)) throw new BadRequestException('Date applied must be a real date like 2026-12-05');
    if (date > today()) throw new BadRequestException('Date applied cannot be in the future');
  }
}

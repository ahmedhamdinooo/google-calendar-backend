import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GoogleCalendarService } from './google-calendar.service';
import { AuthUser } from 'src/auth/types/auth-user.type';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { PaginationDto } from 'src/common/pagination/pagination.dto';
import {
  buildPrismaFilters,
  buildPrismaSort,
  paginate,
} from 'src/common/pagination/pagination.utils';

@Injectable()
export class CalendarService {
  private readonly logger = new Logger(CalendarService.name);

  constructor(
    private prisma: PrismaService,
    private google: GoogleCalendarService,
  ) {}

  async create(dto: CreateEventDto, user: AuthUser) {
    const event = await this.prisma.event.create({
      data: {
        title: dto.title,
        description: dto.description,
        startTime: new Date(dto.startTime),
        endTime: new Date(dto.endTime),
        timeZone: dto.timeZone ?? 'UTC',
        userId: user.id,
        source: user.provider === 'GOOGLE' ? 'GOOGLE' : 'LOCAL',
      },
    });

    if (user.provider === 'GOOGLE' && user.googleAccessToken) {
      try {
        const googleEventId = await this.google.create(
          {
            title: event.title,
            description: event.description,
            startTime: event.startTime,
            endTime: event.endTime,
            timeZone: event.timeZone,
          },
          user.googleAccessToken,
        );

        return await this.prisma.event.update({
          where: { id: event.id },
          data: { googleEventId },
        });
      } catch (e) {
        this.logger.error('Google create failed', e);
      }
    }

    return event;
  }

  async findAllByUser(userId: string, paginationDto: PaginationDto) {
    const {
      page = 1,
      limit = 10,
      search,
      filter,
      sortBy,
      sortOrder,
    } = paginationDto;

    const where = buildPrismaFilters(search, { ...filter, userId }, [
      'title',
      'description',
    ]);
    const orderBy = buildPrismaSort(sortBy, sortOrder);

    return paginate(
      paginationDto,
      () => this.prisma.event.count({ where }),
      () =>
        this.prisma.event.findMany({
          where,
          orderBy,
          skip: (page - 1) * limit,
          take: limit,
        }),
    );
  }

  async findOne(id: string, userId: string) {
    const event = await this.prisma.event.findUnique({ where: { id } });

    if (!event) throw new NotFoundException('Event not found');
    if (event.userId !== userId) throw new ForbiddenException('Access denied');

    return event;
  }

  async update(id: string, dto: UpdateEventDto, user: AuthUser) {
    const event = await this.findOne(id, user.id);

    if (event.googleEventId && user.googleAccessToken) {
      await this.google.update(
        event.googleEventId,
        {
          title: dto.title ?? event.title,
          description: dto.description ?? event.description,
          startTime: dto.startTime ? new Date(dto.startTime) : event.startTime,
          endTime: dto.endTime ? new Date(dto.endTime) : event.endTime,
          timeZone: dto.timeZone ?? event.timeZone,
        },
        user.googleAccessToken,
      );
    }

    return this.prisma.event.update({
      where: { id },
      data: {
        ...(dto.title && { title: dto.title }),
        ...(dto.description !== undefined && {
          description: dto.description,
        }),
        ...(dto.startTime && { startTime: new Date(dto.startTime) }),
        ...(dto.endTime && { endTime: new Date(dto.endTime) }),
        ...(dto.timeZone && { timeZone: dto.timeZone }),
      },
    });
  }

  async remove(id: string, user: AuthUser) {
    const event = await this.findOne(id, user.id);

    if (event.googleEventId && user.googleAccessToken) {
      await this.google.delete(event.googleEventId, user.googleAccessToken);
    }

    return this.prisma.event.delete({ where: { id } });
  }

  async syncFromGoogle(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.googleAccessToken)
      throw new NotFoundException('Missing Google token');

    const { events, nextSyncToken } = await this.google.listEvents(
      user.googleAccessToken,
      user.calendarSyncToken,
    );

    let added = 0,
      updated = 0,
      deleted = 0;

    for (const g of events) {
      if (g.status === 'cancelled') {
        await this.prisma.event.deleteMany({
          where: { userId, googleEventId: g.id },
        });
        deleted++;
        continue;
      }

      const start = g.start?.dateTime || g.start?.date;
      const end = g.end?.dateTime || g.end?.date;
      if (!start || !end) continue;

      const existing = await this.prisma.event.findFirst({
        where: { userId, googleEventId: g.id },
      });

      if (existing) {
        await this.prisma.event.update({
          where: { id: existing.id },
          data: {
            title: g.summary ?? 'Untitled',
            description: g.description,
            startTime: new Date(start),
            endTime: new Date(end),
            timeZone: g.start?.timeZone ?? 'UTC',
          },
        });
        updated++;
      } else {
        await this.prisma.event.create({
          data: {
            title: g.summary ?? 'Untitled',
            description: g.description,
            startTime: new Date(start),
            endTime: new Date(end),
            timeZone: g.start?.timeZone ?? 'UTC',
            googleEventId: g.id,
            source: 'GOOGLE',
            userId,
          },
        });
        added++;
      }
    }

    if (nextSyncToken) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { calendarSyncToken: nextSyncToken },
      });
    }

    return { synced: events.length, added, updated, deleted };
  }
}

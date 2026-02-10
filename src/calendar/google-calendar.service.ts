import {
  Injectable,
  UnauthorizedException,
  BadGatewayException,
  Logger,
} from '@nestjs/common';
import { google } from 'googleapis';

export interface GoogleEventPayload {
  title: string;
  description?: string | null;
  startTime: Date;
  endTime: Date;
  timeZone?: string;
}

@Injectable()
export class GoogleCalendarService {
  private readonly logger = new Logger(GoogleCalendarService.name);

  private getClient(accessToken?: string) {
    if (!accessToken) {
      throw new UnauthorizedException('Google access token not found');
    }

    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: accessToken });

    return google.calendar({ version: 'v3', auth });
  }

  async create(
    payload: GoogleEventPayload,
    accessToken: string,
  ): Promise<string> {
    try {
      const calendar = this.getClient(accessToken);

      const res = await calendar.events.insert({
        calendarId: 'primary',
        requestBody: {
          summary: payload.title,
          description: payload.description ?? '',
          start: {
            dateTime: payload.startTime.toISOString(),
            timeZone: payload.timeZone ?? 'UTC',
          },
          end: {
            dateTime: payload.endTime.toISOString(),
            timeZone: payload.timeZone ?? 'UTC',
          },
        },
      });

      if (!res.data.id) {
        throw new BadGatewayException('Google event id missing');
      }

      this.logger.log(`Google event created: ${res.data.id}`);
      return res.data.id;
    } catch (err) {
      this.logger.error('Create Google event failed', err);
      throw new BadGatewayException('Google create event failed');
    }
  }

  async update(
    googleEventId: string,
    payload: GoogleEventPayload,
    accessToken: string,
  ): Promise<void> {
    try {
      const calendar = this.getClient(accessToken);

      await calendar.events.update({
        calendarId: 'primary',
        eventId: googleEventId,
        requestBody: {
          summary: payload.title,
          description: payload.description ?? '',
          start: {
            dateTime: payload.startTime.toISOString(),
            timeZone: payload.timeZone ?? 'UTC',
          },
          end: {
            dateTime: payload.endTime.toISOString(),
            timeZone: payload.timeZone ?? 'UTC',
          },
        },
      });

      this.logger.log(`Google event updated: ${googleEventId}`);
    } catch (err) {
      this.logger.error('Update Google event failed', err);
      throw new BadGatewayException('Google update event failed');
    }
  }

  async delete(googleEventId: string, accessToken: string): Promise<void> {
    try {
      const calendar = this.getClient(accessToken);

      await calendar.events.delete({
        calendarId: 'primary',
        eventId: googleEventId,
      });

      this.logger.log(`Google event deleted: ${googleEventId}`);
    } catch (err) {
      this.logger.error('Delete Google event failed', err);
      throw new BadGatewayException('Google delete event failed');
    }
  }

  async listEvents(
    accessToken: string,
    syncToken?: string | null,
  ): Promise<{ events: any[]; nextSyncToken: string | null }> {
    const calendar = this.getClient(accessToken);

    const res = await calendar.events.list({
      calendarId: 'primary',
      syncToken: syncToken || undefined,
      singleEvents: true,
      showDeleted: true,
      maxResults: 2500,
    });

    return {
      events: res.data.items ?? [],
      nextSyncToken: res.data.nextSyncToken ?? null,
    };
  }
}

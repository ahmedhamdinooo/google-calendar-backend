import {
  Injectable,
  ExecutionContext,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  canActivate(context: ExecutionContext) {
    const hasConfig =
      !!process.env.GOOGLE_CLIENT_ID &&
      !!process.env.GOOGLE_CLIENT_SECRET &&
      !!process.env.GOOGLE_CALLBACK_URL;

    if (!hasConfig) {
      throw new ServiceUnavailableException('Google OAuth not configured');
    }

    // Return the parent canActivate which may be a promise
    return super.canActivate(context);
  }

  handleRequest(err, user, info) {
    if (err) {
      throw err;
    }
    if (!user) {
      throw new ServiceUnavailableException(
        info?.message || 'Google authentication failed',
      );
    }
    return user;
  }
}

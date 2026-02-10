import { Inject, Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import googleOauthConfig from '../config/google.config';
import type { ConfigType } from '@nestjs/config';
import { AuthService } from '../auth.service';
import { UserService } from 'src/user/user.service';

// نوع مخصص للسماح بـ accessType و prompt
interface GoogleStrategyOptionsExtended {
  clientID: string;
  clientSecret: string;
  callbackURL: string;
  scope: string[];
  accessType?: string;
  prompt?: string;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    @Inject(googleOauthConfig.KEY)
    private readonly googleConfig: ConfigType<typeof googleOauthConfig>,
    private readonly authService: AuthService,
    private readonly userService: UserService,
  ) {
    const { clientID, clientSecret, callbackURL } = googleConfig ?? {};

    if (!clientID || !clientSecret || !callbackURL) {
      throw new Error(
        'Missing Google OAuth configuration. Please set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_CALLBACK_URL in your environment.',
      );
    }

    // تمرير الخصائص الإضافية باستخدام cast آمن
    super({
      clientID,
      clientSecret,
      callbackURL,
      scope: [
        'email',
        'profile',
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/calendar.events',
      ],
      accessType: 'offline',
      prompt: 'consent',
    } as unknown as GoogleStrategyOptionsExtended);
  }

  async validate(
    accessToken: string,
    refreshToken: string | null,
    profile: any,
    done: VerifyCallback,
  ): Promise<void> {
    try {
      if (!profile.emails || profile.emails.length === 0) {
        throw new Error('No email found in Google profile');
      }

      // إنشاء أو جلب المستخدم
      const user = await this.authService.validateGoogleUser({
        email: profile.emails[0].value,
        googleId: profile.id,
        provider: 'GOOGLE',
      });

      // تحديث Google tokens في DB
      await this.userService.updateGoogleTokens(
        user.id,
        accessToken,
        refreshToken ?? user.googleRefreshToken ?? undefined,
      );

      // إرجاع user مع tokens
      done(null, {
        id: user.id,
        email: user.email,
        provider: user.provider,
        googleAccessToken: accessToken,
        googleRefreshToken:
          refreshToken ?? user.googleRefreshToken ?? undefined,
      });
    } catch (error) {
      done(error as Error, undefined);
    }
  }
}

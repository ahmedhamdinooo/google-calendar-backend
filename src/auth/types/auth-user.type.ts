export interface AuthUser {
  id: string;
  email: string;
  provider: 'LOCAL' | 'GOOGLE';
  googleAccessToken?: string;
  googleRefreshToken?: string;
}

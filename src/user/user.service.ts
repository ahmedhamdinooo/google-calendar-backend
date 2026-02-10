import { Injectable } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { hash } from 'argon2';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createUserDto: CreateUserDto) {
    const { password, ...userData } = createUserDto;

    // إذا كان هناك password (LOCAL user)
    if (password) {
      const hashedPassword = await hash(password);
      return await this.prisma.user.create({
        data: {
          ...userData,
          password: hashedPassword,
        },
      });
    }

    // Google user بدون password
    return await this.prisma.user.create({
      data: userData,
    });
  }

  async findByEmail(email: string) {
    return await this.prisma.user.findUnique({
      where: { email },
    });
  }

  async findByGoogleId(googleId: string) {
    return await this.prisma.user.findUnique({
      where: { googleId },
    });
  }

  async findOne(userId: string) {
    return await this.prisma.user.findUnique({
      where: { id: userId },
    });
  }

  async updateHashedRefreshToken(userId: string, hashedRT: string | null) {
    return await this.prisma.user.update({
      where: { id: userId },
      data: { hashedRefreshToken: hashedRT },
    });
  }

  // تخزين Google tokens بعد OAuth
  async updateGoogleTokens(
    userId: string,
    accessToken: string,
    refreshToken?: string,
  ) {
    return await this.prisma.user.update({
      where: { id: userId },
      data: {
        googleAccessToken: accessToken,
        ...(refreshToken && { googleRefreshToken: refreshToken }),
      },
    });
  }

  // جلب Google tokens للاستخدام مع Calendar API
  async getGoogleTokens(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        googleAccessToken: true,
        googleRefreshToken: true,
      },
    });
    return user;
  }
}
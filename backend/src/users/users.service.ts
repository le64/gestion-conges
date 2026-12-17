
import {
  Injectable,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  // Rechercher un utilisateur par son email
  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  // Créer un nouvel utilisateur
  async create(data: {
    firstName: string;
    lastName: string;
    email: string;
    passwordHash: string;
    serviceId: string;
  }) {
    const existingUser = await this.findByEmail(data.email);

    if (existingUser) {
      throw new ConflictException(
        'Cette adresse email est déjà utilisée.',
      );
    }

    return this.prisma.user.create({
      data: {
        ...data,
        role: 'AGENT',
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        serviceId: true,
      },
    });
  }
}

import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { vi } from 'vitest';

describe('UsersService', () => {
  let service: UsersService;

  const prismaMock = {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('devrait être correctement initialisé', () => {
    expect(service).toBeDefined();
  });

  it('devrait rechercher un utilisateur par email', async () => {
    const user = { id: 'user-1', email: 'test@example.com' };

    prismaMock.user.findUnique.mockResolvedValue(user);

    const result = await service.findByEmail('test@example.com');

    expect(result).toEqual(user);
    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'test@example.com' },
    });
  });

  it('devrait refuser un email déjà utilisé', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'test@example.com',
    });

    await expect(
      service.create({
        firstName: 'Jean',
        lastName: 'Doe',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        serviceId: 'service-1',
      }),
    ).rejects.toThrow(ConflictException);

    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });
});
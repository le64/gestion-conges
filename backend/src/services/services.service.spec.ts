import { Test, TestingModule } from '@nestjs/testing';
import { ServicesService } from './services.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { vi } from 'vitest';

describe('ServicesService', () => {
  let service: ServicesService;

  const prismaMock = {
    service: {
      findMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    substituteAssignment: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServicesService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = module.get<ServicesService>(ServicesService);
  });

  it('devrait être correctement initialisé', () => {
    expect(service).toBeDefined();
  });

  it('devrait retourner la liste des services', async () => {
    const services = [
      { id: 'service-1', name: 'Informatique' },
      { id: 'service-2', name: 'Ressources humaines' },
    ];

    prismaMock.service.findMany.mockResolvedValue(services);

    const result = await service.findAll();

    expect(result).toEqual(services);
    expect(prismaMock.service.findMany).toHaveBeenCalledWith({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  });
});
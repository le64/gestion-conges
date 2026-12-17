
import { Test, TestingModule } from '@nestjs/testing';
import { CongesService } from './conges.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCongeDto } from './dto/create-conge.dto.js';
import { afterEach, vi } from 'vitest';

afterEach(() => vi.useRealTimers());

describe('CongesService', () => {
  let service: CongesService;


  describe('calculateWorkingHalfDays', () => {
    it('devrait compter 10 demi-journées du lundi au vendredi', () => {
      const result = service.calculateWorkingHalfDays(
        new Date('2026-12-14T00:00:00.000Z'),
        new Date('2026-12-18T00:00:00.000Z'),
        'MORNING',
        'AFTERNOON',
      );

      expect(result).toBe(10);
    });

    it('devrait ignorer le samedi et le dimanche', () => {
      const result = service.calculateWorkingHalfDays(
        new Date('2026-12-18T00:00:00.000Z'),
        new Date('2026-12-21T00:00:00.000Z'),
        'MORNING',
        'AFTERNOON',
      );

      expect(result).toBe(4);
    });

    it('devrait compter une seule demi-journée pour un après-midi', () => {
      const result = service.calculateWorkingHalfDays(
        new Date('2026-12-14T00:00:00.000Z'),
        new Date('2026-12-14T00:00:00.000Z'),
        'AFTERNOON',
        'AFTERNOON',
      );

      expect(result).toBe(1);
    });
  });


  describe('create - contrôle du solde', () => {
    it('devrait refuser une demande exceptionnelle dépassant le solde disponible', async () => {
      const user = {
        userId: 'user-test-1',
        role: 'AGENT',
      };

      const body = {
        type: 'EXCEPTIONAL',
        startDate: '2027-01-04',
        endDate: '2027-01-18',
        startPeriod: 'MORNING',
        endPeriod: 'AFTERNOON',
      } as CreateCongeDto;

      prismaMock.leaveRequest.findFirst.mockResolvedValue(null);

      prismaMock.leaveBalance.upsert.mockResolvedValue({
        exceptionalHalfDays: 20,
        annualHalfDays: 50,
        carryoverHalfDays: 0,
      });

      prismaMock.leaveRequest.findMany.mockResolvedValue([]);

      await expect(service.create(body, user)).rejects.toThrow(
        'Solde insuffisant.',
      );

      expect(prismaMock.leaveRequest.create).not.toHaveBeenCalled();
    });
  });


  describe('create - vérification des chevauchements', () => {
    it('devrait refuser une demande qui chevauche une demande existante', async () => {
      const user = {
        userId: 'user-test-1',
        role: 'AGENT',
      };

      const body = {
        type: 'EXCEPTIONAL',
        startDate: '2027-01-04',
        endDate: '2027-01-06',
        startPeriod: 'MORNING',
        endPeriod: 'AFTERNOON',
      } as CreateCongeDto;

      prismaMock.leaveRequest.findFirst.mockResolvedValue({
        id: 'existing-request-1',
      } as any);

      await expect(service.create(body, user)).rejects.toThrow(
        'Vous avez déjà une demande sur cette période.',
      );

      expect(prismaMock.leaveBalance.upsert).not.toHaveBeenCalled();
      expect(prismaMock.leaveRequest.create).not.toHaveBeenCalled();
    });
  });


  describe('create - délai de demande', () => {
    it('devrait refuser un congé annuel demandé moins de 5 jours ouvrés à l’avance', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));

      try {
        const user = {
          userId: 'user-test-1',
          role: 'AGENT',
        };

        const body = {
          type: 'ANNUAL',
          startDate: '2026-12-18',
          endDate: '2026-12-18',
          startPeriod: 'MORNING',
          endPeriod: 'AFTERNOON',
        } as CreateCongeDto;

        await expect(service.create(body, user)).rejects.toThrow(
          'Les congés annuels doivent être demandés au moins 5 jours ouvrés à l’avance.',
        );

        expect(prismaMock.leaveRequest.create).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });
  });


  describe('create - validation des dates', () => {
    it('devrait refuser une demande dont la date de début est passée', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));

      try {
        const user = {
          userId: 'user-test-1',
          role: 'AGENT',
        };

        const body = {
          type: 'EXCEPTIONAL',
          startDate: '2026-12-15',
          endDate: '2026-12-16',
          startPeriod: 'MORNING',
          endPeriod: 'AFTERNOON',
        } as CreateCongeDto;

        await expect(service.create(body, user)).rejects.toThrow(
          'La date de début du congé ne peut pas être dans le passé.',
        );

        expect(prismaMock.leaveRequest.create).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('report annuel automatique', () => {
    const annualRequest = (
      totalHalfDays: number,
      startDate = '2025-01-06',
      endDate = '2025-01-31',
    ) => ({
      totalHalfDays,
      startDate: new Date(`${startDate}T00:00:00.000Z`),
      endDate: new Date(`${endDate}T00:00:00.000Z`),
      startPeriod: 'MORNING',
      endPeriod: 'AFTERNOON',
    });

    const mockBalanceReads = (
      previousRequests: ReturnType<typeof annualRequest>[] = [],
      currentRequests: ReturnType<typeof annualRequest>[] = [],
      previousBalance = { annualHalfDays: 50, carryoverHalfDays: 0 },
    ) => {
      prismaMock.leaveBalance.findUnique.mockResolvedValue(previousBalance);
      prismaMock.leaveRequest.findMany.mockImplementation((args: any) => {
        const from = args.where.startDate.gte.toISOString();
        return Promise.resolve(
          from.startsWith('2025-01-01')
            ? previousRequests
            : currentRequests,
        );
      });
    };

    it('ne reporte rien si les 25 jours annuels ont été consommés', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-01T12:00:00.000Z'));
      mockBalanceReads([annualRequest(50)]);

      const balance = await service.getMyBalance('agent-1');

      expect(balance.annual.carryoverDays).toBe(0);
      vi.useRealTimers();
    });

    it('reporte cinq jours après vingt jours consommés sans report initial', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-01T12:00:00.000Z'));
      mockBalanceReads([annualRequest(40)]);

      const balance = await service.getMyBalance('agent-1');

      expect(balance.annual.carryoverDays).toBe(5);
      vi.useRealTimers();
    });

    it('ne déduit pas deux fois les jours consommés sur le report précédent', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-01T12:00:00.000Z'));
      mockBalanceReads(
        [annualRequest(40)],
        [],
        { annualHalfDays: 50, carryoverHalfDays: 20 },
      );

      const balance = await service.getMyBalance('agent-1');

      expect(balance.annual.carryoverDays).toBe(10);
      expect(prismaMock.leaveBalance.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: { carryoverHalfDays: 20 },
        }),
      );
      vi.useRealTimers();
    });

    it('ne reporte pas les jours reportés précédemment expirés après le 31 mars', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-01T12:00:00.000Z'));
      mockBalanceReads(
        [annualRequest(50, '2025-04-01', '2025-05-05')],
        [],
        { annualHalfDays: 50, carryoverHalfDays: 20 },
      );

      const balance = await service.getMyBalance('agent-1');

      expect(balance.annual.carryoverDays).toBe(0);
      vi.useRealTimers();
    });

    it('limite à dix jours le report après consommation de dix jours', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-01T12:00:00.000Z'));
      mockBalanceReads([annualRequest(20)]);

      const balance = await service.getMyBalance('agent-1');

      expect(balance.annual.carryoverDays).toBe(10);
      vi.useRealTimers();
    });

    it('limite à dix jours le report sans consommation', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-01T12:00:00.000Z'));
      mockBalanceReads();

      const balance = await service.getMyBalance('agent-1');

      expect(balance.annual.carryoverDays).toBe(10);
      vi.useRealTimers();
    });

    it('n’impute pas une demande annulée au report annuel', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-01T12:00:00.000Z'));
      mockBalanceReads();

      const balance = await service.getMyBalance('agent-1');

      const rolloverQuery = prismaMock.leaveRequest.findMany.mock.calls[0][0];
      expect(rolloverQuery.where.status.in).toEqual(['APPROVED', 'INTERRUPTED']);
      expect(rolloverQuery.where.status.in).not.toContain('CANCELLED');
      expect(balance.annual.carryoverDays).toBe(10);
      vi.useRealTimers();
    });

    it('n’impute pas une demande en attente comme consommation définitive', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-01T12:00:00.000Z'));
      mockBalanceReads();

      const balance = await service.getMyBalance('agent-1');

      const rolloverQuery = prismaMock.leaveRequest.findMany.mock.calls[0][0];
      expect(rolloverQuery.where.status.in).not.toContain('PENDING_SERVICE');
      expect(rolloverQuery.where.status.in).not.toContain('PENDING_HR');
      expect(balance.annual.carryoverDays).toBe(10);
      vi.useRealTimers();
    });

    it('ne déduit que les demi-journées prises avant une interruption', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2025-01-30T12:00:00.000Z'));
      const request = {
        id: 'leave-1',
        type: 'ANNUAL',
        status: 'APPROVED',
        totalHalfDays: 50,
        requestedHalfDays: 50,
        userId: 'agent-1',
        startDate: new Date('2025-01-06T00:00:00.000Z'),
        endDate: new Date('2025-02-07T00:00:00.000Z'),
        startPeriod: 'MORNING',
        endPeriod: 'AFTERNOON',
      };
      const tx = {
        leaveRequest: {
          update: vi.fn(({ data }: any) =>
            Promise.resolve({ ...request, ...data }),
          ),
        },
        leaveApproval: { create: vi.fn().mockResolvedValue({}) },
      };
      prismaMock.leaveRequest.findUnique.mockResolvedValue(request);
      prismaMock.$transaction.mockImplementation((callback: any) => callback(tx));

      await service.interruptRequest(
        'leave-1',
        'Retour anticipé',
        { userId: 'hr-1', role: 'HR_MANAGER' },
      );

      expect(tx.leaveRequest.update).toHaveBeenCalledWith({
        where: { id: 'leave-1' },
        data: { status: 'INTERRUPTED', totalHalfDays: 37 },
      });

      vi.setSystemTime(new Date('2026-02-01T12:00:00.000Z'));
      const interruptedRequest = { ...request, status: 'INTERRUPTED', totalHalfDays: 37 };
      prismaMock.leaveBalance.findUnique.mockResolvedValue({
        annualHalfDays: 50,
        carryoverHalfDays: 0,
      });
      prismaMock.leaveRequest.findMany.mockImplementation((args: any) =>
        Promise.resolve(
          args.where.startDate.gte.toISOString().startsWith('2025-01-01')
            ? [
                {
                  ...annualRequest(20),
                  status: 'APPROVED',
                },
                interruptedRequest,
              ]
            : [],
        ),
      );
      prismaMock.leaveBalance.findUnique.mockResolvedValue({
        annualHalfDays: 50,
        carryoverHalfDays: 20,
      });

      const balance = await service.getMyBalance('agent-1');

      expect(balance.annual.carryoverDays).toBe(6.5);
      vi.useRealTimers();
    });

    it('recalculer deux fois le report ne crédite pas deux fois le solde', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-01T12:00:00.000Z'));
      mockBalanceReads();
      let storedCarryover = 0;
      prismaMock.leaveBalance.upsert.mockImplementation(async (args: any) => {
        storedCarryover =
          args.update.carryoverHalfDays ?? args.create.carryoverHalfDays;
        return {
          annualHalfDays: 50,
          carryoverHalfDays: storedCarryover,
          exceptionalHalfDays: 20,
        };
      });

      await service.getMyBalance('agent-1');
      await service.getMyBalance('agent-1');

      expect(storedCarryover).toBe(20);
      expect(prismaMock.leaveBalance.upsert).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ update: { carryoverHalfDays: 20 } }),
      );
      vi.useRealTimers();
    });

    it('utilise le report avant les droits annuels pour les congés éligibles', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-01T12:00:00.000Z'));
      prismaMock.leaveRequest.findFirst.mockResolvedValue(null);
      prismaMock.leaveBalance.findUnique.mockResolvedValue({
        annualHalfDays: 2,
        carryoverHalfDays: 2,
      });
      prismaMock.leaveBalance.upsert.mockResolvedValue({
        annualHalfDays: 2,
        carryoverHalfDays: 2,
        exceptionalHalfDays: 20,
      });
      prismaMock.leaveRequest.findMany.mockImplementation((args: any) =>
        Promise.resolve(
          args.where.startDate.gte.toISOString().startsWith('2025-01-01')
            ? []
            : [{
                totalHalfDays: 2,
                startDate: new Date('2026-04-06T00:00:00.000Z'),
                endDate: new Date('2026-04-06T00:00:00.000Z'),
                startPeriod: 'MORNING',
                endPeriod: 'AFTERNOON',
              }],
        ),
      );
      prismaMock.leaveRequest.create.mockResolvedValue({ id: 'new-request' });

      await expect(
        service.create(
          {
            type: 'ANNUAL',
            startDate: '2026-01-15',
            endDate: '2026-01-15',
            startPeriod: 'MORNING',
            endPeriod: 'AFTERNOON',
          } as CreateCongeDto,
          { userId: 'agent-1', role: 'AGENT' },
        ),
      ).resolves.toEqual({ id: 'new-request' });

      vi.useRealTimers();
    });

    it('expire le solde reporté à partir du 1er avril', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-04-01T00:00:00.000Z'));
      mockBalanceReads();

      const balance = await service.getMyBalance('agent-1');

      expect(balance.annual.carryoverDays).toBe(10);
      expect(balance.annual.carryoverRemainingDays).toBe(0);
      vi.useRealTimers();
    });
  });


  const prismaMock = {
    leaveRequest: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    leaveBalance: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    user: {
      findMany: vi.fn(),
    },
    service: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock.leaveRequest.findMany.mockResolvedValue([]);
    prismaMock.leaveBalance.findUnique.mockResolvedValue(null);
    prismaMock.leaveBalance.upsert.mockImplementation(async (args: any) => ({
      annualHalfDays: args.create?.annualHalfDays ?? 50,
      carryoverHalfDays:
        args.update?.carryoverHalfDays ?? args.create?.carryoverHalfDays ?? 0,
      exceptionalHalfDays: 20,
    }));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CongesService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = module.get<CongesService>(CongesService);
  });

  it('devrait être correctement initialisé', () => {
    expect(service).toBeDefined();
  });
});

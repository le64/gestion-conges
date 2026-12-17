import { Test, TestingModule } from '@nestjs/testing';
import { CongesController } from './conges.controller.js';
import { CongesService } from './conges.service.js';
import { vi } from 'vitest';

describe('CongesController', () => {
  let controller: CongesController;

  const congesServiceMock = {
    create: vi.fn(),
    findMyRequests: vi.fn(),
    decideByChief: vi.fn(),
    decideByHR: vi.fn(),
    cancelRequest: vi.fn(),
    interruptRequest: vi.fn(),
    getServicePlanning: vi.fn(),
    getMyBalance: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CongesController],
      providers: [
        {
          provide: CongesService,
          useValue: congesServiceMock,
        },
      ],
    }).compile();

    controller = module.get<CongesController>(CongesController);
  });

  it('devrait être correctement initialisé', () => {
    expect(controller).toBeDefined();
  });
});
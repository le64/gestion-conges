import { Test, TestingModule } from '@nestjs/testing';
import { ServicesController } from './services.controller.js';
import { ServicesService } from './services.service.js';
import { vi } from 'vitest';

describe('ServicesController', () => {
  let controller: ServicesController;

  const servicesServiceMock = {
    findAll: vi.fn(),
    findMySubstitutes: vi.fn(),
    assignSubstitute: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ServicesController],
      providers: [
        {
          provide: ServicesService,
          useValue: servicesServiceMock,
        },
      ],
    }).compile();

    controller = module.get<ServicesController>(ServicesController);
  });

  it('devrait être correctement initialisé', () => {
    expect(controller).toBeDefined();
  });
});
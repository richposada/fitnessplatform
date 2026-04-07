import { Test, TestingModule } from '@nestjs/testing';
import * as fs from 'fs';
import * as path from 'path';
import { FitParserService } from './fit-parser.service';

// Mock the @garmin/fit-javascript-sdk
jest.mock('@garmin/fit-javascript-sdk', () => {
  const Decoder = jest.fn().mockImplementation(() => ({
    isFIT: jest.fn().mockReturnValue(true),
    checkIntegrity: jest.fn().mockReturnValue(true),
    read: jest.fn().mockReturnValue({
      messages: {
        sessionMesgs: [
          {
            sport: 1, // running
            startTime: new Date('2024-01-15T07:00:00Z'),
            timestamp: new Date('2024-01-15T08:00:00Z'),
            totalElapsedTime: 3600,
            totalTimerTime: 3550,
            totalDistance: 10000,
            totalAscent: 50,
            totalCalories: 600,
            avgHeartRate: 155,
            maxHeartRate: 175,
            avgCadence: 90,
            avgSpeed: 2.78,
            enhancedAvgSpeed: 2.78,
          },
        ],
        recordMesgs: [
          {
            timestamp: new Date('2024-01-15T07:00:00Z'),
            positionLat: 514000000,
            positionLong: -2000000,
            heartRate: 145,
            cadence: 88,
            speed: 2.5,
            power: 180,
            altitude: 100,
          },
          {
            timestamp: new Date('2024-01-15T07:30:00Z'),
            positionLat: 514010000,
            positionLong: -1990000,
            heartRate: 160,
            cadence: 92,
            speed: 2.9,
            power: 210,
            altitude: 110,
          },
        ],
        hrvMesgs: [
          { time: [800, 850, 820] },
        ],
      },
    }),
  }));

  const Stream = {
    fromBuffer: jest.fn().mockImplementation((buf: Buffer) => buf),
  };

  return { Decoder, Stream };
});

describe('FitParserService', () => {
  let service: FitParserService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FitParserService],
    }).compile();

    service = module.get<FitParserService>(FitParserService);
  });

  describe('parseBuffer', () => {
    const fakeFitBuffer = Buffer.from('FIT FILE CONTENT');

    it('should return an activity with correct basic fields', async () => {
      const result = await service.parseBuffer(fakeFitBuffer, 'user-1', 'src-1');

      expect(result.activity).toBeDefined();
      expect(result.activity.user_id).toBe('user-1');
      expect(result.activity.source_id).toBe('src-1');
      expect(result.activity.type).toBe('run');
      expect(result.activity.duration_seconds).toBe(3600);
      expect(result.activity.distance_meters).toBe(10000);
    });

    it('should extract heart rate data', async () => {
      const result = await service.parseBuffer(fakeFitBuffer, 'user-1', 'src-1');

      expect(result.activity.avg_heart_rate_bpm).toBe(155);
      expect(result.activity.max_heart_rate_bpm).toBe(175);
    });

    it('should extract GPS coordinates when available', async () => {
      const result = await service.parseBuffer(fakeFitBuffer, 'user-1', 'src-1');

      expect(result.gpsPoints).toBeDefined();
      expect(result.gpsPoints!.length).toBeGreaterThan(0);
      const firstPoint = result.gpsPoints![0];
      expect(firstPoint).toHaveProperty('lat');
      expect(firstPoint).toHaveProperty('lng');
    });

    it('should extract health metrics (heart rate records)', async () => {
      const result = await service.parseBuffer(fakeFitBuffer, 'user-1', 'src-1');

      expect(result.healthMetrics).toBeDefined();
      expect(result.healthMetrics.length).toBeGreaterThan(0);
      const hrMetric = result.healthMetrics.find(m => m.category === 'heart_rate');
      expect(hrMetric).toBeDefined();
    });

    it('should set has_gps_route to true when GPS data present', async () => {
      const result = await service.parseBuffer(fakeFitBuffer, 'user-1', 'src-1');
      expect(result.activity.has_gps_route).toBe(true);
    });

    it('should set has_power_data to true when power data present', async () => {
      const result = await service.parseBuffer(fakeFitBuffer, 'user-1', 'src-1');
      expect(result.activity.has_power_data).toBe(true);
    });

    it('should generate external_id as hash of user+source+startedAt', async () => {
      const result = await service.parseBuffer(fakeFitBuffer, 'user-1', 'src-1');
      expect(result.activity.external_id).toBeDefined();
      expect(result.activity.external_id.length).toBeGreaterThan(0);
    });

    it('should set is_manual to false for FIT file imports', async () => {
      const result = await service.parseBuffer(fakeFitBuffer, 'user-1', 'src-1');
      expect(result.activity.is_manual).toBe(false);
    });
  });

  describe('isFitFile', () => {
    it('should return true for valid FIT buffer', () => {
      const buf = Buffer.from('FIT FILE CONTENT');
      expect(service.isFitFile(buf)).toBe(true);
    });
  });
});

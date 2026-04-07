import { TssComputationService } from './tss-computation.service';

describe('TssComputationService', () => {
  let service: TssComputationService;

  beforeEach(() => {
    service = new TssComputationService();
  });

  // ---------------------------------------------------------------------------
  // computeHrTss
  // ---------------------------------------------------------------------------

  describe('computeHrTss', () => {
    it('should compute hrTSS correctly with known values', () => {
      // 60-min ride, avgHr=150, restHr=60, maxHr=200
      // hrTSS = (60 * 150 * (150-60)) / ((200-60) * 60) * 100
      //       = (60 * 150 * 90) / (140 * 60) * 100
      //       = 810000 / 8400 * 100 ≈ 964.29 -- wait, spec uses durationSecs not min
      // Spec: hrTSS formula in research.md uses Duration(min) so for durationSecs=3600:
      // durationMin=60, numerator=60*150*90=810000, denominator=(200-60)*60=8400
      // hrTSS = 810000/8400*100 = 96.43 (using *100 outside the fraction)
      // Re-reading: hrTSS = (durationMin * avgHr * (avgHr-restHr)) / ((maxHr-restHr)*60) * 100
      const result = service.computeHrTss({
        durationSecs: 3600,
        avgHr: 150,
        restHr: 60,
        maxHr: 200,
      });
      expect(result).toBeCloseTo(96.43, 1);
    });

    it('should return 0 for zero duration', () => {
      const result = service.computeHrTss({
        durationSecs: 0,
        avgHr: 150,
        restHr: 60,
        maxHr: 200,
      });
      expect(result).toBe(0);
    });

    it('should return 0 when avgHr equals restHr (no intensity)', () => {
      const result = service.computeHrTss({
        durationSecs: 3600,
        avgHr: 60,
        restHr: 60,
        maxHr: 200,
      });
      expect(result).toBe(0);
    });

    it('should throw if maxHr equals restHr (division by zero guard)', () => {
      expect(() =>
        service.computeHrTss({
          durationSecs: 3600,
          avgHr: 80,
          restHr: 60,
          maxHr: 60,
        }),
      ).toThrow();
    });

    it('should scale linearly with duration', () => {
      const base = service.computeHrTss({ durationSecs: 3600, avgHr: 150, restHr: 60, maxHr: 200 });
      const doubled = service.computeHrTss({ durationSecs: 7200, avgHr: 150, restHr: 60, maxHr: 200 });
      expect(doubled).toBeCloseTo(base * 2, 1);
    });

    it('should increase hrTSS with higher average HR', () => {
      const low = service.computeHrTss({ durationSecs: 3600, avgHr: 130, restHr: 60, maxHr: 200 });
      const high = service.computeHrTss({ durationSecs: 3600, avgHr: 170, restHr: 60, maxHr: 200 });
      expect(high).toBeGreaterThan(low);
    });
  });

  // ---------------------------------------------------------------------------
  // computePwTss
  // ---------------------------------------------------------------------------

  describe('computePwTss', () => {
    it('should compute Pw-TSS correctly with known values', () => {
      // Pw-TSS = (durationSecs * avgPower) / (ftp * 3600) * 100
      // 3600s at 200W with FTP 250W = (3600*200)/(250*3600)*100 = 200/250*100 = 80
      const result = service.computePwTss({ durationSecs: 3600, avgPower: 200, ftp: 250 });
      expect(result).toBeCloseTo(80, 1);
    });

    it('should return 100 when avgPower equals FTP for 1-hour effort', () => {
      const result = service.computePwTss({ durationSecs: 3600, avgPower: 250, ftp: 250 });
      expect(result).toBeCloseTo(100, 1);
    });

    it('should return 0 for zero duration', () => {
      const result = service.computePwTss({ durationSecs: 0, avgPower: 200, ftp: 250 });
      expect(result).toBe(0);
    });

    it('should return 0 for zero power', () => {
      const result = service.computePwTss({ durationSecs: 3600, avgPower: 0, ftp: 250 });
      expect(result).toBe(0);
    });

    it('should throw if ftp is zero (division by zero guard)', () => {
      expect(() => service.computePwTss({ durationSecs: 3600, avgPower: 200, ftp: 0 })).toThrow();
    });

    it('should scale linearly with duration', () => {
      const base = service.computePwTss({ durationSecs: 3600, avgPower: 200, ftp: 250 });
      const doubled = service.computePwTss({ durationSecs: 7200, avgPower: 200, ftp: 250 });
      expect(doubled).toBeCloseTo(base * 2, 1);
    });
  });

  // ---------------------------------------------------------------------------
  // computeActivityTss — null-power fallback to hrTSS
  // ---------------------------------------------------------------------------

  describe('computeActivityTss', () => {
    const hrParams = { durationSecs: 3600, avgHr: 150, restHr: 60, maxHr: 200 };

    it('should use power TSS when power data is available', () => {
      const pwTss = service.computePwTss({ durationSecs: 3600, avgPower: 200, ftp: 250 });
      const result = service.computeActivityTss({
        ...hrParams,
        avgPower: 200,
        ftp: 250,
        hasPowerData: true,
      });
      expect(result).toBeCloseTo(pwTss, 1);
    });

    it('should fall back to hrTSS when hasPowerData is false', () => {
      const hrTss = service.computeHrTss(hrParams);
      const result = service.computeActivityTss({
        ...hrParams,
        avgPower: null,
        ftp: null,
        hasPowerData: false,
      });
      expect(result).toBeCloseTo(hrTss, 1);
    });

    it('should fall back to hrTSS when ftp is null even if avgPower is set', () => {
      const hrTss = service.computeHrTss(hrParams);
      const result = service.computeActivityTss({
        ...hrParams,
        avgPower: 200,
        ftp: null,
        hasPowerData: true,
      });
      expect(result).toBeCloseTo(hrTss, 1);
    });

    it('should fall back to hrTSS when avgPower is null', () => {
      const hrTss = service.computeHrTss(hrParams);
      const result = service.computeActivityTss({
        ...hrParams,
        avgPower: null,
        ftp: 250,
        hasPowerData: true,
      });
      expect(result).toBeCloseTo(hrTss, 1);
    });
  });
});

import { PmcComputationService } from './pmc-computation.service';

/**
 * Exact decay factors from research.md:
 *   CTL k = e^(-1/42) ≈ 0.97551
 *   ATL k = e^(-1/7)  ≈ 0.86936
 *
 * TSB = CTL(n-1) - ATL(n-1)   ← yesterday's values, NOT today's
 */
describe('PmcComputationService', () => {
  let service: PmcComputationService;

  const CTL_K = Math.exp(-1 / 42); // ≈ 0.97551
  const ATL_K = Math.exp(-1 / 7);  // ≈ 0.86936
  const CTL_LOAD = 1 - CTL_K;      // ≈ 0.02353 (gain factor for new TSS)
  const ATL_LOAD = 1 - ATL_K;      // ≈ 0.13313

  beforeEach(() => {
    service = new PmcComputationService();
  });

  // ---------------------------------------------------------------------------
  // computeDay — single-day step
  // ---------------------------------------------------------------------------

  describe('computeDay', () => {
    it('should compute CTL/ATL/TSB correctly from zero with 100 TSS day', () => {
      const { ctl, atl, tsb } = service.computeDay({ prevCtl: 0, prevAtl: 0, tss: 100 });
      // CTL = 0 * CTL_K + 100 * CTL_LOAD = 100 * CTL_LOAD
      expect(ctl).toBeCloseTo(100 * CTL_LOAD, 4);
      // ATL = 0 * ATL_K + 100 * ATL_LOAD = 100 * ATL_LOAD
      expect(atl).toBeCloseTo(100 * ATL_LOAD, 4);
      // TSB = prevCTL - prevATL = 0 - 0 = 0
      expect(tsb).toBe(0);
    });

    it('should compute CTL/ATL correctly for a rest day (tss=0)', () => {
      const prevCtl = 60;
      const prevAtl = 80;
      const { ctl, atl, tsb } = service.computeDay({ prevCtl, prevAtl, tss: 0 });
      expect(ctl).toBeCloseTo(prevCtl * CTL_K, 4);
      expect(atl).toBeCloseTo(prevAtl * ATL_K, 4);
      // TSB uses yesterday's values
      expect(tsb).toBeCloseTo(prevCtl - prevAtl, 4);
    });

    it('should decay CTL slower than ATL on a rest day', () => {
      const { ctl, atl } = service.computeDay({ prevCtl: 100, prevAtl: 100, tss: 0 });
      expect(ctl).toBeGreaterThan(atl);
    });

    it('ATL should increase faster than CTL on a high-TSS day', () => {
      const { ctl, atl } = service.computeDay({ prevCtl: 50, prevAtl: 50, tss: 200 });
      // ATL gain factor is much larger so ATL grows faster
      expect(atl).toBeGreaterThan(ctl);
    });

    it('TSB = prevCTL - prevATL (using yesterday values, independent of today TSS)', () => {
      const prevCtl = 80;
      const prevAtl = 90;
      const { tsb: tsb1 } = service.computeDay({ prevCtl, prevAtl, tss: 50 });
      const { tsb: tsb2 } = service.computeDay({ prevCtl, prevAtl, tss: 300 });
      // TSB should be the same regardless of today's TSS
      expect(tsb1).toBeCloseTo(prevCtl - prevAtl, 4);
      expect(tsb2).toBeCloseTo(prevCtl - prevAtl, 4);
    });

    it('should return all zeros when starting from zero with zero TSS', () => {
      const { ctl, atl, tsb } = service.computeDay({ prevCtl: 0, prevAtl: 0, tss: 0 });
      expect(ctl).toBe(0);
      expect(atl).toBe(0);
      expect(tsb).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // computeChain — multi-day sequence
  // ---------------------------------------------------------------------------

  describe('computeChain', () => {
    it('should produce the correct number of daily results', () => {
      const tssSeries = Array.from({ length: 10 }, (_, i) => ({ date: `2024-01-${String(i + 1).padStart(2, '0')}`, tss: 80 }));
      const chain = service.computeChain({ initialCtl: 0, initialAtl: 0, tssSeries });
      expect(chain).toHaveLength(10);
    });

    it('CTL should converge toward daily TSS over many days', () => {
      const tss = 100;
      const tssSeries = Array.from({ length: 90 }, (_, i) => ({
        date: `2024-01-01`,
        tss,
      }));
      const chain = service.computeChain({ initialCtl: 0, initialAtl: 0, tssSeries });
      // After 90 days of constant 100 TSS, CTL should be close to 100
      const finalCtl = chain[chain.length - 1]!.ctl;
      expect(finalCtl).toBeGreaterThan(80);
      expect(finalCtl).toBeLessThanOrEqual(100);
    });

    it('should handle missing (rest) days correctly by treating them as 0 TSS', () => {
      // Provide sparse TSS with explicit 0 days
      const tssSeries = [
        { date: '2024-03-01', tss: 100 },
        { date: '2024-03-02', tss: 0 },   // rest day
        { date: '2024-03-03', tss: 100 },
      ];
      const chain = service.computeChain({ initialCtl: 0, initialAtl: 0, tssSeries });
      // Day 2 CTL should be less than day 1 CTL (decay)
      expect(chain[1]!.ctl).toBeLessThan(chain[0]!.ctl);
    });

    it('should accept initialCtl/initialAtl seeds', () => {
      const tssSeries = [{ date: '2024-01-01', tss: 0 }];
      const chain = service.computeChain({ initialCtl: 60, initialAtl: 80, tssSeries });
      expect(chain[0]!.ctl).toBeCloseTo(60 * CTL_K, 3);
      expect(chain[0]!.atl).toBeCloseTo(80 * ATL_K, 3);
    });

    it('should return empty array for empty TSS series', () => {
      const chain = service.computeChain({ initialCtl: 50, initialAtl: 50, tssSeries: [] });
      expect(chain).toHaveLength(0);
    });
  });
});

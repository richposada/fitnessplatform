import { Injectable } from '@nestjs/common';

/** Decay factors from research.md */
export const CTL_K = Math.exp(-1 / 42); // ≈ 0.97551 (42-day EWMA)
export const ATL_K = Math.exp(-1 / 7);  // ≈ 0.86936 (7-day EWMA)

export interface DayInput {
  prevCtl: number;
  prevAtl: number;
  tss: number;
}

export interface DayResult {
  ctl: number;
  atl: number;
  /** TSB = prevCTL - prevATL (yesterday's values, before today's TSS is applied) */
  tsb: number;
}

export interface TssDayPoint {
  date: string;
  tss: number;
}

export interface ChainInput {
  initialCtl: number;
  initialAtl: number;
  tssSeries: TssDayPoint[];
}

export interface ChainResult extends DayResult {
  date: string;
  dailyTss: number;
}

@Injectable()
export class PmcComputationService {
  /**
   * Compute a single day's CTL, ATL, and TSB.
   *
   * EWMA formulas (continuous-decay form from research.md):
   *   CTL_today = CTL_yesterday × e^(-1/42) + TSS_today × (1 - e^(-1/42))
   *   ATL_today = ATL_yesterday × e^(-1/7)  + TSS_today × (1 - e^(-1/7))
   *   TSB        = CTL_yesterday - ATL_yesterday
   */
  computeDay(params: DayInput): DayResult {
    const { prevCtl, prevAtl, tss } = params;

    const tsb = prevCtl - prevAtl;
    const ctl = prevCtl * CTL_K + tss * (1 - CTL_K);
    const atl = prevAtl * ATL_K + tss * (1 - ATL_K);

    return { ctl, atl, tsb };
  }

  /**
   * Compute the full CTL/ATL/TSB chain over a series of daily TSS values.
   * Returns one result per input day in order.
   */
  computeChain(params: ChainInput): ChainResult[] {
    const { tssSeries } = params;

    if (tssSeries.length === 0) return [];

    const results: ChainResult[] = [];
    let prevCtl = params.initialCtl;
    let prevAtl = params.initialAtl;

    for (const point of tssSeries) {
      const { ctl, atl, tsb } = this.computeDay({ prevCtl, prevAtl, tss: point.tss });
      results.push({ date: point.date, dailyTss: point.tss, ctl, atl, tsb });
      prevCtl = ctl;
      prevAtl = atl;
    }

    return results;
  }
}

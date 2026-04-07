import { Injectable } from '@nestjs/common';

export interface HrTssParams {
  durationSecs: number;
  avgHr: number;
  restHr: number;
  maxHr: number;
}

export interface PwTssParams {
  durationSecs: number;
  avgPower: number;
  ftp: number;
}

export interface ActivityTssParams extends HrTssParams {
  avgPower: number | null;
  ftp: number | null;
  hasPowerData: boolean;
}

@Injectable()
export class TssComputationService {
  /**
   * Heart-rate-based TSS (hrTSS):
   *   hrTSS = (durationMin * avgHr * (avgHr - restHr)) / ((maxHr - restHr) * 60) * 100
   */
  computeHrTss(params: HrTssParams): number {
    const { durationSecs, avgHr, restHr, maxHr } = params;

    if (maxHr === restHr) {
      throw new Error('maxHr must be greater than restHr to avoid division by zero');
    }

    if (durationSecs === 0) return 0;

    const durationMin = durationSecs / 60;
    const numerator = durationMin * avgHr * (avgHr - restHr);
    const denominator = (maxHr - restHr) * 60;

    return (numerator / denominator) * 100;
  }

  /**
   * Power-based TSS (Pw-TSS):
   *   Pw-TSS = (durationSecs * avgPower) / (ftp * 3600) * 100
   */
  computePwTss(params: PwTssParams): number {
    const { durationSecs, avgPower, ftp } = params;

    if (ftp === 0) {
      throw new Error('FTP must be greater than zero to avoid division by zero');
    }

    if (durationSecs === 0 || avgPower === 0) return 0;

    return (durationSecs * avgPower) / (ftp * 3600) * 100;
  }

  /**
   * Compute activity TSS, using power TSS when available, falling back to hrTSS.
   * Falls back to hrTSS if:
   *   - hasPowerData is false, OR
   *   - avgPower is null, OR
   *   - ftp is null
   */
  computeActivityTss(params: ActivityTssParams): number {
    const { hasPowerData, avgPower, ftp } = params;

    if (hasPowerData && avgPower !== null && ftp !== null) {
      return this.computePwTss({
        durationSecs: params.durationSecs,
        avgPower,
        ftp,
      });
    }

    return this.computeHrTss({
      durationSecs: params.durationSecs,
      avgHr: params.avgHr,
      restHr: params.restHr,
      maxHr: params.maxHr,
    });
  }
}

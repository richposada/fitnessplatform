import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { PmcDailyEntity } from './entities/pmc-daily.entity';
import { HealthMetricEntity } from '../health-metrics/entities/health-metric.entity';
import { MetricCategory, TrendPeriod, AggregationLevel } from './dto/analytics.dto';

const PERIOD_DAYS: Record<TrendPeriod, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '365d': 365,
};

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(PmcDailyEntity)
    private readonly pmcRepo: Repository<PmcDailyEntity>,
    @InjectRepository(HealthMetricEntity)
    private readonly metricsRepo: Repository<HealthMetricEntity>,
  ) {}

  async getTrends(userId: string, category: MetricCategory, period: TrendPeriod) {
    const days = PERIOD_DAYS[period];
    const from = new Date();
    from.setDate(from.getDate() - days);

    const rows = await this.metricsRepo
      .createQueryBuilder('m')
      .select(`DATE(m.time)`, 'date')
      .addSelect(`AVG(m.value)`, 'avg_value')
      .addSelect(`MAX(m.value)`, 'max_value')
      .addSelect(`MIN(m.value)`, 'min_value')
      .addSelect(`SUM(m.value)`, 'sum_value')
      .addSelect(`COUNT(*)`, 'count')
      .where('m.user_id = :userId', { userId })
      .andWhere('m.category = :category', { category })
      .andWhere('m.time >= :from', { from: from.toISOString() })
      .groupBy(`DATE(m.time)`)
      .orderBy(`DATE(m.time)`, 'ASC')
      .getRawMany();

    return {
      category,
      period,
      data: rows.map((r) => ({
        date: r.date,
        avg: parseFloat(r.avg_value ?? '0'),
        max: parseFloat(r.max_value ?? '0'),
        min: parseFloat(r.min_value ?? '0'),
        sum: parseFloat(r.sum_value ?? '0'),
        count: parseInt(r.count, 10),
      })),
    };
  }

  async getPmc(userId: string, days = 90) {
    const from = new Date();
    from.setDate(from.getDate() - days);
    const fromStr = from.toISOString().slice(0, 10);

    const rows = await this.pmcRepo
      .createQueryBuilder('p')
      .where('p.userId = :userId', { userId })
      .andWhere('p.date >= :from', { from: fromStr })
      .orderBy('p.date', 'ASC')
      .getMany();

    // Latest row is today's CTL/ATL/TSB
    const latest = rows[rows.length - 1];

    return {
      ctl: latest?.ctl ?? 0,
      atl: latest?.atl ?? 0,
      tsb: latest?.tsb ?? 0,
      dailyTssHistory: rows.map((r) => ({
        date: r.date,
        dailyTss: r.dailyTss,
        ctl: r.ctl,
        atl: r.atl,
        tsb: r.tsb,
      })),
    };
  }

  async getMetricsRange(
    userId: string,
    category: MetricCategory,
    from: string,
    to: string,
    aggregation: AggregationLevel = 'raw',
  ) {
    const fromDate = new Date(from);
    const toDate = new Date(to);
    toDate.setHours(23, 59, 59, 999);

    if (aggregation === 'raw') {
      const rows = await this.metricsRepo.find({
        where: {
          userId,
          category,
          time: Between(fromDate, toDate) as any,
        },
        order: { time: 'ASC' },
      });
      return rows.map((r) => ({ time: r.time, value: r.value, unit: r.unit }));
    }

    const truncFn = aggregation === 'weekly' ? 'week' : 'day';

    const rows = await this.metricsRepo
      .createQueryBuilder('m')
      .select(`DATE_TRUNC('${truncFn}', m.time)`, 'bucket')
      .addSelect(`AVG(m.value)`, 'avg_value')
      .addSelect(`SUM(m.value)`, 'sum_value')
      .addSelect(`MAX(m.value)`, 'max_value')
      .addSelect(`MIN(m.value)`, 'min_value')
      .addSelect(`COUNT(*)`, 'count')
      .where('m.user_id = :userId', { userId })
      .andWhere('m.category = :category', { category })
      .andWhere('m.time BETWEEN :from AND :to', { from: fromDate.toISOString(), to: toDate.toISOString() })
      .groupBy(`DATE_TRUNC('${truncFn}', m.time)`)
      .orderBy(`DATE_TRUNC('${truncFn}', m.time)`, 'ASC')
      .getRawMany();

    return rows.map((r) => ({
      bucket: r.bucket,
      avg: parseFloat(r.avg_value ?? '0'),
      sum: parseFloat(r.sum_value ?? '0'),
      max: parseFloat(r.max_value ?? '0'),
      min: parseFloat(r.min_value ?? '0'),
      count: parseInt(r.count, 10),
    }));
  }
}

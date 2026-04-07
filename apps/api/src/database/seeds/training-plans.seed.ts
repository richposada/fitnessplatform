import { DataSource } from 'typeorm';

interface PlanSeed {
  name: string;
  description: string;
  sport_type: string;
  fitness_level: string;
  goal: string;
  duration_weeks: number;
  weekly_hours_avg: number;
  workouts: WorkoutSeed[];
}

interface WorkoutSeed {
  day_offset: number;
  name: string;
  description: string;
  workout_type: string;
  target_duration_minutes?: number;
  target_distance_meters?: number;
  target_intensity_zone?: number;
}

const PLANS: PlanSeed[] = [
  {
    name: 'Couch to 5K — Beginner Run',
    description: 'A 9-week walk/run program to get beginners running 5K continuously.',
    sport_type: 'run',
    fitness_level: 'beginner',
    goal: '5K completion',
    duration_weeks: 9,
    weekly_hours_avg: 1.5,
    workouts: [
      { day_offset: 0,  name: 'W1D1 Walk/Run',  description: '60s run, 90s walk × 8', workout_type: 'run', target_duration_minutes: 20, target_intensity_zone: 2 },
      { day_offset: 2,  name: 'W1D2 Walk/Run',  description: '60s run, 90s walk × 8', workout_type: 'run', target_duration_minutes: 20, target_intensity_zone: 2 },
      { day_offset: 4,  name: 'W1D3 Walk/Run',  description: '60s run, 90s walk × 8', workout_type: 'run', target_duration_minutes: 20, target_intensity_zone: 2 },
      { day_offset: 7,  name: 'W2D1 Walk/Run',  description: '90s run, 2m walk × 6', workout_type: 'run', target_duration_minutes: 20, target_intensity_zone: 2 },
      { day_offset: 9,  name: 'W2D2 Walk/Run',  description: '90s run, 2m walk × 6', workout_type: 'run', target_duration_minutes: 20, target_intensity_zone: 2 },
      { day_offset: 11, name: 'W2D3 Walk/Run',  description: '90s run, 2m walk × 6', workout_type: 'run', target_duration_minutes: 20, target_intensity_zone: 2 },
      { day_offset: 14, name: 'W3D1 Run Set',   description: '90s, 3m, 90s, 3m run blocks', workout_type: 'run', target_duration_minutes: 20, target_intensity_zone: 2 },
      { day_offset: 16, name: 'W3D2 Run Set',   description: '90s, 3m, 90s, 3m run blocks', workout_type: 'run', target_duration_minutes: 20, target_intensity_zone: 2 },
      { day_offset: 18, name: 'W3D3 Run Set',   description: '90s, 3m, 90s, 3m run blocks', workout_type: 'run', target_duration_minutes: 20, target_intensity_zone: 2 },
      { day_offset: 56, name: 'W9 Race Day',    description: 'Run 5K!', workout_type: 'run', target_duration_minutes: 40, target_distance_meters: 5000, target_intensity_zone: 3 },
    ],
  },
  {
    name: '10-Week Intermediate Cycling Base',
    description: 'Build aerobic cycling base over 10 weeks with progressive volume.',
    sport_type: 'cycle',
    fitness_level: 'intermediate',
    goal: 'Base fitness',
    duration_weeks: 10,
    weekly_hours_avg: 6.0,
    workouts: [
      { day_offset: 0,  name: 'Easy Spin',     description: '60 min easy endurance ride', workout_type: 'ride', target_duration_minutes: 60, target_intensity_zone: 2 },
      { day_offset: 2,  name: 'Tempo Ride',    description: '45 min with 2×15m tempo blocks', workout_type: 'ride', target_duration_minutes: 45, target_intensity_zone: 3 },
      { day_offset: 4,  name: 'Recovery Ride', description: '30 min recovery spin', workout_type: 'ride', target_duration_minutes: 30, target_intensity_zone: 1 },
      { day_offset: 6,  name: 'Long Ride',     description: '90 min long steady-state', workout_type: 'ride', target_duration_minutes: 90, target_intensity_zone: 2 },
      { day_offset: 9,  name: 'Intervals',     description: '4×8m FTP intervals with 4m rest', workout_type: 'ride', target_duration_minutes: 60, target_intensity_zone: 4 },
      { day_offset: 62, name: 'Week 10 Long',  description: '3h long ride — capstone', workout_type: 'ride', target_duration_minutes: 180, target_intensity_zone: 2 },
    ],
  },
  {
    name: '12-Week Marathon Training',
    description: 'Intermediate marathon plan focusing on long run progression and tempo work.',
    sport_type: 'run',
    fitness_level: 'intermediate',
    goal: 'Marathon finish',
    duration_weeks: 12,
    weekly_hours_avg: 7.0,
    workouts: [
      { day_offset: 0,   name: 'Easy Run',       description: '45 min easy pace', workout_type: 'run', target_duration_minutes: 45, target_intensity_zone: 2 },
      { day_offset: 2,   name: 'Tempo Run',      description: '30 min with 20m tempo', workout_type: 'run', target_duration_minutes: 50, target_intensity_zone: 3 },
      { day_offset: 4,   name: 'Recovery Run',   description: '30 min easy recovery', workout_type: 'run', target_duration_minutes: 30, target_intensity_zone: 1 },
      { day_offset: 6,   name: 'Long Run W1',    description: '1h 30m long run', workout_type: 'run', target_duration_minutes: 90, target_intensity_zone: 2, target_distance_meters: 16000 },
      { day_offset: 79,  name: 'Race Simulation', description: '20-mile long run', workout_type: 'run', target_duration_minutes: 200, target_distance_meters: 32000 },
      { day_offset: 83,  name: 'Race Day',        description: 'Marathon race day!', workout_type: 'run', target_duration_minutes: 240, target_distance_meters: 42195 },
    ],
  },
  {
    name: '8-Week Beginner Strength',
    description: 'Full-body strength training 3×/week for absolute beginners.',
    sport_type: 'strength',
    fitness_level: 'beginner',
    goal: 'General strength',
    duration_weeks: 8,
    weekly_hours_avg: 2.5,
    workouts: [
      { day_offset: 0,  name: 'Full Body A',  description: 'Squat, push-up, row, plank', workout_type: 'strength', target_duration_minutes: 30, target_intensity_zone: 2 },
      { day_offset: 2,  name: 'Full Body B',  description: 'Deadlift, press, lunge, core', workout_type: 'strength', target_duration_minutes: 30, target_intensity_zone: 2 },
      { day_offset: 4,  name: 'Full Body A',  description: 'Squat, push-up, row, plank', workout_type: 'strength', target_duration_minutes: 35, target_intensity_zone: 2 },
      { day_offset: 49, name: 'Week 8 Peak',  description: 'Max effort full body test', workout_type: 'strength', target_duration_minutes: 45, target_intensity_zone: 4 },
    ],
  },
  {
    name: '16-Week Sprint Triathlon',
    description: 'Build swim, bike, and run fitness to complete your first sprint triathlon.',
    sport_type: 'triathlon',
    fitness_level: 'intermediate',
    goal: 'Sprint triathlon finish',
    duration_weeks: 16,
    weekly_hours_avg: 8.0,
    workouts: [
      { day_offset: 0,  name: 'Swim Drills',   description: '1500m technique focus', workout_type: 'swim', target_duration_minutes: 45, target_intensity_zone: 2, target_distance_meters: 1500 },
      { day_offset: 1,  name: 'Bike Base',     description: '60 min easy cycling', workout_type: 'ride', target_duration_minutes: 60, target_intensity_zone: 2 },
      { day_offset: 3,  name: 'Run Easy',      description: '40 min easy run', workout_type: 'run', target_duration_minutes: 40, target_intensity_zone: 2 },
      { day_offset: 5,  name: 'Brick W1',      description: '45 min bike + 10 min run', workout_type: 'ride', target_duration_minutes: 55, target_intensity_zone: 3 },
      { day_offset: 109, name: 'Race Week Swim', description: 'Easy 750m swim', workout_type: 'swim', target_duration_minutes: 25, target_distance_meters: 750 },
      { day_offset: 110, name: 'Short Brick',   description: '20 min bike + 10 min run shakeout', workout_type: 'ride', target_duration_minutes: 30, target_intensity_zone: 2 },
      { day_offset: 112, name: 'Race Day',      description: 'Sprint triathlon: 750m/20km/5km', workout_type: 'ride', target_duration_minutes: 75 },
    ],
  },
  {
    name: '4-Week General Fitness',
    description: 'A short mixed-mode fitness boost. Run, strength, and active recovery each week.',
    sport_type: 'multi',
    fitness_level: 'beginner',
    goal: 'General fitness',
    duration_weeks: 4,
    weekly_hours_avg: 3.0,
    workouts: [
      { day_offset: 0,  name: 'Jog/Walk',       description: '30 min easy jog/walk', workout_type: 'run', target_duration_minutes: 30, target_intensity_zone: 2 },
      { day_offset: 1,  name: 'Strength',        description: '25 min bodyweight circuit', workout_type: 'strength', target_duration_minutes: 25, target_intensity_zone: 2 },
      { day_offset: 3,  name: 'Brisk Walk',      description: '45 min brisk walk', workout_type: 'walk', target_duration_minutes: 45, target_intensity_zone: 1 },
      { day_offset: 4,  name: 'Core + Stretch',  description: '20 min core and mobility', workout_type: 'strength', target_duration_minutes: 20, target_intensity_zone: 1 },
      { day_offset: 6,  name: 'Weekend Run',     description: '35 min easy run', workout_type: 'run', target_duration_minutes: 35, target_intensity_zone: 2 },
      { day_offset: 7,  name: 'Rest / Yoga',     description: 'Optional 20 min yoga flow', workout_type: 'yoga', target_duration_minutes: 20, target_intensity_zone: 1 },
      { day_offset: 21, name: 'Week 4 Long',     description: '60 min mixed workout — celebrate!', workout_type: 'run', target_duration_minutes: 60, target_intensity_zone: 2 },
    ],
  },
];

export async function seedTrainingPlans(dataSource: DataSource): Promise<void> {
  const existing = await dataSource.query<{ count: string }[]>(
    `SELECT COUNT(*) FROM training_plans WHERE is_library = true`,
  );
  if (parseInt(existing[0].count, 10) > 0) {
    return; // already seeded
  }

  for (const plan of PLANS) {
    const [planRow] = await dataSource.query<{ id: string }[]>(
      `INSERT INTO training_plans (name, description, sport_type, fitness_level, goal, duration_weeks, weekly_hours_avg, is_library, is_archived)
       VALUES ($1,$2,$3,$4,$5,$6,$7,true,false) RETURNING id`,
      [plan.name, plan.description, plan.sport_type, plan.fitness_level, plan.goal, plan.duration_weeks, plan.weekly_hours_avg],
    );

    for (const w of plan.workouts) {
      await dataSource.query(
        `INSERT INTO planned_workouts
           (plan_id, day_offset, name, description, workout_type, target_duration_minutes, target_distance_meters, target_intensity_zone)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [planRow.id, w.day_offset, w.name, w.description, w.workout_type,
          w.target_duration_minutes ?? null, w.target_distance_meters ?? null, w.target_intensity_zone ?? null],
      );
    }
  }
}

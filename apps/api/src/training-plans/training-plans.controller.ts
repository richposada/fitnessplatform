import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { TrainingPlansService } from './training-plans.service';
import { GetPlansQueryDto } from './dto/training-plans.dto';

@ApiTags('plans')
@UseGuards(JwtAuthGuard)
@Controller('plans')
export class TrainingPlansController {
  constructor(private readonly plansService: TrainingPlansService) {}

  @Get()
  @ApiOperation({ summary: 'List training plan library with optional filters' })
  findAll(
    @CurrentUser() _user: { id: string },
    @Query() query: GetPlansQueryDto,
  ) {
    return this.plansService.findAllPlans(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single training plan with its workouts' })
  findOne(
    @CurrentUser() _user: { id: string },
    @Param('id') id: string,
  ) {
    return this.plansService.findPlanById(id);
  }
}

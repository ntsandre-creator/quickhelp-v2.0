import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { JwtGuard } from '../../guards/jwt.guard';
import { CurrentUser } from '../../decorators/current-user.decorator';

@Controller('api/tasks')
export class TasksController {
  constructor(private tasksService: TasksService) {}

  @Get()
  @UseGuards(JwtGuard)
  async getTasks(
    @CurrentUser() user: any,
    @Query('limit') limit: number = 50,
    @Query('offset') offset: number = 0
  ) {
    return this.tasksService.getTasks(limit, offset);
  }

  @Post()
  @UseGuards(JwtGuard)
  async createTask(@CurrentUser() user: any, @Body() taskData: any) {
    return this.tasksService.createTask(user.id, taskData);
  }

  @Get(':id')
  @UseGuards(JwtGuard)
  async getTaskById(@Body('id') id: string) {
    return this.tasksService.getTaskById(id);
  }
}

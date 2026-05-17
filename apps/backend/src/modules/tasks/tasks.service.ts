import { Injectable } from '@nestjs/common';

@Injectable()
export class TasksService {
  async getTasks(limit: number, offset: number): Promise<any[]> {
    // Mock implementation
    return [
      {
        id: 'task1',
        title: 'Build a website',
        description: 'Create a responsive website for a startup',
        status: 'open',
        createdBy: 'Alice',
        budget: 500,
        createdAt: new Date(Date.now() - 86400000),
      },
      {
        id: 'task2',
        title: 'Mobile app design',
        description: 'Design UI/UX for iOS app',
        status: 'in_progress',
        createdBy: 'Bob',
        budget: 1000,
        createdAt: new Date(Date.now() - 172800000),
      },
    ];
  }

  async createTask(userId: string, taskData: any): Promise<any> {
    // Mock implementation
    return {
      id: 'task_' + Date.now(),
      title: taskData.title,
      description: taskData.description,
      status: 'open',
      createdBy: userId,
      budget: taskData.budget,
      createdAt: new Date(),
    };
  }

  async getTaskById(taskId: string): Promise<any> {
    // Mock implementation
    return {
      id: taskId,
      title: 'Mock task',
      description: 'Mock description',
      status: 'open',
      budget: 500,
      createdAt: new Date(),
    };
  }
}

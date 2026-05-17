import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { JwtGuard } from '../../guards/jwt.guard';
import { CurrentUser } from '../../decorators/current-user.decorator';

@Controller('api/messages')
export class MessagesController {
  constructor(private messagesService: MessagesService) {}

  @Get()
  @UseGuards(JwtGuard)
  async getMessages(
    @CurrentUser() user: any,
    @Query('limit') limit: number = 50,
    @Query('offset') offset: number = 0
  ) {
    return this.messagesService.getMessages(user.id, limit, offset);
  }

  @Post()
  @UseGuards(JwtGuard)
  async sendMessage(@CurrentUser() user: any, @Body() messageData: any) {
    return this.messagesService.sendMessage(user.id, messageData);
  }

  @Get(':id')
  @UseGuards(JwtGuard)
  async getMessageById(@Body('id') id: string) {
    return this.messagesService.getMessageById(id);
  }
}

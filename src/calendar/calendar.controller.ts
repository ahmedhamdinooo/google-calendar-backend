import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
  Query,
} from '@nestjs/common';
import { CalendarService } from './calendar.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PaginationDto } from 'src/common/pagination/pagination.dto';

@Controller('calendar')
@UseGuards(JwtAuthGuard)
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Post()
  create(@Body() dto: CreateEventDto, @Req() req) {
    return this.calendarService.create(dto, req.user);
  }

  @Get()
  findAll(@Req() req, @Query() paginationDto: PaginationDto) {
    return this.calendarService.findAllByUser(req.user.id, paginationDto);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req) {
    return this.calendarService.findOne(id, req.user.id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateEventDto, @Req() req) {
    return this.calendarService.update(id, dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req) {
    return this.calendarService.remove(id, req.user);
  }

  @Post('sync')
  sync(@Req() req) {
    return this.calendarService.syncFromGoogle(req.user.id);
  }
}

import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { RateLimiterService } from './cache/rate-limiter.service';
import { AccessScopeService } from './common/access-scope.service';
import {
  GlobalExceptionFilter,
  RequestContextMiddleware,
  ResponseEnvelopeInterceptor
} from './common/http-envelope';
import { DatabaseService } from './database/database.service';
import { AcademicController } from './modules/academic.controller';
import { AcademicService } from './modules/academic.service';
import { AdmissionsController } from './modules/admissions/admissions.controller';
import { AdmissionsService } from './modules/admissions/admissions.service';
import { AuditController } from './modules/audit/audit.controller';
import { AuditService } from './modules/audit/audit.service';
import { AuthController } from './modules/auth/auth.controller';
import { AuthGuard } from './modules/auth/auth.guard';
import { AuthService } from './modules/auth/auth.service';
import { ClassesController } from './modules/classes/classes.controller';
import { ClassesService } from './modules/classes/classes.service';
import { CommunicationController } from './modules/communication.controller';
import { CommunicationGateway } from './modules/communication.gateway';
import { CommunicationService } from './modules/communication.service';
import { DashboardReportsController } from './modules/dashboard-reports.controller';
import { DashboardReportsService } from './modules/dashboard-reports.service';
import { DemoController } from './modules/demo/demo.controller';
import { SeedService } from './modules/demo/seed.service';
import { ExaminationsController } from './modules/examinations.controller';
import { ExaminationsService } from './modules/examinations.service';
import { FilesController } from './modules/files.controller';
import { FilesService } from './modules/files.service';
import { FinanceController } from './modules/finance.controller';
import { FinanceService } from './modules/finance.service';
import { GovernanceController } from './modules/governance.controller';
import { GovernanceService } from './modules/governance.service';
import { HealthController } from './modules/health/health.controller';
import { NotificationsController } from './modules/notifications.controller';
import { NotificationsService } from './modules/notifications.service';
import { SettingsController } from './modules/settings/settings.controller';
import { SettingsService } from './modules/settings/settings.service';
import { StaffController } from './modules/staff/staff.controller';
import { StaffService } from './modules/staff/staff.service';
import { StudentsController } from './modules/students/students.controller';
import { StudentsService } from './modules/students/students.service';
import { TimetableController } from './modules/timetable.controller';
import { TimetableService } from './modules/timetable.service';
import { UsersController } from './modules/users/users.controller';
import { UsersService } from './modules/users/users.service';

@Module({
  controllers: [
    HealthController,
    AuthController,
    DemoController,
    AuditController,
    SettingsController,
    UsersController,
    StudentsController,
    StaffController,
    AdmissionsController,
    ClassesController,
    TimetableController,
    AcademicController,
    ExaminationsController,
    FinanceController,
    GovernanceController,
    NotificationsController,
    FilesController,
    CommunicationController,
    DashboardReportsController
  ],
  providers: [
    DatabaseService,
    RateLimiterService,
    AccessScopeService,
    AuditService,
    AuthService,
    SeedService,
    SettingsService,
    UsersService,
    StudentsService,
    StaffService,
    AdmissionsService,
    ClassesService,
    TimetableService,
    AcademicService,
    ExaminationsService,
    FinanceService,
    GovernanceService,
    NotificationsService,
    FilesService,
    CommunicationGateway,
    CommunicationService,
    DashboardReportsService,
    {
      provide: APP_GUARD,
      useClass: AuthGuard
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseEnvelopeInterceptor
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter
    }
  ],
  exports: [
    DatabaseService,
    RateLimiterService,
    AccessScopeService,
    AuditService,
    AuthService,
    SeedService
  ]
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestContextMiddleware).forRoutes('{*path}');
  }
}

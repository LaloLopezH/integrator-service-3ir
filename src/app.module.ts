import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TcpListenerService } from './shared/tcp-listener.service';
import { ConfigModule } from '@nestjs/config';
import { ReturnService } from './return/return.service';
import { ApiService } from './shared/api.service';
import { HttpModule } from '@nestjs/axios';
import { LoggerAppService } from './shared/logger-service';
import { CycleCountService } from './cyclecount/cyclecount.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TraceService } from './trace/trace.service';
import { Trace } from './trace/entities/trace.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
     TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      database: process.env.DB_NAME,
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      autoLoadEntities: true,
      synchronize: true,
      extra: {
        max: 10,
        idleTimeoutMillis: 30000,
      },
    }),
    TypeOrmModule.forFeature([ Trace ]),
    HttpModule
  ],
  controllers: [AppController],
  providers: [
    AppService,
    LoggerAppService,
    TcpListenerService,
    ApiService,
    ReturnService,
    CycleCountService,
    TraceService
  ],
  exports: [
    LoggerAppService,
    ApiService,
  ]
})
export class AppModule {}

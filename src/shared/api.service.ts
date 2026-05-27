import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { catchError, firstValueFrom, lastValueFrom, map, retry, timer } from 'rxjs';
import { LoggerAppService } from './logger-service';

@Injectable()
export class ApiService {
  private readonly throttleDelay = 30000; // 30 segundos entre llamadas
  private readonly maxRetries = 2; // Máximo de reintentos por llamada

  constructor(private readonly httpService: HttpService,
              private readonly logger: LoggerAppService
  ) {}

  async request(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    options?: {
      params?: Record<string, any>;
      headers?: Record<string, string>;
      data?: any;
    },
  ): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.httpService.request({
          method,
          url,
          params: options?.params,
          headers: options?.headers,
          data: options?.data,
        }),
      );

      try {
        if(response.data) {
          if (response.data?.message === 'Proceso iniciado') {
            this.logger.error(`api service response, URL=${url} response: ${JSON.stringify(response.data, null, 2)}`, );
            return true;
          }
        }

        return false;
      } catch (error) {
        this.logger.error(`Error al imprimir response.data ${JSON.stringify(error, null, 2)}`);
        return false;
      }
    } catch (error) {
      this.logger.log(`api service options: ${JSON.stringify(options, null, 2)}`);
      this.logger.log(`Error connecting to API ${JSON.stringify(error, null, 2)}`);
      return false;
    }
  }

  async requestWithRetries(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    options?: {
      params?: Record<string, any>;
      headers?: Record<string, string>;
      data?: any;
    },
    contextoLog?: string,
  ): Promise<any> {
    return lastValueFrom(
      this.httpService.request({
        method,
        url,
        params: options?.params,
        headers: options?.headers,
        data: options?.data,
      }).pipe(
        map(response => response.data),
        retry({
          count: this.maxRetries,
          delay: (error, retryCount) => {            
            this.logger.error(`Error en intento ${retryCount}, reintentando en ${this.throttleDelay}ms... ${error.message}`, contextoLog);
            this.logger.error(JSON.stringify(error, null, 2), contextoLog);
            return timer(retryCount * this.throttleDelay);
          },
          resetOnSuccess: true, // Opcional, por si quieres que al tener éxito se reinicie el contador
        }),
        catchError((error) => {
          this.logger.error(`Error final después de reintentos ${error.message}`, contextoLog);
          this.logger.error(JSON.stringify(error, null, 2), contextoLog);
          
          throw new HttpException(
            error.response?.data || 'Error connecting to API',
            error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR,
          );
        }),
      )
    );
  }
}
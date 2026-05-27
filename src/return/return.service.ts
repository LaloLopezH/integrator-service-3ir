import { Injectable } from "@nestjs/common";
import { ApiService } from "src/shared/api.service";
import { LoggerAppService } from "src/shared/logger-service";

@Injectable()
export class ReturnService {

    constructor(private readonly apiService: ApiService,
                private readonly logger: LoggerAppService
    ) {}
    
    async sendTramaReturnApi(trama: string): Promise<boolean> {
        this.logger.error(`sendTramaReturnApi - trama: ${trama}`);
        try{        
            const headers = {
                'Content-Type': 'text/plain',
                Authorization: `Basic ${Buffer.from(`${process.env.API_USER}:${process.env.API_PASSWORD}`).toString('base64')}`
            };
            
            return await this.apiService.request('POST', `${process.env.API_URL}/return`, { data : trama, headers : headers });
        }
        catch(error) {
            this.logger.error(`Error al procesar trama para enviar al integrador, error: ${error.message}, trama: ${trama}`, error.stack);
            return false;
        }
    }
}
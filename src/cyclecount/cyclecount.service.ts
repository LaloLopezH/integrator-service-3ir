import { Injectable } from "@nestjs/common";
import { ApiService } from "src/shared/api.service";
import { LoggerAppService } from "src/shared/logger-service";
import { ResponseDataInventoryDto, ResultInventoryDto } from "./dto/response-data-inventory.dto";
import { ResponseDataBatchNumberDto } from "./dto/response-data-batchnumber.dto";
import { TraceService } from "src/trace/trace.service";
import { CicleCountDetailDto } from "./dto/cyclecount-detail.dto";

@Injectable()
export class CycleCountService {

    constructor(private readonly apiService: ApiService,
                private readonly logger: LoggerAppService,
                private readonly traceService: TraceService,
    ) {}
    
    async procesaTrama(trama: string) : Promise<boolean> {
        let index: number = 0;

        try
        {   const traceId = await this.traceService.create("CYCLECOUNT", trama, "");

            trama = trama.substring(5, trama.length);
            this.logger.log(`trama ${trama}`, 'cyclecount-process');

            let indexTrama = 19;
            const linesCount = trama.substring(indexTrama, indexTrama + 3);
            this.logger.log(`linesCount ${linesCount}`, 'cyclecount-process');

            const sectionDetail = trama.slice(60);
            this.logger.log(`indexTrama ${indexTrama}`, 'cyclecount-process'); 
            this.logger.log(`trama ${trama}`, 'cyclecount-process'); 
            this.logger.log(`sectionDetail ${sectionDetail}`, 'cyclecount-process');

            const details = this.getDetails(sectionDetail);
            this.logger.log(`details=${JSON.stringify(details, null, 2)}`, 'cyclecount-process');
            const detailList: CicleCountDetailDto[] = [];
            let detailUpdatedList: CicleCountDetailDto[] = [];
            index = 0;

            for(const detail of details) {
                this.logger.log(`detail = ${detail}`, 'cyclecount-process');
                this.logger.log(`index = ${index}`, 'cyclecount-process');
                
                 const detailDto: CicleCountDetailDto = {
                    itemAlternateCode: detail.substring(index + 3, index + 13).replace(/\s+/g, ''),
                    batchNbr: detail.substring(index + 17, index + 47).replace(/\s+/g, ''),
                    qty: this.limpiarNumero(detail.substring(index + 47, index + 51)),
                    locationBarcode: detail.substring(index + 85, index + 101).replace(/\s+/g, ''),
                }

                this.logger.log(`itemAlternateCode = ${detailDto.itemAlternateCode}`, 'cyclecount-process');
                this.logger.log(`batchNbr = ${detailDto.batchNbr}`, 'cyclecount-process');
                this.logger.log(`qty = ${detailDto.qty}`, 'cyclecount-process');
                this.logger.log(`locationBarcode = ${detailDto.locationBarcode}`, 'cyclecount-process');

                this.logger.log(`detailDto for = ${JSON.stringify(detailDto, null, 2)}`, 'cyclecount-process');

                if(detailDto.locationBarcode && detailDto.itemAlternateCode) {
                    detailList.push(detailDto);
                }
                else {
                    this.logger.log('No se procesa porque no tiene locationBarcode o itemAlternateCode', 'cyclecount-process');
                }
            }

            this.logger.log(`detailList = ${JSON.stringify(detailList, null, 2)}`, 'cyclecount-process');

            if(detailList && Array.isArray(detailList) && detailList?.length > 0) {
                let detailProcessList: CicleCountDetailDto[] = [];
                detailProcessList = this.agruparLista(detailList);

                this.logger.error(`Lista agrupada - detailProcessList = ${JSON.stringify(detailProcessList, null, 2)}`, 'cyclecount-process');

                if(detailProcessList && Array.isArray(detailProcessList)) {
                    for (let i = 0; i < detailProcessList.length; i++) {
                        const detail = await this.processDataToWMS(detailProcessList[i]);

                        if(detail) {
                            detailUpdatedList.push(detail);
                        }                    
                    }
                }

                this.logger.error(`detailUpdatedList = ${JSON.stringify(detailUpdatedList, null, 2)}`, 'cyclecount-process');

                if(detailUpdatedList && Array.isArray(detailUpdatedList) && detailUpdatedList.length > 0) {
                    const cycleCountJson = await this.buildJson(detailUpdatedList);
                    this.logger.error(`cycleCountJson = ${JSON.stringify(cycleCountJson, null, 2)}`, 'cyclecount-process');
                    
                    if(cycleCountJson) {
                        
                        await this.sendDataToWMS(cycleCountJson, traceId);

                        try {
                            await this.traceService.updateDetail(traceId, JSON.stringify(cycleCountJson, null, 2));
                        }
                        catch(error) {
                            this.logger.error(`Error al grabar cycleCountJson en trace, error: ${error.message} stack: ${error.stack}`, 'cyclecount-process');
                        }
                    }
                    else{
                        this.logger.error(`No se obtuvieron valores para invnAttr y expiryDate`, 'cyclecount-process');
                    }
                }
                else {
                    this.logger.error(`No se obtuvieron datos para enviar a kisoft`, 'cyclecount-process');
                }
                
                
                /*const itemAlternateCode = trama.substring(indexTrama, indexTrama + 10).trimStart().trimEnd();
                indexTrama  = indexTrama + 14;
                const batchNbr = trama.substring(indexTrama, indexTrama + 30).trimStart().trimEnd();
                indexTrama  = indexTrama + 30;
                const qty = trama.substring(indexTrama, indexTrama + 4).trimStart().trimEnd();
                indexTrama  = indexTrama + 38;
                const locationBarcode = trama.substring(indexTrama, indexTrama + 16).trimStart().trimEnd();

                this.logger.log(`locationBarcode: ${locationBarcode}`, 'cyclecount-process');
                this.logger.log(`itemAlternateCode: ${itemAlternateCode}`, 'cyclecount-process');
                this.logger.log(`batchNbr: ${batchNbr}`, 'cyclecount-process');
                this.logger.log(`qty: ${qty}`, 'cyclecount-process');*/

                //await this.processDataToWMS(locationBarcode, itemAlternateCode, batchNbr, qty, traceId);

                return true;
            }
            else {
                this.logger.error(`En la trama no vinieron datos para procesar **REVISAR**`, 'cyclecount-process');
            }            
        }
        catch(error) {
            this.logger.error(`Error al obtener datos de inventory, error: ${error.message} stack: ${error.stack}`, 'cyclecount-process');
        }

        return false;
    }

    async processDataToWMS(detail: CicleCountDetailDto): Promise<CicleCountDetailDto | null> {
        try {
            this.logger.log(`processing detail  ${JSON.stringify(detail, null, 2)}`,  'cyclecount-process');

            const inventoryResponse = await this.getInvLocation(detail.locationBarcode);

            if(inventoryResponse) {
                //this.logger.log(`itemAlternateCode: ${itemAlternateCode}`, 'cyclecount-process');
                //this.logger.error(`inventoryResponse.results = ${JSON.stringify(inventoryResponse.results, null, 2)}`, 'cyclecount-process');

                if(inventoryResponse?.results && Array.isArray(inventoryResponse?.results) && inventoryResponse?.results?.length > 0) {
                    const resultinvnAttr = inventoryResponse.results?.find(
                                            (x) =>
                                                x.item_id__item_alternate_code === detail.itemAlternateCode &&
                                                x.invn_attr_id__invn_attr_a?.trim() !== ''
                                            );

                    if(resultinvnAttr) {
                        detail.invnAttr = resultinvnAttr.invn_attr_id__invn_attr_a ?? '';
                        detail.ficticio = inventoryResponse.results?.find(x => x.batch_number_id__batch_nbr == 'FICTICIO');
                        
                        const result = inventoryResponse.results?.find(
                                        (x) =>
                                            x.item_id__item_alternate_code === detail.itemAlternateCode &&
                                            x.batch_number_id__batch_nbr === detail.batchNbr &&
                                            x.invn_attr_id__invn_attr_a?.trim() !== ''
                                        );
                        //this.logger.error(`result = ${JSON.stringify(result, null, 2)}`, 'cyclecount-process');

                        if(result) {                        
                            detail.expiryDate = result.expiry_date ?? '';                        
                        }
                    }
                    else {
                        this.logger.log('El api no respondió ningún elemento con un invn_attr_id__invn_attr_a con datos', 'cyclecount-process');
                    }                    
                }
            }

            this.logger.log(`invnAttr: ${detail.invnAttr}`, 'cyclecount-process');
            this.logger.log(`expiryDate primer api: ${detail.expiryDate}`, 'cyclecount-process');

            if(detail.invnAttr) {
                if(!detail.expiryDate || detail?.expiryDate?.trim() == '') {
                    const batchNumberResponse = await this.getBatchNumber(detail.batchNbr, detail.itemAlternateCode);

                    if(batchNumberResponse && batchNumberResponse.results) {
                        detail.expiryDate = batchNumberResponse.results[0]?.expiry_date ?? '';
                    }
                    else {
                        detail.expiryDate = this.getExpiryDate();
                    }

                    this.logger.log(`expiryDate segungo api ${detail.expiryDate}`, 'cyclecount-process');
                }

                return detail;
            }
            else {
                this.logger.log(`No se obtuvieron datos para el batchNbr`, 'cyclecount-process');
            }
        }
        catch(error) {
            this.logger.error(`Error al obtener datos de inventory, error: ${error.message} stack: ${error.stack}`,  'cyclecount-process');
            return null;
        }

        return null;
    }
    
    async sendDataToWMS(cycleCountJson: any, traceId: number) {
        try{        
            const headers = {
                'Content-Type': 'application/json',
                Authorization: `Basic ${Buffer.from(`${process.env.API_WMS_USER}:${process.env.API_WMS_PASSWORD}`).toString('base64')}`
            };

            this.logger.error(`API_URL_CYCLE_COUNT = ${JSON.stringify(process.env.API_URL_CYCLE_COUNT, null, 2)}`, 'cyclecount-process');

            const cycleCountResponse = await this.apiService.requestWithRetries('POST', `${process.env.API_URL_CYCLE_COUNT}`, { data : cycleCountJson, headers : headers }, 'cyclecount-process');
            
            if(cycleCountResponse) {
                this.logger.error(`POST cycle count response = ${JSON.stringify(cycleCountResponse, null, 2)}`, 'cyclecount-process');
                //await this.traceService.update(traceId, JSON.stringify(cycleCountResponse, null, 2));
            }
        }
        catch(error) {
            this.logger.error(`Error al obtener datos de inventory, error: ${error.message}`, error.stack);
            return null;
        }
    }

    async buildJson(data: CicleCountDetailDto[]) {
        const now = new Date();
        const dateString = now.toISOString().slice(0, 19);

        const inventoryList = data.map(detail => ({
            item_alternate_code:
            detail.itemAlternateCode ?? detail.ficticio?.item_id__item_alternate_code ?? "",
            qty_counted:
            detail.qty ?? detail.ficticio?.curr_qty ?? "1",
            invn_attr_a:
            detail.invnAttr ?? detail.ficticio?.invn_attr_id__invn_attr_a ?? "",
            batch_nbr:
            detail.batchNbr ?? detail.ficticio?.batch_number_id__batch_nbr ?? "",
            expiry_date:
            detail.expiryDate ?? detail.ficticio?.expiry_date ?? "",
            cc_uom: "UNITS",
            count_ts: dateString,
        }));

        const dataFicticioObj = data.find(d => d.ficticio)?.ficticio;
        
        if (dataFicticioObj) {
            const base =
            inventoryList[0] ?? {
                item_alternate_code: data[0]?.itemAlternateCode ?? data[0]?.locationBarcode ?? "",
                qty_counted: "1",
                invn_attr_a: data[0]?.invnAttr ?? "",
                batch_nbr: data[0]?.batchNbr ?? "",
                expiry_date: data[0]?.expiryDate ?? "",
                cc_uom: "UNITS",
                count_ts: dateString,
            };

            const ficticio = {
                ...base,
                item_alternate_code: dataFicticioObj?.item_id__item_alternate_code ?? base.item_alternate_code,
                qty_counted: dataFicticioObj?.curr_qty ?? "1",
                invn_attr_a: dataFicticioObj?.invn_attr_id__invn_attr_a ?? base.invn_attr_a,
                batch_nbr: dataFicticioObj?.batch_number_id__batch_nbr ?? base.batch_nbr,
                expiry_date: dataFicticioObj?.expiry_date ?? base.expiry_date,
                cc_uom: "UNITS",
                count_ts: dateString,
            };

            inventoryList.push(ficticio);
        }

        const cycleCountJson = {
            async_flg: true,
            header: {
            document_version: "25A",
            origin_system: "KISOFT",
            client_env_code: "te1",
            parent_company_code: "GB",
            entity: "stage_cc_adjustment",
            timestamp: dateString,
            facility_code: "CD01",
            company_code: "BOFASA",
            messageid: "MSGID_TEST_CT_CCL_02",
            },
            stage_cycle_count_list: [
            {
                location_barcode: data[0]?.locationBarcode ?? "",
                update_only_counted_inventory_flg: "FALSE",
                stage_cycle_count_dtl_list: [
                {
                    stage_cycle_count_inventory_list: inventoryList,
                },
                ],
            },
            ],
        };

        return cycleCountJson;
    }

    async getInvLocation(locationBarcode: string) {
        try{        
            const headers = {
                'Content-Type': 'application/json',
                Authorization: `Basic ${Buffer.from(`${process.env.API_WMS_USER}:${process.env.API_WMS_PASSWORD}`).toString('base64')}`
            };

            const url = `${process.env.API_URL_INVENTORY_LOCATION}${process.env.API_PARAMS_INVENTORY_LOCATION?.replace('[LOCATIONBARCODE]', locationBarcode)}`;
            this.logger.error(`getInvLocation - url:${url}`, 'cyclecount-process');
            const response = await this.apiService.requestWithRetries('GET', url, { headers : headers }, 'cyclecount-process');
            this.logger.error(`getInvLocation - GET inventory response = ${JSON.stringify(response, null, 2)}`, 'cyclecount-process');
            
            if(response) {                
                return this.mapInventoryResponse(response);
            }
        }
        catch(error) {
            this.logger.error(`Error al obtener datos de inventory, error: ${error.message}`, error.stack);
            return null;
        }
    }

    mapInventoryResponse(response: any): ResponseDataInventoryDto {

        //this.logger.error(`mapResponse - response = ${JSON.stringify(response, null, 2)}`, 'cyclecount-process');

        const mappedResponse: ResponseDataInventoryDto = {
            result_count: response.result_count,
            page_count: response.page_count,
            page_nbr: response.page_nbr,
            next_page: response.next_page,
            previous_page: response.previous_page,
            results: response.results.map((item) => ({
                    item_id__item_alternate_code: item.item_id__item_alternate_code,
                    batch_number_id__batch_nbr: item.batch_number_id__batch_nbr,
                    expiry_date: item.expiry_date,
                    invn_attr_id__invn_attr_a: item.invn_attr_id__invn_attr_a,
                    curr_qty: item.curr_qty,
                })),
        };
        
        return mappedResponse;
    }

    async getBatchNumber(batchNbr: string, itemAlternateCode: string){
        try{        
            const headers = {
                'Content-Type': 'application/json',
                Authorization: `Basic ${Buffer.from(`${process.env.API_WMS_USER}:${process.env.API_WMS_PASSWORD}`).toString('base64')}`
            };

            const url = `${process.env.API_URL_BATCH_NUMBER}${process.env.API_PARAMS_BATCH_NUMBER?.replace('[ITEMALTERNATIVECODE]', itemAlternateCode).replace('[BATCHNBR]', batchNbr)}`;
            this.logger.error(`getBatchNumber - url:${url}`, 'cyclecount-process');
            const response = await this.apiService.requestWithRetries('GET', url, { headers : headers }, 'cyclecount-process');
            this.logger.error(`getBatchNumber - GET batch number response = ${JSON.stringify(response, null, 2)}`, 'cyclecount-process');
            
            if(response) {                
                return this.mapBatchNumberResponse(response);
            }
        }
        catch(error) {
            this.logger.error(`Error al obtener datos de batch number, error: ${error.message}, stack: ${error.stack}`, 'cyclecount-process');
            return false;
        }
    }

    mapBatchNumberResponse(response: any): ResponseDataBatchNumberDto {

        //this.logger.error(`mapResponse - response = ${JSON.stringify(response, null, 2)}`, 'cyclecount-process');

        const mappedResponse: ResponseDataBatchNumberDto = {
            result_count: response.result_count,
            page_count: response.page_count,
            page_nbr: response.page_nbr,
            next_page: response.next_page,
            previous_page: response.previous_page,
            results: response.results.map((item) => ({
                    item_id__item_alternate_code: item.item_id__item_alternate_code,
                    batch_nbr: item.batch_nbr,
                    expiry_date: item.expiry_date
                })),
        };
        
        return mappedResponse;
    }

    getExpiryDate(): string {
        const today = new Date();

        // sumamos 365 días (365 * 24 * 60 * 60 * 1000 ms)
        const futureDate = new Date(today.getTime() + 365 * 24 * 60 * 60 * 1000);

        // formateamos a YYYY-MM-DD
        const year = futureDate.getFullYear();
        const month = String(futureDate.getMonth() + 1).padStart(2, '0'); // meses empiezan en 0
        const day = String(futureDate.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    }

    getDetails(input: string, chunkSize = 101): string[] {
        const result: string[] = [];

        for (let i = 0; i < input.length; i += chunkSize) {
            result.push(input.substring(i, i + chunkSize));
        }

        return result;
    }

    limpiarNumero(valor: string): string {
        return valor.replace(/^[0\s]+/, '');
    }

    agruparLista(items: CicleCountDetailDto[]) {
        return  Object.values(
            items.reduce((acc, item) => {
                const key = `${item.itemAlternateCode}_${item.batchNbr}`;
                if (!acc[key]) {
                acc[key] = { ...item, qty: Number(item.qty) };
                } else {
                acc[key].qty += Number(item.qty);
                }
                return acc;
            }, {} as Record<string, any>)
        );
    }
}
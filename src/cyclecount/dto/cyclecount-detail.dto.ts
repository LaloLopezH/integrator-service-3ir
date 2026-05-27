import { IsOptional, IsString } from 'class-validator';
import { ResultInventoryDto } from './response-data-inventory.dto';

export class CicleCountDetailDto {
  @IsString()
  itemAlternateCode: string;

  @IsString()
  batchNbr: string;

  @IsString()
  qty: string;
  
  @IsString()
  locationBarcode: string;

  @IsOptional()
  @IsString()
  invnAttr?: string;

  @IsOptional()
  @IsString()
  expiryDate?: string;

  @IsOptional()
  ficticio?: ResultInventoryDto
}
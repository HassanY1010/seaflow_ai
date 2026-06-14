import { IsArray, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PurchaseRequestStatus } from '@prisma/client';

export class CreatePurchaseRequestDto {
  @ApiProperty({ example: 'استيراد 5,000 كجم روبيان مجمد' })
  @IsString()
  title: string;

  @ApiProperty({ example: 'Frozen Shrimp' })
  @IsString()
  productName: string;

  @ApiProperty({ example: 'Frozen Seafood' })
  @IsString()
  productCategory: string;

  @ApiProperty({ example: 5000 })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({ example: 'KG' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiProperty({ example: ['India', 'Vietnam', 'Ecuador'] })
  @IsArray()
  @IsString({ each: true })
  targetCountries: string[];

  @ApiProperty({ example: 25000 })
  @IsNumber()
  @Min(1)
  budget: number;

  @ApiPropertyOptional({ example: 'USD' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  specifications?: string;

  @ApiPropertyOptional({ example: 'Cold Chain Shipping' })
  @IsOptional()
  @IsString()
  shippingRequirements?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  additionalNotes?: string;
}

export class UpdatePurchaseRequestDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  productName?: string;

  @IsOptional()
  @IsString()
  productCategory?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  quantity?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetCountries?: string[];

  @IsOptional()
  @IsNumber()
  @Min(1)
  budget?: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  specifications?: string;

  @IsOptional()
  @IsString()
  shippingRequirements?: string;

  @IsOptional()
  @IsString()
  additionalNotes?: string;

  @IsOptional()
  @IsEnum(PurchaseRequestStatus)
  status?: PurchaseRequestStatus;
}

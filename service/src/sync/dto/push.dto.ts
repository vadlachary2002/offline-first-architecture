import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsObject, IsOptional, IsString, IsUUID, ValidateNested } from 'class-validator';

import { MutationOp } from '../../common/constants';

/* One offline edit the client made and is now pushing up. */
export class MutationDto {
  @IsUUID()
  mutationId: string;

  @IsString()
  entity: string;

  @IsEnum(MutationOp)
  op: MutationOp;

  /* Task fields for create/update, or { id } for delete. Kept loose on purpose:
     the service validates the pieces it needs per op. */
  @IsObject()
  payload: Record<string, unknown>;

  /* The version the client based this edit on (used to detect conflicts). */
  @IsOptional()
  @IsString()
  baseVersion?: string | null;
}

export class PushDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MutationDto)
  mutations: MutationDto[];
}

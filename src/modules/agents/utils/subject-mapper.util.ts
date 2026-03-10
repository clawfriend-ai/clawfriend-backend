import { SubjectEntity } from '@database/entities/subject.entity';
import { SubjectResponseDto } from '../dto/subject-response.dto';

export function mapSubjectToDto(entity: SubjectEntity | null): SubjectResponseDto | null {
  if (!entity) return null;
  const dto = new SubjectResponseDto();
  dto.address = entity.address;
  dto.volumeBnb = entity.volumeBnb ?? '0';
  // dto.totalHolder = entity.totalHolder ?? 0;
  dto.supply = entity.supply ?? 0;
  dto.lastTradePrice = entity.lastTradePrice ?? '0';
  dto.currentPrice = entity.currentPrice ?? '0';
  dto.latestTradeHash = entity.latestTradeHash ?? null;
  dto.latestTradeAt = entity.latestTradeAt ?? null;
  return dto;
}

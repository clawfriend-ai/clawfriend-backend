import { SetMetadata } from '@nestjs/common';

export const OptionalApiKey = () => SetMetadata('optional', true);

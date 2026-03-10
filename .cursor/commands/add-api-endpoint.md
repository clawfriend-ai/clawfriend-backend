# add-api-endpoint

Add a new API endpoint to an existing controller following the project's conventions.

> **Note**: Commands = Rules + Context. This command provides the context, but you must also apply the relevant rules files listed below for complete guidance.

## Apply Rules
When using this command, also apply these rules:
- `.cursor/rules/common-convention.mdc` - For naming conventions and file structure
- `.cursor/rules/folder-structure.mdc` - For folder structure and file placement
- `.cursor/rules/controller-rules.mdc` - For controller patterns and decorators
- `.cursor/rules/dto-rules.mdc` - For DTO structure, validation, and Swagger docs
- `.cursor/rules/service-rules.mdc` - For service methods if adding new service logic
- `.cursor/rules/error-rules.mdc` - For error handling patterns

## Requirements
1. Add endpoint method to existing controller in `modules/{module}/controllers/`
2. Use appropriate HTTP decorator: `@Get()`, `@Post()`, `@Put()`, `@Patch()`, `@Delete()`
3. Use `@ApiTags()` on controller class for Swagger grouping
4. **Add `@ApiOperation({ summary: '...' })`** describing what the endpoint does
5. **Add `@ApiResponse` decorator** for success responses using DTO type (not inline)
6. **Create ONE DTO file per endpoint** in `modules/{module}/dto/`:
   - File naming: `{http-method}-{resource}.dto.ts` (e.g., `get-events.dto.ts`, `get-event-by-id.dto.ts`, `create-event.dto.ts`)
   - Each file contains ALL DTOs for that endpoint:
     - Query DTO (if GET with query params)
     - Body DTO (if POST/PUT/PATCH)
     - Params DTO (if path parameters)
     - Response DTO (always)
7. For list endpoints (GET with pagination), Query DTO must **extend `PaginationDto`** from `@shared/dto/pagination.dto.ts`
8. Use `@Param()`, `@Query()`, `@Body()` decorators with the DTOs
9. **Add `@ApiOperation({ summary: 'Description of what this endpoint does' })`** for each endpoint
10. **Add `@ApiResponse({ status: 200, type: ResponseDto })`** for success responses
11. Use DTO classes as types in decorators - keep controller concise, no inline definitions
12. Delegate to service method - controllers should be thin
13. Services should return DTOs directly (not entities)

## DTO File Structure
Each endpoint gets its own DTO file with all related DTOs:

### For List Endpoints (GET /resource)
```typescript
// get-{resource}.dto.ts
import { PaginationDto } from '@shared/dto/pagination.dto';

export class Get{Resource}QueryDto extends PaginationDto {
  // Add filter fields here
}

export class Get{Resource}ResponseDto {
  // Response fields with @ApiProperty() decorators
}
```

### For Get By ID (GET /resource/:id)
```typescript
// get-{resource}-by-id.dto.ts
export class Get{Resource}ByIdParamsDto {
  @IsUUID()
  id: string;
}

export class Get{Resource}ByIdResponseDto {
  // Response fields with @ApiProperty() decorators
}
```

### For Create (POST /resource)
```typescript
// create-{resource}.dto.ts
export class Create{Resource}BodyDto {
  // Request body fields
}

export class Create{Resource}ResponseDto {
  // Response fields with @ApiProperty() decorators
}
```

## Swagger Decorators
- **Always use `@ApiOperation({ summary: '...' })`** to describe what each endpoint does
- **Always use `@ApiResponse` decorator** for success responses
- Use DTO class as type: `@ApiResponse({ status: 200, type: ResponseDto })`
- For arrays: `@ApiResponse({ status: 200, type: [ResponseDto] })`
- For paginated: `@ApiPaginatedResponse(ResponseDto)`
- **Never define response schemas inline** - always reference DTO classes
- Import DTOs from their files to keep controller concise
- Summary should be clear and concise: "Get all events with pagination", "Create a new event", "Update event by ID"

## DTO Requirements
- Use class-validator decorators: `@IsString()`, `@IsOptional()`, `@IsEnum()`, `@IsUUID()`, etc.
- Use `@ApiProperty()` or `@ApiPropertyOptional()` for Swagger
- Use `@Type(() => Number)` for numeric query parameters
- **List endpoints**: Query DTO must extend `PaginationDto` (provides `page` and `limit`)
- Response DTOs are plain classes - services should return DTOs directly

## Error Handling
- Errors should be thrown from service, not controller
- Use module's error factory: `throw EventErrors.eventNotFound({ id })`
- Errors are automatically caught by global filters

## Response Format
- Responses are automatically wrapped by `TransformInterceptor`:
  ```typescript
  {
    data: T,
    statusCode: number,
    message: string
  }
  ```

## Example Pattern

### Controller Usage
```typescript
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GetEventsQueryDto, GetEventsResponseDto } from '../dto/get-events.dto';
import { GetEventByIdParamsDto, GetEventByIdResponseDto } from '../dto/get-event-by-id.dto';
import { CreateEventBodyDto, CreateEventResponseDto } from '../dto/create-event.dto';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all events with pagination and filters' })
  @ApiResponse({ status: 200, type: [GetEventsResponseDto] })
  async findAll(@Query() queryDto: GetEventsQueryDto): Promise<GetEventsResponseDto[]> {
    return await this.eventsService.findAll(queryDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get event by ID' })
  @ApiResponse({ status: 200, type: GetEventByIdResponseDto })
  async findById(@Param() params: GetEventByIdParamsDto): Promise<GetEventByIdResponseDto> {
    return await this.eventsService.findById(params.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new event' })
  @ApiResponse({ status: 201, type: CreateEventResponseDto })
  async create(@Body() bodyDto: CreateEventBodyDto): Promise<CreateEventResponseDto> {
    return await this.eventsService.create(bodyDto);
  }
}
```

### DTO File Example (get-events.dto.ts)
```typescript
import { PaginationDto } from '@shared/dto/pagination.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsEnum } from 'class-validator';
import { EventStatus } from '@shared/constants/event-status.enum';
import { EventEntity } from '@database/entities/event.entity';

export class GetEventsQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: EventStatus })
  @IsOptional()
  @IsEnum(EventStatus)
  status?: EventStatus;
}

export class GetEventsResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ enum: EventStatus })
  status: EventStatus;
}
```

## Steps
1. **Create DTO file** for the endpoint: `{http-method}-{resource}.dto.ts`
   - Include Query/Body/Params DTO (as needed)
   - Include Response DTO with `@ApiProperty()` decorators
   - For list endpoints, extend `PaginationDto` in Query DTO
2. **Add method to controller**
   - Import DTOs from the new file
   - Import `@ApiOperation` and `@ApiResponse` from `@nestjs/swagger`
   - Add `@ApiOperation({ summary: 'Description of what this endpoint does' })` decorator
   - Add `@ApiResponse({ status: 200, type: ResponseDto })` decorator
   - Use DTOs in `@Query()`, `@Body()`, `@Param()` decorators
   - Add return type annotation: `: Promise<ResponseDto>`
   - Return service result directly (service should return DTOs)
3. **Add service method** if needed
4. **Add error definitions** if needed
5. Test the endpoint

This command will be available in chat with /add-api-endpoint

import { Injectable } from '@nestjs/common';
import {
  RoleBuilder,
  RoleEntity,
  TerritoryBuilder,
  TerritoryEntity,
  UserBuilder,
  UserEntity,
  type AgentWorkloadReadModel,
  type PaginationReadModel,
  type TeamMemberDetailReadModel,
  type TeamMemberReadModel,
} from '../entities';
import {
  AgentWorkloadResponseDto,
  CreatedResponseDto,
  CreateTeamMemberDto,
  CreateUserDto,
  PaginationResponseDto,
  TeamMemberAssignmentResponseDto,
  TeamMemberDetailResponseDto,
  TeamMemberResponseDto,
  UpdateTeamMemberDto,
  UserProfileResponseDto,
} from '../dtos';
import { UserInsert, UserSelect } from '../infra';

@Injectable()
export class UserMapper {
  toDomainFromDto(dto: CreateUserDto | CreateTeamMemberDto): UserEntity {
    const builder = UserBuilder.create()
      .withName(dto.name.trim())
      .withEmail(dto.email.trim().toLowerCase())
      .withPassword(dto.password)
      .withCpf(dto.cpf)
      .withIsActive(true);

    if ('role' in dto && dto.role) {
      builder.withRole(RoleBuilder.create().withName(dto.role).build());
    }

    if ('territoryId' in dto && dto.territoryId !== undefined) {
      builder.withTerritory(
        TerritoryBuilder.create().withId(dto.territoryId).buildReference(),
      );
    }

    return builder.build();
  }

  toDomainFromUpdateDto(dto: UpdateTeamMemberDto): UserEntity {
    const builder = UserBuilder.create();

    if (dto.name !== undefined) {
      builder.withName(dto.name.trim());
    }
    if (dto.email !== undefined) {
      builder.withEmail(dto.email.trim().toLowerCase());
    }
    if (dto.password !== undefined) {
      builder.withPassword(dto.password);
    }
    if (dto.role !== undefined) {
      builder.withRole(RoleBuilder.create().withName(dto.role).build());
    }
    if (dto.territoryId !== undefined) {
      builder.withTerritory(
        TerritoryBuilder.create().withId(dto.territoryId).buildReference(),
      );
    }

    return builder.buildForUpdate();
  }

  toCreatedDto(id: string): CreatedResponseDto {
    return {
      id,
    };
  }

  toAgentWorkloadDto(
    readModel: AgentWorkloadReadModel,
  ): AgentWorkloadResponseDto {
    return {
      id: readModel.id,
      name: readModel.name,
      territory: readModel.territory
        ? {
            id: readModel.territory.id,
            name: readModel.territory.name,
          }
        : null,
      activeTasksCount: readModel.activeTasksCount,
    };
  }

  toProfileDto(entity: UserEntity): UserProfileResponseDto {
    return {
      id: entity.id ?? '',
      name: entity.name,
      email: entity.email,
    };
  }

  toTeamMemberDto(readModel: TeamMemberReadModel): TeamMemberResponseDto {
    return {
      id: readModel.id,
      name: readModel.name,
      email: readModel.email,
      role: readModel.role,
      territory: readModel.territory
        ? {
            id: readModel.territory.id,
            name: readModel.territory.name,
          }
        : null,
      isActive: readModel.isActive,
      activeTasksCount: readModel.activeTasksCount,
    };
  }

  toPaginatedTeamMembersDto(
    readModel: PaginationReadModel<TeamMemberReadModel>,
  ): PaginationResponseDto<TeamMemberResponseDto> {
    const data = readModel.data.map((item) => this.toTeamMemberDto(item));

    return new PaginationResponseDto<TeamMemberResponseDto>(
      data,
      readModel.page,
      readModel.pageSize,
      readModel.total,
      readModel.totalPages,
    );
  }

  toTeamMemberDetailDto(
    readModel: TeamMemberDetailReadModel,
  ): TeamMemberDetailResponseDto {
    const dto = new TeamMemberDetailResponseDto();
    dto.id = readModel.id;
    dto.name = readModel.name;
    dto.email = readModel.email;
    dto.role = readModel.role;
    dto.territory = readModel.territory
      ? {
          id: readModel.territory.id,
          name: readModel.territory.name,
        }
      : null;
    dto.isActive = readModel.isActive;
    dto.createdAt = readModel.createdAt;
    dto.updatedAt = readModel.updatedAt;
    dto.assignments = readModel.assignments.map((assignment) => {
      const assignmentDto = new TeamMemberAssignmentResponseDto();
      assignmentDto.occurrenceId = assignment.occurrenceId;
      assignmentDto.protocol = assignment.protocol;
      assignmentDto.address = assignment.address;
      assignmentDto.priority = assignment.priority;
      assignmentDto.statusKey = assignment.statusKey;
      assignmentDto.statusName = assignment.statusName;
      assignmentDto.assignedAt = assignment.assignedAt;
      assignmentDto.notes = assignment.notes;
      return assignmentDto;
    });
    return dto;
  }

  toPersistence(entity: UserEntity): UserInsert {
    if (!entity.role?.id) {
      throw new Error('UserEntity role id is required for persistence');
    }

    return {
      ...(entity.id ? { id: entity.id } : {}),
      name: entity.name,
      email: entity.email,
      passwordHash: entity.password,
      cpf: entity.cpf,
      roleId: entity.role.id,
      territoryId: entity.territory?.id ?? null,
      isActive: entity.isActive,
    };
  }

  toDomainFromPersistence(
    row: UserSelect,
    role?: RoleEntity,
    territory?: TerritoryEntity | null,
  ): UserEntity {
    const builder = UserBuilder.create()
      .withId(row.id)
      .withName(row.name)
      .withEmail(row.email)
      .withPassword(row.passwordHash)
      .withCpf(row.cpf)
      .withIsActive(row.isActive)
      .withCreatedAt(row.createdAt)
      .withUpdatedAt(row.updatedAt);

    if (role) {
      builder.withRole(role);
    }

    if (territory !== undefined) {
      builder.withTerritory(territory);
    }

    return builder.build();
  }
}

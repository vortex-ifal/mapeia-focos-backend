import {
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  createPaginationReadModel,
  TerritoryEntity,
  UserBuilder,
  UserEntity,
  type AgentWorkloadReadModel,
  type ListTeamMembersFilters,
  type PaginationReadModel,
  type TeamMemberDetailReadModel,
  type TeamMemberReadModel,
} from '../entities';
import { CryptoService } from '../infra';
import {
  RolesRepository,
  TerritoriesRepository,
  UsersRepository,
} from '../repositories';

@Injectable()
export class UserService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly rolesRepository: RolesRepository,
    private readonly territoriesRepository: TerritoriesRepository,
    private readonly cryptoService: CryptoService,
  ) {}

  async create(entity: UserEntity): Promise<string> {
    const existingByEmail = await this.usersRepository.findByEmail(
      entity.email,
    );
    if (existingByEmail) {
      throw new ConflictException('E-mail já cadastrado no sistema');
    }

    let role = entity.role;
    if (!role?.id) {
      const roleName = role?.name ?? 'citizen';
      const resolvedRole = await this.rolesRepository.findByName(roleName);
      if (!resolvedRole) {
        throw new InternalServerErrorException(
          `Role "${roleName}" não encontrada no sistema`,
        );
      }
      role = resolvedRole;
    }

    const cpfScopeRoles =
      role.name === 'citizen' ? ['citizen'] : ['agent', 'manager'];
    const existingByCpf = await this.findByCpfAndRoleNames(
      entity.cpf,
      cpfScopeRoles,
    );
    if (existingByCpf) {
      const conflictMessage =
        role.name === 'citizen'
          ? 'CPF já cadastrado para uma conta de cidadão'
          : 'CPF já cadastrado para uma conta interna da equipe';
      throw new ConflictException(conflictMessage);
    }

    let territory: TerritoryEntity | null = null;
    if (role.name === 'agent') {
      if (!entity.territory?.id) {
        throw new UnprocessableEntityException(
          'O território de atuação é obrigatório para agentes',
        );
      }

      const resolvedTerritory = await this.territoriesRepository.findById(
        entity.territory.id,
      );
      if (!resolvedTerritory) {
        throw new NotFoundException('Território não encontrado no sistema');
      }
      territory = resolvedTerritory;
    } else if (entity.territory?.id) {
      throw new UnprocessableEntityException(
        'Apenas agentes podem possuir território de atuação',
      );
    }

    const rawPassword = entity.password;
    const passwordHash = await this.cryptoService.hash(rawPassword);

    entity.role = role;
    entity.territory = territory;
    entity.password = passwordHash;
    entity.cpf = this.cryptoService.hashDeterministic(entity.cpf);

    try {
      return await this.usersRepository.create(entity);
    } catch (error) {
      // Trata race condition: em requisições simultâneas com mesmo e-mail ou CPF,
      // as checagens acima podem passar, mas o banco rejeita com o SQLSTATE '23505' (unique_violation).
      // O Drizzle encapsula o erro do driver em `cause`, por isso verificamos ambos os níveis.
      const code =
        (error as { code?: string; cause?: { code?: string } })?.code ??
        (error as { cause?: { code?: string } })?.cause?.code;

      if (code === '23505') {
        throw new ConflictException(
          'E-mail já cadastrado ou CPF já vinculado a este perfil',
        );
      }

      // Propaga qualquer outro erro inesperado (ex.: falha de conexão)
      throw error;
    }
  }

  private async findByCpfAndRoleNames(
    cpf: string,
    roleNames: string[],
  ): Promise<UserEntity | null> {
    const cpfHash = this.cryptoService.hashDeterministic(cpf);
    return this.usersRepository.findByCpfAndRoleNames(cpfHash, roleNames);
  }

  async findProfileById(id: string): Promise<UserEntity> {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado no sistema');
    }

    return user;
  }

  async updateProfileName(id: string, name: string): Promise<void> {
    const updated = await this.usersRepository.updateName(id, name.trim());
    if (!updated) {
      throw new NotFoundException('Usuário não encontrado no sistema');
    }
  }

  async updatePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado no sistema');
    }

    const isCurrentPasswordValid = await this.cryptoService.compare(
      currentPassword,
      user.password,
    );
    if (!isCurrentPasswordValid) {
      throw new UnauthorizedException('A senha atual informada está incorreta');
    }

    const newPasswordHash = await this.cryptoService.hash(newPassword);
    const updated = await this.usersRepository.updatePassword(
      id,
      newPasswordHash,
    );
    if (!updated) {
      throw new NotFoundException('Usuário não encontrado no sistema');
    }
  }

  async findTerritories(): Promise<TerritoryEntity[]> {
    return this.territoriesRepository.findAll();
  }

  async findAgentsWithActiveTasks(): Promise<AgentWorkloadReadModel[]> {
    return this.usersRepository.findAgentsWithActiveTasks();
  }

  async findTeamMembers(
    page: number,
    pageSize: number,
    filters?: ListTeamMembersFilters,
  ): Promise<PaginationReadModel<TeamMemberReadModel>> {
    const { items, total } = await this.usersRepository.findTeamMembers(
      page,
      pageSize,
      filters,
    );

    return createPaginationReadModel(items, page, pageSize, total);
  }

  async findTeamMemberById(id: string): Promise<TeamMemberDetailReadModel> {
    const member = await this.usersRepository.findTeamMemberById(id);
    if (!member) {
      throw new NotFoundException('Profissional não encontrado na equipe');
    }

    return member;
  }

  async updateTeamMember(
    requesterId: string,
    teamMemberId: string,
    entity: UserEntity,
  ): Promise<void> {
    const existingUser = await this.usersRepository.findById(teamMemberId);
    if (
      !existingUser ||
      !existingUser.role ||
      !['agent', 'manager'].includes(existingUser.role.name)
    ) {
      throw new NotFoundException('Profissional não encontrado na equipe');
    }

    if (
      entity.role?.name &&
      teamMemberId === requesterId &&
      entity.role.name !== existingUser.role.name
    ) {
      throw new ForbiddenException(
        'Não é permitido alterar o próprio perfil de acesso',
      );
    }

    const nextEmail = entity.email
      ? entity.email.trim().toLowerCase()
      : existingUser.email;

    if (nextEmail !== existingUser.email) {
      const existingByEmail = await this.usersRepository.findByEmail(nextEmail);
      if (existingByEmail && existingByEmail.id !== teamMemberId) {
        throw new ConflictException('E-mail já cadastrado no sistema');
      }
    }

    let nextRole = existingUser.role;
    if (entity.role?.name && entity.role.name !== existingUser.role.name) {
      const resolvedRole = await this.rolesRepository.findByName(
        entity.role.name,
      );
      if (!resolvedRole) {
        throw new InternalServerErrorException(
          `Role "${entity.role.name}" não encontrada no sistema`,
        );
      }
      nextRole = resolvedRole;
    }

    let nextTerritory: TerritoryEntity | null = null;
    if (nextRole.name === 'manager') {
      if (entity.territory?.id) {
        throw new UnprocessableEntityException(
          'Apenas agentes podem possuir território de atuação',
        );
      }
      nextTerritory = null;
    } else {
      if (entity.territory?.id) {
        const resolvedTerritory = await this.territoriesRepository.findById(
          entity.territory.id,
        );
        if (!resolvedTerritory) {
          throw new NotFoundException('Território não encontrado no sistema');
        }
        nextTerritory = resolvedTerritory;
      } else {
        nextTerritory = existingUser.territory ?? null;
      }

      if (!nextTerritory?.id) {
        throw new UnprocessableEntityException(
          'O território de atuação é obrigatório para agentes',
        );
      }
    }

    const nextPasswordHash = entity.password
      ? await this.cryptoService.hash(entity.password)
      : existingUser.password;

    const updatedUser = UserBuilder.create()
      .withId(existingUser.id ?? teamMemberId)
      .withName(entity.name ? entity.name.trim() : existingUser.name)
      .withEmail(nextEmail)
      .withPassword(nextPasswordHash)
      .withCpf(existingUser.cpf)
      .withRole(nextRole)
      .withTerritory(nextTerritory)
      .withIsActive(existingUser.isActive)
      .withCreatedAt(existingUser.createdAt)
      .build();

    try {
      const updated = await this.usersRepository.update(updatedUser);
      if (!updated) {
        throw new NotFoundException('Profissional não encontrado na equipe');
      }
    } catch (error) {
      const code =
        (error as { code?: string; cause?: { code?: string } })?.code ??
        (error as { cause?: { code?: string } })?.cause?.code;

      if (code === '23505') {
        throw new ConflictException('E-mail já cadastrado no sistema');
      }

      throw error;
    }
  }

  async deactivateTeamMember(
    requesterId: string,
    teamMemberId: string,
  ): Promise<void> {
    const existingUser = await this.usersRepository.findById(teamMemberId);
    if (
      !existingUser ||
      !existingUser.role ||
      !['agent', 'manager'].includes(existingUser.role.name)
    ) {
      throw new NotFoundException('Profissional não encontrado na equipe');
    }

    if (teamMemberId === requesterId) {
      throw new ForbiddenException(
        'Não é permitido desativar a própria conta',
      );
    }

    if (!existingUser.isActive) {
      throw new ConflictException('Profissional já está desativado');
    }

    const deactivated = await this.usersRepository.deactivate(teamMemberId);
    if (!deactivated) {
      throw new ConflictException('Profissional já está desativado');
    }
  }
}

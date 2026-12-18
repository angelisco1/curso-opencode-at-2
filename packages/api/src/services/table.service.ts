import { randomUUID } from "crypto";
import type { Table } from "@models/table.model.js";
import {
  normalizePartySize,
  normalizeTableStatus,
} from "@models/table.model.js";
import type { TableRepository } from "@repositories/table.repository.js";
import {
  DuplicatedTableNumberError,
  InvalidTableCapacityError,
  InvalidTableNumberError,
  RestaurantIdRequiredError,
  TableNotAvailableError,
  TableNotFoundError,
} from "@errors/DomainErrors.js";

export interface CreateTableDTO {
  restaurantId: string;
  number: number;
  description?: string | null | undefined;
  capacity: number;
  status?: string | undefined;
}

export interface UpdateTableDTO {
  number: number;
  description?: string | null | undefined;
  capacity: number;
  status?: string | undefined;
}

export class TableService {
  constructor(private readonly tableRepository: TableRepository) {}

  async create(dto: CreateTableDTO): Promise<Table> {
    const now = new Date().toISOString();
    const table = this.buildTable({
      id: randomUUID(),
      restaurantId: dto.restaurantId,
      number: dto.number,
      description: dto.description ?? null,
      capacity: dto.capacity,
      status: dto.status ?? "libre",
      createdAt: now,
      updatedAt: now,
    });

    await this.ensureNumberIsAvailable(table.restaurantId, table.number);
    await this.tableRepository.save(table);
    return table;
  }

  async update(
    restaurantId: string,
    id: string,
    dto: UpdateTableDTO,
  ): Promise<Table> {
    const existing = await this.getById(restaurantId, id);
    const table = this.buildTable({
      id: existing.id,
      restaurantId: existing.restaurantId,
      number: dto.number,
      description: dto.description ?? null,
      capacity: dto.capacity,
      status: dto.status ?? existing.status,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    });

    await this.ensureNumberIsAvailable(
      table.restaurantId,
      table.number,
      table.id,
    );
    await this.tableRepository.save(table);
    return table;
  }

  async delete(restaurantId: string, id: string): Promise<void> {
    const table = await this.getById(restaurantId, id);
    await this.tableRepository.delete(table.id);
  }

  async findByRestaurantId(restaurantId: string): Promise<Table[]> {
    return this.tableRepository.findByRestaurantId(restaurantId);
  }

  async getById(restaurantId: string, id: string): Promise<Table> {
    const table = await this.tableRepository.findById(id);
    if (!table || table.restaurantId !== restaurantId) {
      throw new TableNotFoundError();
    }
    return table;
  }

  async findAvailable(
    restaurantId: string,
    partySize: unknown = 1,
  ): Promise<Table[]> {
    const normalizedPartySize = normalizePartySize(partySize);
    return this.tableRepository.findAvailableByRestaurant(
      restaurantId,
      normalizedPartySize,
    );
  }

  async updateStatus(
    restaurantId: string,
    id: string,
    status: string,
  ): Promise<Table> {
    const existing = await this.getById(restaurantId, id);
    const updated: Table = {
      ...existing,
      status: normalizeTableStatus(status),
      updatedAt: new Date().toISOString(),
    };
    await this.tableRepository.save(updated);
    return updated;
  }

  async occupy(restaurantId: string, id: string): Promise<Table> {
    const existing = await this.getById(restaurantId, id);
    if (existing.status !== "libre") {
      throw new TableNotAvailableError();
    }

    const updated: Table = {
      ...existing,
      status: "ocupada",
      updatedAt: new Date().toISOString(),
    };
    await this.tableRepository.save(updated);
    return updated;
  }

  private buildTable(props: {
    id: string;
    restaurantId: string;
    number: number;
    description: string | null;
    capacity: number;
    status: string;
    createdAt: string;
    updatedAt: string;
  }): Table {
    if (!props.restaurantId || props.restaurantId.trim() === "") {
      throw new RestaurantIdRequiredError();
    }
    if (!Number.isInteger(props.number) || props.number <= 0) {
      throw new InvalidTableNumberError(
        "Table number must be a positive integer",
      );
    }
    if (!Number.isInteger(props.capacity) || props.capacity <= 0) {
      throw new InvalidTableCapacityError(
        "Table capacity must be a positive integer",
      );
    }

    return {
      id: props.id,
      restaurantId: props.restaurantId,
      number: props.number,
      description: props.description,
      capacity: props.capacity,
      status: normalizeTableStatus(props.status),
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
    };
  }

  private async ensureNumberIsAvailable(
    restaurantId: string,
    number: number,
    excludedId?: string,
  ): Promise<void> {
    const duplicated = await this.tableRepository.findByNumber(
      restaurantId,
      number,
    );
    if (duplicated && duplicated.id !== excludedId) {
      throw new DuplicatedTableNumberError();
    }
  }
}

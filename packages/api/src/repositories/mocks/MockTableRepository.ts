import type { Table } from "@models/table.model.js";
import type { TableRepository } from "@repositories/table.repository.js";

export class MockTableRepository implements TableRepository {
  tables: Map<string, Table> = new Map();

  async findById(id: string): Promise<Table | null> {
    return this.tables.get(id) ?? null;
  }

  async findByRestaurantId(restaurantId: string): Promise<Table[]> {
    return Array.from(this.tables.values())
      .filter((table) => table.restaurantId === restaurantId)
      .sort((a, b) => a.number - b.number);
  }

  async findByNumber(
    restaurantId: string,
    number: number,
  ): Promise<Table | null> {
    return (
      Array.from(this.tables.values()).find(
        (table) =>
          table.restaurantId === restaurantId && table.number === number,
      ) ?? null
    );
  }

  async findAvailableByRestaurant(
    restaurantId: string,
    minCapacity: number,
  ): Promise<Table[]> {
    return Array.from(this.tables.values())
      .filter(
        (table) =>
          table.restaurantId === restaurantId &&
          table.status === "libre" &&
          table.capacity >= minCapacity,
      )
      .sort((a, b) => a.number - b.number);
  }

  async save(table: Table): Promise<void> {
    this.tables.set(table.id, table);
  }

  async delete(id: string): Promise<void> {
    this.tables.delete(id);
  }
}

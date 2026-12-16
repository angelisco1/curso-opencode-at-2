import type { Table } from "@models/table.model.js";

export interface TableRepository {
  findById(id: string): Promise<Table | null>;
  findByRestaurantId(restaurantId: string): Promise<Table[]>;
  findByNumber(restaurantId: string, number: number): Promise<Table | null>;
  findAvailableByRestaurant(
    restaurantId: string,
    minCapacity: number,
  ): Promise<Table[]>;
  save(table: Table): Promise<void>;
  delete(id: string): Promise<void>;
}

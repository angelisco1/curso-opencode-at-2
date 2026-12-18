import { describe, it, expect, beforeEach } from "vitest";
import { OrderService } from "./order.service.js";
import { MockOrderRepository } from "@repositories/mocks/MockOrderRepository.js";
import { MockTableRepository } from "@repositories/mocks/MockTableRepository.js";
import type { Order } from "@models/order.model.js";
import type { Table, TableStatusType } from "@models/table.model.js";
import {
  OrderNotFoundError,
  InvalidOrderStatusError,
  TableNotAvailableError,
  TableNotFoundError,
} from "@errors/DomainErrors.js";

describe("OrderService.updateItemStatus", () => {
  let repo: MockOrderRepository;
  let tableRepo: MockTableRepository;
  let service: OrderService;
  let testOrder: Order;

  beforeEach(async () => {
    repo = new MockOrderRepository();
    tableRepo = new MockTableRepository();
    service = new OrderService(repo, tableRepo);

    testOrder = {
      id: "order-1",
      restaurantId: "rest-1",
      tableId: null,
      clientId: null,
      createdAt: new Date(),
      items: [
        {
          id: "item-1",
          dishId: "dish-1",
          quantity: 1,
          notes: null,
          status: "pendiente",
        },
      ],
    };
    await repo.create(testOrder);
  });

  it("should update the status of an item successfully", async () => {
    await service.updateItemStatus("order-1", "item-1", "preparando");
    const updatedItem = testOrder.items[0]!;
    expect(updatedItem.status).toBe("preparando");
  });

  it("should throw an error if the order does not exist", async () => {
    await expect(
      service.updateItemStatus("order-bad", "item-1", "preparando"),
    ).rejects.toThrow(OrderNotFoundError);
  });

  it("should throw an error if the item does not exist inside the order", async () => {
    await expect(
      service.updateItemStatus("order-1", "item-bad", "preparando"),
    ).rejects.toThrow(OrderNotFoundError);
  });

  it("should throw DomainError if status is invalid", async () => {
    await expect(
      service.updateItemStatus("order-1", "item-1", "invalid-status"),
    ).rejects.toThrow(InvalidOrderStatusError);
  });
});

describe("OrderService.create with tables", () => {
  let repo: MockOrderRepository;
  let tableRepo: MockTableRepository;
  let service: OrderService;

  const baseRequest = {
    restaurantId: "rest-1",
    tableId: null,
    clientId: "client-1",
    items: [{ dishId: "dish-1", quantity: 2, notes: null }],
  };

  const seedTable = async (
    id: string,
    restaurantId: string,
    status: TableStatusType,
  ): Promise<Table> => {
    const table: Table = {
      id,
      restaurantId,
      number: 1,
      description: null,
      capacity: 4,
      status,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await tableRepo.save(table);
    return table;
  };

  beforeEach(() => {
    repo = new MockOrderRepository();
    tableRepo = new MockTableRepository();
    service = new OrderService(repo, tableRepo);
  });

  it("should allow a null tableId", async () => {
    const order = await service.create(baseRequest);

    expect(order.tableId).toBeNull();
    expect(order.items).toHaveLength(2);
    expect(repo.orders).toHaveLength(1);
  });

  it("should normalize an empty tableId to null", async () => {
    const order = await service.create({ ...baseRequest, tableId: "   " });
    expect(order.tableId).toBeNull();
  });

  it("should accept an occupied table from the same restaurant", async () => {
    await seedTable("table-1", "rest-1", "ocupada");

    const order = await service.create({ ...baseRequest, tableId: "table-1" });
    expect(order.tableId).toBe("table-1");
    expect(repo.orders[0]?.tableId).toBe("table-1");
  });

  it("should throw TableNotFoundError when the table does not exist", async () => {
    await expect(
      service.create({ ...baseRequest, tableId: "missing" }),
    ).rejects.toThrow(TableNotFoundError);
    expect(repo.orders).toHaveLength(0);
  });

  it("should throw TableNotFoundError when the table belongs to another restaurant", async () => {
    await seedTable("table-2", "rest-2", "ocupada");

    await expect(
      service.create({ ...baseRequest, tableId: "table-2" }),
    ).rejects.toThrow(TableNotFoundError);
    expect(repo.orders).toHaveLength(0);
  });

  it.each(["libre", "reservada"] as const)(
    "should throw TableNotAvailableError when the table is %s",
    async (status) => {
      await seedTable("table-1", "rest-1", status);

      await expect(
        service.create({ ...baseRequest, tableId: "table-1" }),
      ).rejects.toThrow(TableNotAvailableError);
      expect(repo.orders).toHaveLength(0);
    },
  );
});

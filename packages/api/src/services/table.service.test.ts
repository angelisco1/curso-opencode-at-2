import { describe, it, expect, beforeEach } from "vitest";
import { TableService } from "./table.service.js";
import { MockTableRepository } from "@repositories/mocks/MockTableRepository.js";
import type { Table } from "@models/table.model.js";
import {
  DuplicatedTableNumberError,
  InvalidPartySizeError,
  InvalidTableCapacityError,
  InvalidTableNumberError,
  InvalidTableStatusError,
  RestaurantIdRequiredError,
  TableNotAvailableError,
  TableNotFoundError,
} from "@errors/DomainErrors.js";

describe("TableService", () => {
  let repo: MockTableRepository;
  let service: TableService;

  const validDTO = {
    restaurantId: "rest-1",
    number: 1,
    description: "Junto a la ventana",
    capacity: 4,
  };

  const seedTable = async (overrides: Partial<Table> = {}): Promise<Table> => {
    const table: Table = {
      id: "table-1",
      restaurantId: "rest-1",
      number: 1,
      description: "Ventana",
      capacity: 4,
      status: "libre",
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:00.000Z",
      ...overrides,
    };
    await repo.save(table);
    return table;
  };

  beforeEach(() => {
    repo = new MockTableRepository();
    service = new TableService(repo);
  });

  describe("create", () => {
    it("should create a table with libre status by default", async () => {
      const result = await service.create(validDTO);

      expect(result.id).toBeDefined();
      expect(result.status).toBe("libre");
      expect(result.number).toBe(1);
      expect(result.capacity).toBe(4);
      expect(await repo.findById(result.id)).toEqual(result);
    });

    it("should create a table without description and with a normalized explicit status", async () => {
      const result = await service.create({
        ...validDTO,
        description: undefined,
        status: " OCUPADA ",
      });

      expect(result.description).toBeNull();
      expect(result.status).toBe("ocupada");
    });

    it.each([0, -1, 1.5, NaN])(
      "should reject invalid table number %s",
      async (number) => {
        await expect(service.create({ ...validDTO, number })).rejects.toThrow(
          InvalidTableNumberError,
        );
      },
    );

    it.each([0, -2, 2.5, NaN])(
      "should reject invalid capacity %s",
      async (capacity) => {
        await expect(service.create({ ...validDTO, capacity })).rejects.toThrow(
          InvalidTableCapacityError,
        );
      },
    );

    it("should require a restaurant id", async () => {
      await expect(
        service.create({ ...validDTO, restaurantId: "  " }),
      ).rejects.toThrow(RestaurantIdRequiredError);
    });

    it("should reject an invalid status", async () => {
      await expect(
        service.create({ ...validDTO, status: "cerrada" }),
      ).rejects.toThrow(InvalidTableStatusError);
    });

    it("should reject a duplicated number in the same restaurant", async () => {
      await service.create(validDTO);
      await expect(
        service.create({ ...validDTO, description: "Otra mesa" }),
      ).rejects.toThrow(DuplicatedTableNumberError);
    });

    it("should allow the same number in another restaurant", async () => {
      await service.create(validDTO);
      const result = await service.create({
        ...validDTO,
        restaurantId: "rest-2",
      });
      expect(result.restaurantId).toBe("rest-2");
    });
  });

  describe("update", () => {
    it("should update number, description, capacity and status", async () => {
      const existing = await seedTable();
      const result = await service.update("rest-1", existing.id, {
        number: 7,
        description: "Terraza",
        capacity: 8,
        status: "RESERVADA",
      });

      expect(result.number).toBe(7);
      expect(result.description).toBe("Terraza");
      expect(result.capacity).toBe(8);
      expect(result.status).toBe("reservada");
      expect(result.createdAt).toBe(existing.createdAt);
      expect(result.updatedAt).not.toBe(existing.updatedAt);
    });

    it("should preserve the current status when it is omitted", async () => {
      const existing = await seedTable({ status: "ocupada" });
      const result = await service.update("rest-1", existing.id, {
        number: 1,
        description: null,
        capacity: 6,
      });
      expect(result.status).toBe("ocupada");
    });

    it("should reject a number used by another table of the restaurant", async () => {
      await seedTable({ id: "table-2", number: 2 });
      const existing = await seedTable({ id: "table-1", number: 1 });

      await expect(
        service.update("rest-1", existing.id, {
          number: 2,
          description: null,
          capacity: 4,
        }),
      ).rejects.toThrow(DuplicatedTableNumberError);
    });

    it("should throw TableNotFoundError for another restaurant or unknown id", async () => {
      const existing = await seedTable();
      const input = { number: 1, description: null, capacity: 4 };

      await expect(
        service.update("rest-2", existing.id, input),
      ).rejects.toThrow(TableNotFoundError);
      await expect(service.update("rest-1", "missing", input)).rejects.toThrow(
        TableNotFoundError,
      );
    });
  });

  describe("delete", () => {
    it("should delete an existing table", async () => {
      const existing = await seedTable();
      await service.delete("rest-1", existing.id);
      expect(await repo.findById(existing.id)).toBeNull();
    });

    it("should throw TableNotFoundError when the table belongs to another restaurant", async () => {
      const existing = await seedTable();
      await expect(service.delete("rest-2", existing.id)).rejects.toThrow(
        TableNotFoundError,
      );
    });
  });

  describe("queries and availability", () => {
    beforeEach(async () => {
      await seedTable({
        id: "table-1",
        number: 1,
        capacity: 2,
        status: "libre",
      });
      await seedTable({
        id: "table-2",
        number: 2,
        capacity: 4,
        status: "libre",
      });
      await seedTable({
        id: "table-3",
        number: 3,
        capacity: 6,
        status: "ocupada",
      });
      await seedTable({
        id: "table-4",
        number: 4,
        capacity: 6,
        status: "reservada",
      });
      await seedTable({
        id: "table-5",
        restaurantId: "rest-2",
        number: 1,
        capacity: 8,
        status: "libre",
      });
    });

    it("should list only tables from the requested restaurant", async () => {
      const results = await service.findByRestaurantId("rest-1");
      expect(results).toHaveLength(4);
      expect(results.every((table) => table.restaurantId === "rest-1")).toBe(
        true,
      );
    });

    it("should get a table by id only within its restaurant", async () => {
      const result = await service.getById("rest-1", "table-1");
      expect(result.id).toBe("table-1");

      await expect(service.getById("rest-2", "table-1")).rejects.toThrow(
        TableNotFoundError,
      );
      await expect(service.getById("rest-1", "missing")).rejects.toThrow(
        TableNotFoundError,
      );
    });

    it("should find libre tables with enough capacity for the party size", async () => {
      const results = await service.findAvailable("rest-1", 4);
      expect(results.map((table) => table.id)).toEqual(["table-2"]);
    });

    it("should use party size 1 by default and reject invalid values", async () => {
      const results = await service.findAvailable("rest-1");
      expect(results.map((table) => table.id)).toEqual(["table-1", "table-2"]);

      await expect(service.findAvailable("rest-1", "cuatro")).rejects.toThrow(
        InvalidPartySizeError,
      );
      await expect(service.findAvailable("rest-1", 0)).rejects.toThrow(
        InvalidPartySizeError,
      );
    });
  });

  describe("updateStatus and occupy", () => {
    it("should update the status of a table", async () => {
      await seedTable();
      const result = await service.updateStatus(
        "rest-1",
        "table-1",
        " RESERVADA ",
      );
      expect(result.status).toBe("reservada");
      expect((await repo.findById("table-1"))?.status).toBe("reservada");
    });

    it("should reject an invalid status", async () => {
      await seedTable();
      await expect(
        service.updateStatus("rest-1", "table-1", "cerrada"),
      ).rejects.toThrow(InvalidTableStatusError);
    });

    it("should occupy a libre table", async () => {
      await seedTable();
      const result = await service.occupy("rest-1", "table-1");
      expect(result.status).toBe("ocupada");
      expect((await repo.findById("table-1"))?.status).toBe("ocupada");
    });

    it.each(["ocupada", "reservada"] as const)(
      "should reject occupying a %s table",
      async (status) => {
        await seedTable({ status });
        await expect(service.occupy("rest-1", "table-1")).rejects.toThrow(
          TableNotAvailableError,
        );
      },
    );

    it("should not allow operations from another restaurant", async () => {
      await seedTable();
      await expect(service.occupy("rest-2", "table-1")).rejects.toThrow(
        TableNotFoundError,
      );
      await expect(
        service.updateStatus("rest-2", "table-1", "libre"),
      ).rejects.toThrow(TableNotFoundError);
    });
  });
});

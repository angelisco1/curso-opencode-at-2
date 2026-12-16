import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { Database } from "@config/database.js";
import { SqliteTableRepository } from "./table.repository.js";
import type { Table } from "@models/table.model.js";

describe("SqliteTableRepository (Integration)", () => {
  let db: Database;
  let repo: SqliteTableRepository;

  const makeTable = (overrides: Partial<Table> = {}): Table => ({
    id: "t1",
    restaurantId: "r1",
    number: 1,
    description: "Ventana",
    capacity: 4,
    status: "libre",
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
    ...overrides,
  });

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    db = new Database();
    await db.initialize();
    repo = new SqliteTableRepository(db);

    const now = new Date().toISOString();
    await db.run(
      "INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        "r1",
        "La Trattoria",
        "Calle Mayor 10",
        "info@trattoria.com",
        "+34 612345678",
        "Carlos",
        "García",
        now,
        now,
      ],
    );
    await db.run(
      "INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        "r2",
        "Pizzería Napoli",
        "Avenida del Sol 25",
        "info@napoli.com",
        "+34 934567890",
        "Marco",
        "Rossi",
        now,
        now,
      ],
    );
  });

  beforeEach(async () => {
    await db.run("DELETE FROM tables");
  });

  afterAll(async () => {
    await db.close();
  });

  it("should save and find a table by id", async () => {
    await repo.save(makeTable());

    const found = await repo.findById("t1");
    expect(found).not.toBeNull();
    expect(found).toEqual(makeTable());
  });

  it("should update an existing table", async () => {
    await repo.save(makeTable());
    await repo.save(
      makeTable({
        number: 7,
        description: "Terraza",
        capacity: 6,
        status: "ocupada",
        updatedAt: "2026-01-02T12:00:00.000Z",
      }),
    );

    const found = await repo.findById("t1");
    expect(found?.number).toBe(7);
    expect(found?.description).toBe("Terraza");
    expect(found?.capacity).toBe(6);
    expect(found?.status).toBe("ocupada");
    expect(found?.updatedAt).toBe("2026-01-02T12:00:00.000Z");
    expect(await repo.findByRestaurantId("r1")).toHaveLength(1);
  });

  it("should find tables by restaurant id", async () => {
    await repo.save(makeTable({ id: "t2", number: 2 }));
    await repo.save(makeTable({ id: "t1", number: 1 }));
    await repo.save(makeTable({ id: "t3", restaurantId: "r2", number: 1 }));

    const results = await repo.findByRestaurantId("r1");
    expect(results.map((t) => t.id)).toEqual(["t1", "t2"]);
  });

  it("should find available tables filtering by minimum capacity", async () => {
    await repo.save(
      makeTable({ id: "t1", number: 1, capacity: 2, status: "libre" }),
    );
    await repo.save(
      makeTable({ id: "t2", number: 2, capacity: 4, status: "libre" }),
    );
    await repo.save(
      makeTable({ id: "t3", number: 3, capacity: 6, status: "libre" }),
    );
    await repo.save(
      makeTable({ id: "t4", number: 4, capacity: 8, status: "ocupada" }),
    );
    await repo.save(
      makeTable({ id: "t5", number: 5, capacity: 6, status: "reservada" }),
    );
    await repo.save(
      makeTable({
        id: "t6",
        restaurantId: "r2",
        number: 2,
        capacity: 6,
        status: "libre",
      }),
    );

    const results = await repo.findAvailableByRestaurant("r1", 4);
    expect(results.map((t) => t.id)).toEqual(["t2", "t3"]);
    expect(results.every((t) => t.status === "libre" && t.capacity >= 4)).toBe(
      true,
    );
  });

  it("should find a table by restaurant and number", async () => {
    await repo.save(makeTable({ id: "t1", number: 1 }));
    await repo.save(makeTable({ id: "t2", number: 2 }));
    await repo.save(makeTable({ id: "t3", restaurantId: "r2", number: 2 }));

    const found = await repo.findByNumber("r1", 2);
    expect(found?.id).toBe("t2");
    expect(await repo.findByNumber("r1", 9)).toBeNull();
  });

  it("should delete a table", async () => {
    await repo.save(makeTable());
    await repo.delete("t1");
    expect(await repo.findById("t1")).toBeNull();
  });

  it("should enforce unique number per restaurant", async () => {
    await repo.save(makeTable({ id: "t1", restaurantId: "r1", number: 1 }));

    await expect(
      repo.save(makeTable({ id: "t2", restaurantId: "r1", number: 1 })),
    ).rejects.toThrow();

    await expect(
      repo.save(makeTable({ id: "t3", restaurantId: "r2", number: 1 })),
    ).resolves.toBeUndefined();
  });
});

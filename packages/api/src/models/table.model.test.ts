import { describe, it, expect } from "vitest";
import { normalizeTableStatus, normalizePartySize } from "./table.model.js";
import {
  InvalidTableStatusError,
  InvalidPartySizeError,
} from "@errors/DomainErrors.js";

describe("normalizeTableStatus", () => {
  it("should accept valid table statuses", () => {
    expect(normalizeTableStatus("libre")).toBe("libre");
    expect(normalizeTableStatus("ocupada")).toBe("ocupada");
    expect(normalizeTableStatus("reservada")).toBe("reservada");
  });

  it("should normalize uppercase and surrounding spaces", () => {
    expect(normalizeTableStatus("  LIBRE  ")).toBe("libre");
    expect(normalizeTableStatus("Ocupada")).toBe("ocupada");
    expect(normalizeTableStatus("\tRESERVADA\n")).toBe("reservada");
  });

  it("should throw InvalidTableStatusError for invalid status", () => {
    expect(() => normalizeTableStatus("invalido")).toThrow(
      InvalidTableStatusError,
    );
  });

  it("should throw InvalidTableStatusError for empty status", () => {
    expect(() => normalizeTableStatus("   ")).toThrow(InvalidTableStatusError);
  });
});

describe("normalizePartySize", () => {
  it("should accept positive integers", () => {
    expect(normalizePartySize(1)).toBe(1);
    expect(normalizePartySize(4)).toBe(4);
    expect(normalizePartySize(12)).toBe(12);
  });

  it("should accept positive integers as strings", () => {
    expect(normalizePartySize("3")).toBe(3);
    expect(normalizePartySize(" 6 ")).toBe(6);
  });

  it("should reject zero", () => {
    expect(() => normalizePartySize(0)).toThrow(InvalidPartySizeError);
    expect(() => normalizePartySize("0")).toThrow(InvalidPartySizeError);
  });

  it("should reject negative numbers", () => {
    expect(() => normalizePartySize(-1)).toThrow(InvalidPartySizeError);
    expect(() => normalizePartySize("-3")).toThrow(InvalidPartySizeError);
  });

  it("should reject decimals", () => {
    expect(() => normalizePartySize(1.5)).toThrow(InvalidPartySizeError);
    expect(() => normalizePartySize("2.5")).toThrow(InvalidPartySizeError);
  });

  it("should reject text", () => {
    expect(() => normalizePartySize("cuatro")).toThrow(InvalidPartySizeError);
    expect(() => normalizePartySize("4abc")).toThrow(InvalidPartySizeError);
    expect(() => normalizePartySize("")).toThrow(InvalidPartySizeError);
  });

  it("should reject non finite values and nullish values", () => {
    expect(() => normalizePartySize(NaN)).toThrow(InvalidPartySizeError);
    expect(() => normalizePartySize(Infinity)).toThrow(InvalidPartySizeError);
    expect(() => normalizePartySize(null)).toThrow(InvalidPartySizeError);
    expect(() => normalizePartySize(undefined)).toThrow(InvalidPartySizeError);
  });
});

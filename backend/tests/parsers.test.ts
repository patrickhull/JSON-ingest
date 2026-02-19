import path from "path";
import fs from "fs";
import os from "os";
import * as XLSX from "xlsx";
import {
  detectFormat,
  flattenRecord,
  parseFile,
  extractFields,
} from "../src/parsers";

const FIXTURES = path.join(__dirname, "fixtures");

// ─── detectFormat ─────────────────────────────────────────────────────────────

describe("detectFormat", () => {
  it.each([
    [".csv",  "csv"],
    [".CSV",  "csv"],
    [".tsv",  "tsv"],
    [".TSV",  "tsv"],
    [".json", "json"],
    [".JSON", "json"],
    [".xlsx", "excel"],
    [".xls",  "excel"],
    [".ods",  "excel"],
    [".txt",  "unknown"],
    [".xml",  "unknown"],
    ["",      "unknown"],
  ] as [string, string][])(
    "detects %s → %s",
    (ext, expected) => {
      expect(detectFormat(`file${ext}`)).toBe(expected);
    }
  );
});

// ─── flattenRecord ────────────────────────────────────────────────────────────

describe("flattenRecord", () => {
  it("returns a flat object unchanged", () => {
    const input = { id: 1, name: "Alice", active: true };
    expect(flattenRecord(input)).toEqual(input);
  });

  it("flattens one level of nesting", () => {
    const input = { id: 1, address: { city: "NY", zip: "10001" } };
    expect(flattenRecord(input)).toEqual({
      id: 1,
      "address.city": "NY",
      "address.zip": "10001",
    });
  });

  it("flattens two levels of nesting", () => {
    const input = {
      id: 1,
      location: { address: { city: "Chicago", state: "IL" } },
    };
    expect(flattenRecord(input)).toEqual({
      id: 1,
      "location.address.city": "Chicago",
      "location.address.state": "IL",
    });
  });

  it("flattens three levels of nesting", () => {
    const input = {
      country: { region: { zone: { code: "NA-W" } } },
    };
    expect(flattenRecord(input)).toEqual({
      "country.region.zone.code": "NA-W",
    });
  });

  it("serializes non-empty arrays to a JSON string", () => {
    const input = { id: 1, tags: ["a", "b", "c"] };
    const result = flattenRecord(input);
    expect(result.tags).toBe('["a","b","c"]');
  });

  it("serializes empty arrays to '[]'", () => {
    expect(flattenRecord({ tags: [] }).tags).toBe("[]");
  });

  it("serializes arrays of objects to a JSON string", () => {
    const input = { items: [{ sku: "A" }, { sku: "B" }] };
    expect(flattenRecord(input).items).toBe('[{"sku":"A"},{"sku":"B"}]');
  });

  it("preserves top-level null values", () => {
    const result = flattenRecord({ id: 1, note: null, score: 0 });
    expect(result.note).toBeNull();
    expect(result.score).toBe(0);
  });

  it("preserves nested null values", () => {
    const result = flattenRecord({ meta: { version: null, source: "api" } });
    expect(result["meta.version"]).toBeNull();
    expect(result["meta.source"]).toBe("api");
  });

  it("preserves false booleans (not coerced to null)", () => {
    expect(flattenRecord({ active: false }).active).toBe(false);
  });

  it("preserves zero numeric values", () => {
    expect(flattenRecord({ stock: 0 }).stock).toBe(0);
  });

  it("preserves empty strings", () => {
    expect(flattenRecord({ notes: "" }).notes).toBe("");
  });

  it("handles a mix of flat and nested fields", () => {
    const input = {
      id: 1,
      name: "Widget",
      pricing: { msrp: 49.99, wholesale: 24.99 },
      active: true,
    };
    expect(flattenRecord(input)).toEqual({
      id: 1,
      name: "Widget",
      "pricing.msrp": 49.99,
      "pricing.wholesale": 24.99,
      active: true,
    });
  });

  it("does not produce the original nested key alongside the flattened ones", () => {
    const result = flattenRecord({ pricing: { msrp: 10 } });
    expect(result.pricing).toBeUndefined();
    expect(result["pricing.msrp"]).toBe(10);
  });
});

// ─── parseFile – CSV ──────────────────────────────────────────────────────────

describe("parseFile – CSV (flat_orders.csv)", () => {
  let records: Record<string, unknown>[];

  beforeAll(() => {
    records = parseFile(path.join(FIXTURES, "flat_orders.csv"), "csv");
  });

  it("parses exactly 10 rows", () => {
    expect(records).toHaveLength(10);
  });

  it("auto-types numeric fields", () => {
    expect(typeof records[0].order_id).toBe("number");
    expect(typeof records[0].quantity).toBe("number");
    expect(typeof records[0].unit_price).toBe("number");
    expect(typeof records[0].discount_pct).toBe("number");
  });

  it("has correct values in first row", () => {
    expect(records[0].order_id).toBe(1001);
    expect(records[0].customer_name).toBe("Alice Smith");
    expect(records[0].email).toBe("alice@example.com");
    expect(records[0].product_sku).toBe("WGT-PRO");
    expect(records[0].quantity).toBe(5);
    expect(records[0].unit_price).toBe(29.99);
    expect(records[0].discount_pct).toBe(10);
    expect(records[0].status).toBe("shipped");
    expect(records[0].order_date).toBe("2024-01-15");
  });

  it("has correct values in last row", () => {
    const last = records[9];
    expect(last.order_id).toBe(1010);
    expect(last.customer_name).toBe("Jack Kim");
    expect(last.status).toBe("delivered");
  });

  it("parses a zero-discount row correctly", () => {
    const zero = records.find((r) => r.order_id === 1002);
    expect(zero?.discount_pct).toBe(0);
  });

  it("extractFields returns all 9 expected columns", () => {
    const fields = extractFields(records);
    expect(fields).toEqual(
      expect.arrayContaining([
        "order_id", "customer_name", "email", "product_sku",
        "quantity", "unit_price", "discount_pct", "status", "order_date",
      ])
    );
    expect(fields).toHaveLength(9);
  });

  it("contains each expected status value across records", () => {
    const statuses = new Set(records.map((r) => r.status));
    expect(statuses).toContain("shipped");
    expect(statuses).toContain("pending");
    expect(statuses).toContain("delivered");
    expect(statuses).toContain("cancelled");
  });
});

// ─── parseFile – TSV ──────────────────────────────────────────────────────────

describe("parseFile – TSV (flat_customers.tsv)", () => {
  let records: Record<string, unknown>[];

  beforeAll(() => {
    records = parseFile(path.join(FIXTURES, "flat_customers.tsv"), "tsv");
  });

  it("parses exactly 8 rows", () => {
    expect(records).toHaveLength(8);
  });

  it("dynamically types boolean active field", () => {
    expect(records[0].active).toBe(true);  // "true" → true
    expect(records[2].active).toBe(false); // "false" → false
  });

  it("dynamically types numeric credit_limit", () => {
    expect(records[0].credit_limit).toBe(50000);
    expect(typeof records[0].credit_limit).toBe("number");
  });

  it("has correct vendor data in first row", () => {
    expect(records[0].vendor_id).toBe("V001");
    expect(records[0].company_name).toBe("Acme Corp");
    expect(records[0].contact_name).toBe("John Doe");
    expect(records[0].email).toBe("john@acme.com");
    expect(records[0].tier).toBe("gold");
  });

  it("has correct vendor data in last row", () => {
    const last = records[7];
    expect(last.vendor_id).toBe("V008");
    expect(last.company_name).toBe("Theta Traders");
    expect(last.active).toBe(false);
  });

  it("extractFields returns all 8 columns", () => {
    const fields = extractFields(records);
    expect(fields).toHaveLength(8);
    expect(fields).toContain("vendor_id");
    expect(fields).toContain("credit_limit");
    expect(fields).toContain("active");
  });

  it("contains all 3 tier levels", () => {
    const tiers = new Set(records.map((r) => r.tier));
    expect(tiers).toContain("gold");
    expect(tiers).toContain("silver");
    expect(tiers).toContain("bronze");
  });
});

// ─── parseFile – JSON (flat array) ───────────────────────────────────────────

describe("parseFile – JSON flat array (flat_products.json)", () => {
  let records: Record<string, unknown>[];

  beforeAll(() => {
    records = parseFile(path.join(FIXTURES, "flat_products.json"), "json");
  });

  it("parses 5 products", () => {
    expect(records).toHaveLength(5);
  });

  it("preserves flat string fields unchanged", () => {
    expect(records[0].sku).toBe("WGT-PRO");
    expect(records[0].name).toBe("Widget Pro");
    expect(records[0].category).toBe("widgets");
  });

  it("preserves flat numeric fields unchanged", () => {
    expect(records[0].msrp).toBe(49.99);
    expect(records[0].stock).toBe(150);
  });

  it("preserves boolean true", () => {
    expect(records[0].active).toBe(true);
  });

  it("preserves boolean false", () => {
    const inactive = records.find((r) => r.sku === "ACC-CBL");
    expect(inactive?.active).toBe(false);
  });

  it("preserves zero stock as 0 (not null or false)", () => {
    const outOfStock = records.find((r) => r.sku === "ACC-CBL");
    expect(outOfStock?.stock).toBe(0);
    expect(outOfStock?.stock).not.toBeNull();
    expect(outOfStock?.stock).not.toBe(false);
  });

  it("extractFields returns the 6 flat columns", () => {
    const fields = extractFields(records);
    expect(fields).toEqual(
      expect.arrayContaining(["sku", "name", "category", "msrp", "stock", "active"])
    );
  });
});

// ─── parseFile – JSON (nested objects, 1-2 levels) ───────────────────────────

describe("parseFile – JSON nested (nested_catalog.json)", () => {
  let records: Record<string, unknown>[];

  beforeAll(() => {
    records = parseFile(path.join(FIXTURES, "nested_catalog.json"), "json");
  });

  it("parses 3 products", () => {
    expect(records).toHaveLength(3);
  });

  it("flattens pricing nested object with dot-notation keys", () => {
    expect(records[0]["pricing.msrp"]).toBe(49.99);
    expect(records[0]["pricing.wholesale"]).toBe(24.99);
    expect(records[0]["pricing.currency"]).toBe("USD");
  });

  it("flattens inventory nested object", () => {
    expect(records[0]["inventory.stock"]).toBe(150);
    expect(records[0]["inventory.warehouse"]).toBe("WH-A");
    expect(records[0]["inventory.reorder_threshold"]).toBe(20);
  });

  it("flattens attributes nested object", () => {
    expect(records[0]["attributes.color"]).toBe("blue");
    expect(records[0]["attributes.material"]).toBe("aluminum");
  });

  it("serializes tags array to a JSON string", () => {
    expect(records[0].tags).toBe('["featured","bestseller"]');
    expect(records[1].tags).toBe('["budget"]');
  });

  it("removes original nested keys from the output", () => {
    expect(records[0].pricing).toBeUndefined();
    expect(records[0].inventory).toBeUndefined();
    expect(records[0].attributes).toBeUndefined();
  });

  it("retains top-level flat fields", () => {
    expect(records[0].sku).toBe("WGT-PRO");
    expect(records[0].name).toBe("Widget Pro");
    expect(records[0].active).toBe(true);
  });

  it("flattens correctly for all 3 records", () => {
    expect(records[1]["pricing.msrp"]).toBe(24.99);
    expect(records[1]["inventory.warehouse"]).toBe("WH-B");
    expect(records[2]["attributes.color"]).toBe("black");
  });

  it("extractFields includes all flattened dot-notation keys", () => {
    const fields = extractFields(records);
    expect(fields).toContain("sku");
    expect(fields).toContain("pricing.msrp");
    expect(fields).toContain("pricing.wholesale");
    expect(fields).toContain("pricing.currency");
    expect(fields).toContain("inventory.stock");
    expect(fields).toContain("inventory.warehouse");
    expect(fields).toContain("inventory.reorder_threshold");
    expect(fields).toContain("attributes.color");
    expect(fields).toContain("attributes.material");
    expect(fields).toContain("tags");
    expect(fields).toContain("active");
  });
});

// ─── parseFile – JSON (deep nesting, 3+ levels) ───────────────────────────────

describe("parseFile – JSON deep nested (deep_nested.json)", () => {
  let records: Record<string, unknown>[];

  beforeAll(() => {
    records = parseFile(path.join(FIXTURES, "deep_nested.json"), "json");
  });

  it("parses 2 location records", () => {
    expect(records).toHaveLength(2);
  });

  it("flattens address (1 level)", () => {
    expect(records[0]["address.street"]).toBe("123 Industrial Blvd");
    expect(records[0]["address.city"]).toBe("Chicago");
    expect(records[0]["address.state"]).toBe("IL");
    expect(records[0]["address.postal"]).toBe("60601");
  });

  it("flattens address.country (2 levels)", () => {
    expect(records[0]["address.country.code"]).toBe("US");
    expect(records[0]["address.country.name"]).toBe("United States");
  });

  it("flattens address.country.region (3 levels)", () => {
    expect(records[0]["address.country.region.name"]).toBe("North America");
    expect(records[0]["address.country.region.code"]).toBe("NA");
  });

  it("flattens capacity (1 level)", () => {
    expect(records[0]["capacity.total_sqft"]).toBe(50000);
  });

  it("flattens capacity.storage (2 levels)", () => {
    expect(records[0]["capacity.storage.shelving"]).toBe(20000);
    expect(records[0]["capacity.storage.bulk"]).toBe(30000);
  });

  it("does not retain any raw nested object keys", () => {
    expect(records[0].address).toBeUndefined();
    expect(records[0].capacity).toBeUndefined();
  });

  it("retains top-level scalar fields", () => {
    expect(records[0].id).toBe("LOC-001");
    expect(records[0].name).toBe("North Warehouse");
    expect(records[0].active).toBe(true);
  });

  it("flattens correctly for second record too", () => {
    expect(records[1]["address.city"]).toBe("Houston");
    expect(records[1]["address.country.region.code"]).toBe("NA");
    expect(records[1]["capacity.storage.bulk"]).toBe(45000);
  });
});

// ─── parseFile – JSON (envelope pattern) ─────────────────────────────────────

describe("parseFile – JSON envelope pattern (envelope_report.json)", () => {
  let records: Record<string, unknown>[];

  beforeAll(() => {
    records = parseFile(path.join(FIXTURES, "envelope_report.json"), "json");
  });

  it("unwraps the data array and returns 5 records (ignores meta)", () => {
    expect(records).toHaveLength(5);
  });

  it("contains period and region scalar fields", () => {
    expect(records[0].period).toBe("2024-01");
    expect(records[0].region).toBe("North");
    expect(records[0].revenue).toBe(125000);
    expect(records[0].units).toBe(450);
  });

  it("flattens nested vendor object inside each record", () => {
    expect(records[0]["vendor.id"]).toBe("V001");
    expect(records[0]["vendor.name"]).toBe("Acme Corp");
  });

  it("does not include meta-level fields in records", () => {
    expect(records[0].report).toBeUndefined();
    expect(records[0].total_records).toBeUndefined();
    expect(records[0].generated_at).toBeUndefined();
  });

  it("flattens vendor for all records", () => {
    expect(records[2]["vendor.id"]).toBe("V003");
    expect(records[4]["vendor.name"]).toBe("Delta Parts");
  });

  it("totals up revenue correctly across all records", () => {
    const total = records.reduce((sum, r) => sum + (r.revenue as number), 0);
    expect(total).toBeCloseTo(673000, 0);
  });
});

// ─── parseFile – JSON (single object, not an array) ──────────────────────────

describe("parseFile – JSON single object (single_object.json)", () => {
  let records: Record<string, unknown>[];

  beforeAll(() => {
    records = parseFile(path.join(FIXTURES, "single_object.json"), "json");
  });

  it("wraps single object in an array of length 1", () => {
    expect(records).toHaveLength(1);
  });

  it("flattens headquarters nested object", () => {
    expect(records[0]["headquarters.city"]).toBe("Seattle");
    expect(records[0]["headquarters.state"]).toBe("WA");
    expect(records[0]["headquarters.country"]).toBe("US");
  });

  it("flattens contact nested object", () => {
    expect(records[0]["contact.email"]).toBe("info@omega.com");
    expect(records[0]["contact.phone"]).toBe("206-555-0199");
  });

  it("retains top-level scalar fields", () => {
    expect(records[0].company).toBe("Omega Supplies");
    expect(records[0].founded).toBe(1998);
    expect(records[0].active).toBe(true);
  });
});

// ─── parseFile – JSON (mixed types / nulls / edge values) ────────────────────

describe("parseFile – JSON mixed types (mixed_types.json)", () => {
  let records: Record<string, unknown>[];

  beforeAll(() => {
    records = parseFile(path.join(FIXTURES, "mixed_types.json"), "json");
  });

  it("parses 3 records", () => {
    expect(records).toHaveLength(3);
  });

  it("preserves null scalar values", () => {
    expect(records[1].score).toBeNull();
    expect(records[1].notes).toBeNull();
  });

  it("preserves zero score as 0 (not null / false)", () => {
    expect(records[2].score).toBe(0);
    expect(records[2].score).not.toBeNull();
  });

  it("preserves empty string notes", () => {
    expect(records[2].notes).toBe("");
  });

  it("flattens metadata object", () => {
    expect(records[0]["metadata.source"]).toBe("api");
    expect(records[0]["metadata.version"]).toBe(2);
  });

  it("preserves nested null inside metadata", () => {
    expect(records[2]["metadata.version"]).toBeNull();
  });

  it("serializes non-empty tags array", () => {
    expect(records[0].tags).toBe('["vip","priority","reviewed"]');
  });

  it("serializes empty tags array to '[]'", () => {
    expect(records[1].tags).toBe("[]");
  });

  it("serializes single-element tags array", () => {
    expect(records[2].tags).toBe('["single"]');
  });

  it("preserves false active value", () => {
    expect(records[1].active).toBe(false);
  });
});

// ─── parseFile – Excel ────────────────────────────────────────────────────────

describe("parseFile – Excel (generated fixture)", () => {
  let tempFile: string;
  let records: Record<string, unknown>[];

  beforeAll(() => {
    const rows = [
      ["sku",     "product_name",       "category",     "msrp",  "stock", "active"],
      ["WGT-PRO", "Widget Pro",         "widgets",      49.99,   150,     true   ],
      ["WGT-LITE","Widget Lite",        "widgets",      24.99,   300,     true   ],
      ["PKG-STD", "Package Standard",   "packages",     14.99,   500,     true   ],
      ["PKG-PRO", "Package Pro",        "packages",     34.99,   75,      true   ],
      ["ACC-CBL", "Accessory Cable",    "accessories",  9.99,    0,       false  ],
      ["ACC-HUB", "USB Hub",            "accessories",  19.99,   80,      true   ],
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    tempFile = path.join(os.tmpdir(), `jsingest_test_${Date.now()}.xlsx`);
    XLSX.writeFile(wb, tempFile);
    records = parseFile(tempFile, "excel");
  });

  afterAll(() => {
    if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
  });

  it("parses 6 data rows (header excluded)", () => {
    expect(records).toHaveLength(6);
  });

  it("parses string fields correctly", () => {
    expect(records[0].sku).toBe("WGT-PRO");
    expect(records[0].product_name).toBe("Widget Pro");
    expect(records[0].category).toBe("widgets");
  });

  it("parses numeric msrp and stock", () => {
    expect(records[0].msrp).toBe(49.99);
    expect(records[0].stock).toBe(150);
  });

  it("parses boolean active field", () => {
    expect(records[0].active).toBe(true);
    expect(records[4].active).toBe(false);
  });

  it("handles zero stock correctly", () => {
    const outOfStock = records.find((r) => r.sku === "ACC-CBL");
    expect(outOfStock?.stock).toBe(0);
  });

  it("parses last row correctly", () => {
    const last = records[5];
    expect(last.sku).toBe("ACC-HUB");
    expect(last.product_name).toBe("USB Hub");
    expect(last.stock).toBe(80);
  });

  it("extractFields returns all 6 column names", () => {
    const fields = extractFields(records);
    expect(fields).toHaveLength(6);
    expect(fields).toEqual(
      expect.arrayContaining(["sku", "product_name", "category", "msrp", "stock", "active"])
    );
  });
});

// ─── extractFields ────────────────────────────────────────────────────────────

describe("extractFields", () => {
  it("returns an empty array for empty input", () => {
    expect(extractFields([])).toEqual([]);
  });

  it("returns fields from a single record", () => {
    const fields = extractFields([{ a: 1, b: 2, c: 3 }]);
    expect(fields).toEqual(expect.arrayContaining(["a", "b", "c"]));
    expect(fields).toHaveLength(3);
  });

  it("unions fields across sparse records", () => {
    const records = [
      { a: 1, b: 2 },
      { a: 3, c: 4 },
      { b: 5, d: 6 },
    ];
    const fields = extractFields(records);
    expect(fields).toEqual(expect.arrayContaining(["a", "b", "c", "d"]));
    expect(fields).toHaveLength(4);
  });

  it("samples only the first 20 records (fields in record 21+ are not included)", () => {
    // Records 0-19 have "common", records 20-24 also have "late"
    const records = Array.from({ length: 25 }, (_, i) =>
      i < 20 ? { common: i } : { common: i, late: true }
    );
    const fields = extractFields(records);
    expect(fields).toContain("common");
    expect(fields).not.toContain("late");
  });

  it("works correctly with already-flattened nested-key field names", () => {
    const records = [
      { "pricing.msrp": 49.99, "pricing.currency": "USD", sku: "X" },
    ];
    const fields = extractFields(records);
    expect(fields).toContain("pricing.msrp");
    expect(fields).toContain("pricing.currency");
    expect(fields).toContain("sku");
  });
});

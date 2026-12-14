import { HOUSEHOLD_VERSION, type Household, parseHousehold } from "./household";

/**
 * Brings a stored or imported plan to the current shape. Each version step is a pure function; the
 * result is validated by the schema. Version 1 is the first shape, so there is nothing to migrate yet.
 */
const steps: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {};

export function migrateHousehold(raw: unknown): Household {
  if (typeof raw !== "object" || raw === null) throw new TypeError("Not a WealthLab plan");
  let data = raw as Record<string, unknown>;
  let version = typeof data["version"] === "number" ? (data["version"] as number) : 0;
  if (version > HOUSEHOLD_VERSION) {
    throw new RangeError(
      `The plan comes from a newer WealthLab (format ${version}); update the app`,
    );
  }
  while (version < HOUSEHOLD_VERSION) {
    const step = steps[version];
    if (!step) throw new RangeError(`No migration from format ${version}`);
    data = step(data);
    version += 1;
  }
  return parseHousehold(data);
}

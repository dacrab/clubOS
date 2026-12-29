import { describe, expect, it } from "vitest";
import { mapDbError } from "./db-errors";

describe("mapDbError", () => {
	it("maps booking exclusion violations to a 409", () => {
		expect(mapDbError({ code: "23P01", constraint_name: "bookings_no_overlap" })).toEqual({
			status: 409,
			message: "Slot conflicts with an existing booking",
		});
	});

	it("maps unique violations by constraint name through a cause chain", () => {
		const wrapped = {
			message: "Failed query",
			cause: { code: "23505", constraint_name: "products_facility_id_name_unique" },
		};
		expect(mapDbError(wrapped)).toEqual({
			status: 409,
			message: "A product with this name already exists",
		});
	});

	it("maps check violations to 400 with a clean message", () => {
		expect(mapDbError({ code: "23514", constraint_name: "bookings_time_order" })).toEqual({
			status: 400,
			message: "End time must be after start time",
		});
	});

	it("maps product deletion FK violations", () => {
		expect(
			mapDbError({ code: "23503", constraint_name: "order_items_product_facility_fk" }),
		).toEqual({
			status: 400,
			message: "Product cannot be deleted because it has been ordered",
		});
	});

	it("maps invalid-parameter exceptions to 400 with their message", () => {
		expect(mapDbError({ code: "22023", message: "Invalid register session" })).toEqual({
			status: 400,
			message: "Invalid register session",
		});
	});

	it("ignores unrelated errors", () => {
		expect(mapDbError(new Error("boom"))).toBeNull();
		expect(mapDbError({ code: "XX000" })).toBeNull();
		expect(mapDbError(null)).toBeNull();
	});
});

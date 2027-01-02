import { it, expect } from "vitest";
import { bookSchema } from "./model";
import { millennial } from "./centuries";
it("préserve le début des dynasties en format 17 et refuse leur présence dans un ancien livre", () => {
  const b = millennial(2),
    data = { ...b, worlds: [{ ...b.worlds[0], dynasty: { since: 0 } }] };
  expect(bookSchema.safeParse(data).success).toBe(false);
  expect(
    bookSchema.parse({ ...data, format: 17 }).worlds[0].dynasty?.since,
  ).toBe(0);
  expect(
    bookSchema.safeParse({
      ...data,
      format: 17,
      worlds: [{ ...data.worlds[0], dynasty: { since: 22 } }],
    }).success,
  ).toBe(false);
});

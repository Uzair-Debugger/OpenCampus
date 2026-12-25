import { filterOptions } from "@/config";

export function label(key, value) {
  return (
    filterOptions[key].find((option) => option.id === value)?.label ||
    value ||
    ""
  );
}
export function price(amount) {
  if (
    amount == null ||
    amount === "" ||
    !Number.isFinite(Number(amount)) ||
    Number(amount) < 0
  )
    return "Price unavailable";
  return Number(amount) === 0
    ? "Free"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: Number.isInteger(Number(amount)) ? 0 : 2,
      }).format(amount);
}
export function cover(course) {
  const idx = filterOptions.category.findIndex((c) => c.id === course.category);
  return "/campus/" + (Math.max(0, idx) % 7) + ".svg";
}

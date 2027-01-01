// Turns user input into a literal search pattern. Next.js gives an array when a
// query parameter is repeated, so only the first value is used.
export const toSearchPattern = (input) => {
  const value = Array.isArray(input) ? input[0] : input;
  return String(value ?? '')
    .trim()
    .slice(0, 100)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

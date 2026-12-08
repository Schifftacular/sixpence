// Style shelves for Ideas. A style is only a filter: it picks the photo search and which blog
// stories to show. All the ideas themselves come from outside sources, credited and linked.
export type Style = { key: string; name: string; query: string };

export const STYLES: Style[] = [
  { key: "garden", name: "Garden", query: "garden wedding" },
  { key: "rustic", name: "Rustic and barn", query: "barn wedding" },
  { key: "mountain", name: "Mountain", query: "mountain wedding" },
  { key: "modern", name: "Modern and minimal", query: "minimalist wedding" },
  { key: "classic", name: "Classic", query: "classic elegant wedding" },
  { key: "boho", name: "Boho", query: "boho wedding" },
];

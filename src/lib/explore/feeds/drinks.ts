import "server-only";
import { APP_ENV } from "@/lib/env";
import { getJson } from "./http";

// Signature drink ideas from TheCocktailDB. The free test key "1" is for development only;
// production needs the one-time premium key in COCKTAILDB_API_KEY.
export type Drink = { id: string; name: string; thumb: string; glass: string; alcoholic: boolean; ingredients: string[]; instructions: string; pageUrl: string };

export function cocktailKey(): string | null {
  return process.env.COCKTAILDB_API_KEY || (APP_ENV === "production" ? null : "1");
}

export const DRINK_SEASONS: { key: string; name: string; names: string[] }[] = [
  { key: "spring", name: "Spring", names: ["French 75", "Aperol Spritz", "Bellini", "Tom Collins"] },
  { key: "summer", name: "Summer", names: ["Mojito", "Paloma", "Margarita", "Pina Colada"] },
  { key: "fall", name: "Fall", names: ["Old Fashioned", "Whiskey Sour", "Moscow Mule", "Manhattan"] },
  { key: "winter", name: "Winter", names: ["Hot Toddy", "Espresso Martini", "Negroni", "Irish Coffee"] },
];

type Raw = Record<string, string | null>;
function toDrink(d: Raw): Drink {
  const ingredients: string[] = [];
  for (let i = 1; i <= 15; i++) {
    const ing = d[`strIngredient${i}`]?.trim();
    if (ing) ingredients.push([d[`strMeasure${i}`]?.trim(), ing].filter(Boolean).join(" "));
  }
  return {
    id: d.idDrink!, name: d.strDrink!, thumb: `${d.strDrinkThumb}/medium`, glass: d.strGlass ?? "", alcoholic: d.strAlcoholic !== "Non alcoholic",
    ingredients, instructions: d.strInstructions ?? "", pageUrl: `https://www.thecocktaildb.com/drink/${d.idDrink}`,
  };
}

export async function drinksByName(names: string[]): Promise<Drink[] | null> {
  const key = cocktailKey();
  if (!key) return null;
  const found = await Promise.all(names.map(async (n) => {
    const json = await getJson<{ drinks: Raw[] | null }>(`https://www.thecocktaildb.com/api/json/v1/${key}/search.php?s=${encodeURIComponent(n)}`, { revalidate: 2592000 });
    const exact = json?.drinks?.find((d) => d.strDrink?.toLowerCase() === n.toLowerCase()) ?? json?.drinks?.[0];
    return exact ? toDrink(exact) : null;
  }));
  return found.filter((d): d is Drink => !!d);
}

/** Alcohol-free options, so every guest gets a signature drink. */
export async function mocktails(limit = 6): Promise<Drink[] | null> {
  const key = cocktailKey();
  if (!key) return null;
  const list = await getJson<{ drinks: Raw[] | null }>(`https://www.thecocktaildb.com/api/json/v1/${key}/filter.php?a=Non_Alcoholic`, { revalidate: 2592000 });
  const ids = (list?.drinks ?? []).slice(0, limit).map((d) => d.idDrink!);
  const full = await Promise.all(ids.map((id) => getJson<{ drinks: Raw[] | null }>(`https://www.thecocktaildb.com/api/json/v1/${key}/lookup.php?i=${id}`, { revalidate: 2592000 })));
  return full.map((f) => f?.drinks?.[0]).filter((d): d is Raw => !!d).map(toDrink);
}

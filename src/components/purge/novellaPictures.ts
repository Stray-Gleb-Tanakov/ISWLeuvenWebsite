/* The pictures of the novella, one for every scene. Whoever puts another file with the same name in
   src/assets/novella has replaced one: 01-blocks.webp, 02-kitchen.webp, and so on. Only the name counts,
   not the number in front of it. The prompts for them are in docs/novella-prompts.md. */

import { createNovella, FILM, type NovellaFacts, type SceneId, type Slideshow } from "@/game/purge/novella";

const files = import.meta.glob<string>("../../assets/novella/*.{jpg,jpeg,png,webp}", {
  eager: true,
  query: "?url",
  import: "default",
});

/* "../../assets/novella/01-blocks.jpg" becomes "blocks". */
export function nameOf(path: string): string {
  const file = path.split("/").pop()!.toLowerCase();
  return file.replace(/\.\w+$/, "").replace(/^\d+-/, "");
}

const pictures = new Map(Object.entries(files).map(([path, url]) => [nameOf(path), url]));

/* In these the important part is at the bottom, where the text is: the plug on the floor, the cold tea,
   the arms in the jacket, and the badge. They move up by this much of their height. */
const LIFTED: Partial<Record<SceneId, string>> = {
  "09-computer": "-20%",
  "10-window": "-12%",
  "11-plug": "-20%",
  "12-morning": "-20%",
  "13-white-room": "-16%",
  "14-glass": "-9%",
};

export function liftOf(id: SceneId): string {
  return LIFTED[id] ?? "0%";
}

/* Loads the pictures of these stories. Otherwise a slow connection shows a black screen first. All of the
   pictures together would be two megabytes, and nobody sees all of them in one run. */
export function preloadPictures(stories: Slideshow[], facts: NovellaFacts): void {
  const scenes = stories.flatMap((story) => createNovella(story, facts).map((scene) => scene.id));
  const urls = scenes.filter((id) => id !== FILM).map(pictureOf);
  if (stories.includes("alone")) urls.push(SNOW_PILED_UP, SNOW_LIT_UP, FIRST_SPARK);
  for (const url of new Set(urls)) new Image().src = url;
}

export function pictureOf(id: SceneId): string {
  return pictures.get(nameOf(id))!;
}

/* The same kitchen as 16-new-year, a few hours of snow later, and with a firework outside. The spark is only
   a small firework, without any sky. */
export const EXTRA_PICTURES = ["16-new-year-snow", "16-new-year-firework", "16-new-year-spark"];
export const [SNOW_PILED_UP, SNOW_LIT_UP, FIRST_SPARK] = EXTRA_PICTURES.map((name) => {
  return pictures.get(nameOf(name))!;
});

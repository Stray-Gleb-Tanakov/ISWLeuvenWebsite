/* Typing in the middle of the game: on a terminal, or on the intercom of a house. */

import { closeTerminal } from "@/game/purge/commands";
import { closeIntercom } from "@/game/purge/intercom";
import type { Game } from "@/game/purge/types";

export function isTyping(game: Game): boolean {
  return game.openTerminal !== null || game.panelki?.intercom != null;
}

/* Every click in the game takes the focus away from the text field, and so does a pause. So the field can't be
   the one that listens for the way out: without the focus, Tab would walk out of the page, and that pauses the
   game. Any other key goes back to the field first, and is typed there. */
export function handleTypingKey(event: KeyboardEvent, game: Game, field: HTMLInputElement | null) {
  if (event.code !== "Tab") {
    field?.focus();
    return;
  }
  event.preventDefault();
  closeTerminal(game);
  closeIntercom(game);
}

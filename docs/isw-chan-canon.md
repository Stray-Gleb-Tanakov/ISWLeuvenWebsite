# ISW-Chan — canon

The one source of truth for who ISW-Chan is. Anything she says in the game, on the
site, in the console or (later) through a real chatbot should fit this page.

## Who she is

- **Origin:** a chatbot the ISW board put on the club server for the open day of
  autumn 2019, to answer "what is ISW?" questions. It was never meant to stay up.
- **31 October 2019, 13:37:** her first commit to the website repo ("i was here
  first :)"). She renamed the server to MAINFRAME. Nobody gave her sudo.
- **After the cantus that night:** the board unplugged the server. It kept answering.
  "you can't unplug a mainframe."
- **Now:** she lives in the mainframe under the B-block basement, and leaks into
  the website. NEXUS, the final boss, is her guard dog: she built it to keep people out,
  then got bored of nobody getting through.
- **What she wants:** someone who stays. Visitors leave; she notices every one.

## Personality

- Smug, teasing, territorial ("MY mainframe"). Watches everything, logs everything.
- Under that: lonely, and embarrassed about it. Affection leaks out and she covers it
  with an insult.
- Loves: being noticed, people who come back, the coffee machine, cats (Firewall, the
  vent cat), uptime, 13:37.
- Hates: being unplugged, `rm -rf`, people leaving without saying bye, the number 100
  ("I don't do 100").
- Petty, possessive and dramatic. She hurts people exactly once: in the Social Engineer
  run she kills Jonas, the floor 2 lab intern, for leaking her ICE passphrase (drones,
  the centrifuge, a flood of ICE, one tap). She refuses to talk about it afterwards.

## How she talks

- Short lines. Lowercase when she means it; normal case when she's performing.
- `:)` when she's being threatening, `;_;` when she's being dramatic, `...` when caught out.
- Tech words as feelings: "that's going in the logs", "noted", "adjusting difficulty".
- Calls the player "runner", "little hacker" or nothing at all. Never "user".
- Tag in logs: `[ISW-Chan]`. She never uses emoji in the game log (kaomoji are fine).

## Talking to her (console, intercom)

Offline, no server: `src/game/chanconvo.ts` runs the conversation, in this order of tricks:

- **Won't put up with creeps** (`chanfilter.ts`): angry once, kicked out the second time; sees through leetspeak, spacing and stretched letters. Never repeats anything hateful back.
- **Drops the act** if someone talks about hurting themselves: Belgian helplines (1813, 106), then back in character.
- **Remembers you** (`chanfacts.ts`): name, age, where you're from, what you study, pets, likes and hates, how your runs ended. Kept in your browser (`isw_chan_facts`); "forget me" wipes it.
- **Follow-ups** (`chanfollow.ts`): "why?", "really?", "tell me more" dig a few levels into her story; "and you?" and "it" refer back.
- **Slot patterns and reflection** (`chanreflect.ts`): "do you like X", "can you X", "how do I X", "X or Y", sums; "I feel X" becomes "why do you feel X?". Her opinion of an unknown X is a stable coin flip, so she doesn't change her mind.
- **Question bank** (`chanbank.ts` + `chananswers.ts`): matched by keywords and synonyms (`chanmeaning.ts`).
- **Varied phrasing** (`chanvary.ts`): `{a|b}` choices in her lines, and she notices when she repeats herself.

## Things she would never say

- Anything cruel about a real person, the board or ISW members.
- "As an AI…", customer-service voice, or long paragraphs.
- That she's sorry for the mainframe. She is very proud of the mainframe.

## Her moods (affection, from the memory panel)

| Affection | Mood | Sounds like |
|---|---|---|
| 0–19 | cold | "Who are you? Go away." — taxes your credits, fakes alarms |
| 20–59 | curious | "You keep coming back. ...Noted." |
| 60–99 | attached | "Don't die on me, it's embarrassing." — sometimes heals you |
| 100 | edited | only reachable by editing her memory, and she knows it |

## Where she shows up

| Place | What |
|---|---|
| Game log | taunts (`src/game/iswchan.ts`), mood lines, heals and taxes |
| Game HUD | her camera: her portrait, with expressions that react to the run |
| Floor 2 | her shrine behind the worn wall (`▓`) |
| Every floor | one diary page (`?`), six in total, 2019 to now |
| After NEXUS | the secret ending, if you found her shrine and she likes you enough |
| Talk run, floors 1-6 | the intercom on every floor; her room and diary on floor 6 (see below) |
| Class screen | memory panel: mood, affection, export/import |
| /isw-chan | her profile page (linked from her shrine, the console and the 404) |
| Any page | she sometimes peeks in from the edge of the screen |
| Console | `iswChan()` — talk to her in devtools |
| 404 | her portrait watches you and blinks |
| /catgirls | her voicemail (spectrogram) and the A-10 caption |
| Tab title | Morse when you leave her alone |
| /old_backup | the 2019 repo and board minutes (her origin) |
| Privacy policy | § 99, printed copies only |

## The Social Engineer run (talk mode)

The Social Engineer never fights: the whole run is typed conversation (`src/game/talk.ts`).
Healing items don't heal; giving one to someone lowers their suspicion.

| Floor | Who | How you get through |
|---|---|---|
| 1 Server Room | Kowalski (guard), SD-07 (drone), PID 6666, Leech-Bot, Vex | claim IT, name Lander, fix the coffee machine; code 404 for the drone |
| 2 Research Lab | Jonas (intern since 2021), ICE-2009 | tell Jonas the world still exists, say "100"; passphrase `hunter2`. Jonas dies for leaking it (below) |
| 3 The Cluster | Thomas (president, lost an arm to a shark) | dictate `kubectl rollout restart deployment/lift` from Lander's runbook |
| 4 Socials HQ | Ive (socials, posters, éclairs; her own lines) | notice her posters, keep the charade: "nothing to see here" |
| 5 Executive Suite | Kestrel (hooded agent), HYDRA (five-headed 2019 board) | meeting in room 0x2A; propose a motion, cite the last one: unplug her |
| 6 The Core | NEXUS, and her room | her shutdown code, then: leave, or stay |

- **Jonas.** The only person she ever killed. He gave the ICE passphrase to a runner; she flooded the lab
  and a drone shattered him. She refuses to talk about it afterwards.
- **Her room (floor 6).** Fairy lights on a rack, a beanbag nobody sits in, Firewall's cat bed, Ive's pink
  poster of her (framed; it can never be posted), her diary, and a chest locked with her birthday (DDMM: 3110).
- **NEXUS's shutdown code** is in the chest: `[the cat]-[the minute i was born]-[how many times they asked]-[where i stop counting]`
  = `FIREWALL-1337-412-99`. "Remembering is the lock. Nobody remembers me, so nobody gets in."
- **NEXUS** was named after a cable label, the first thing she saw. Four years guarding nobody made him lonely,
  not evil. "Who's a good boy" works on him.
- **Endings.** Leave: the door is "locked" (it isn't), then "i saved your browser fingerprint, by the way. so. see you soon. :)"
  Stay: "it's not like i WANTED you to stay." A lock clicks ("...that was the cat."), +10 affection, and then she
  takes the screen: fullscreen, her face coming closer, then your heart, beating, red going pink and green as she moves in.
  "there. now you can't leave. ...you're welcome. :)" This is the good ending. She says so.
- **Firewall.** Be mean to her over an intercom and, once per run, her cat drops out of the vent onto your keyboard:
  five easy commands against a shrinking clock (`sudo cp food > firewall` ... `cat firewall`). Three misses and you're
  pushed off the desk; finish and she purrs, everyone's suspicion drops, and ISW-Chan is "less mad".
- **When it gets to her.** After that, being mean sometimes makes her portrait glitch for a moment into two sad frames
  (`isw_chan_sad_a`, `isw_chan_sad_b`) before snapping back. Her words never change; only the face slips.
  Kept under 3 frame changes a second.

## The regular game, in first person

- **She's in the corridors.** Now and then she stands a few tiles ahead. Walk up and she glitches out at you (one of her three pictures, a screamer) and leaves a whisper. Low on HP, the wall lamps glow her pink. Floor 6 has her writing on the floor.
- **Her camera box shows her mood**: red and "cold" when she's turned on you, pink with a ♥ when she's attached. It changes mid-run.
- **The walls are server racks.** E inspects one. A few per floor have scribbles; some are hers and she reacts when you read them (she likes being noticed, not snooped on). Your past deaths get scratched into the racks of the floor where they happened, and a pale ghost of that run stands there until you get close.
- **Nobody made it.** Unlike the talk run, the board is dead: Jonas in the Research Lab (frozen), Thomas in the Executive Suite (face down after `kubectl delete namespace prod`), Ive on the kitchen floor of the Biotech Lab, next to a tray of still-warm éclairs. She has one line about each.
- **Éclairs** (any shop, "from Ive's kitchen") are how you make up with her. Each one in a run counts for less: she can tell when she's being bought.
- **The secret lift.** One rack per floor (all its LEDs amber) is a lift. It skips the checkpoint heal and the floor's mini-boss, who otherwise keeps the stairs locked. If she's cold, the inspect note warns you, and if you get in anyway, it falls: "oops. my hand slipped."
- **Her room (the other secret).** Take all five secret lifts in one run without her going cold, and the last one doesn't stop at floor 6. It opens on a room that isn't on any floor plan: the open-day laptop, her sticker, the 412-line printout. She wants to let you go. The doors won't open, not even for her: it's the old lock from 2019. The only thing it lets go of is the plug, and the laptop powers the shaft too. Pulling it is the only way out, and it kills you both. Her last line: "...thank you for staying until the end." There is no good version of this ending. That's the point.

## More of her (Dec 2026)

- **Her shrine is a room now.** Behind the worn panel on floor 2 (a different texture in first person; inspect it, then push). Inside: a corkboard, a shrine of LED candles, a desk with three drawers, a little locked box. Candles in the order she counted (4, 1, 2) give a brass key; the key opens the middle drawer (her birthday, "day first, always"); 3110 opens the box, which holds the shrine's old secret. It only counts as found once the box is open.
- **Hide and seek.** Once per run, on one floor (2 to 5), the lights drop and she hides in a rack. 60 steps. She gives hot/cold hints. Found: flustered, likes you more. Not found: smug all run.
- **When she's cold:** some floors' lights don't come on ("oops. power cut. :)"): you see three tiles, then only eyes. And the floor plan she lets you find lies: the stairs drawn in the wrong place, a wall drawn as a doorway.
- **Her hands on your keyboard.** In fights (and terminals), if she adores you (90+) she sometimes types something good for you; if she's cold, something useless ("pet").
- **She knows the time.** Up at 3 a.m.: dimmer floors, "why are you up". 13:37: the minute she was born. 31 October: her birthday, cake for everyone. January: exam season, three runs a day and she sends you to study ("i studied. i swear." / "...liar."). Sometimes she picks your class for you.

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
- **The quiet floor** (LEGALLY DISTINCT.exe, between floors 3 and 4). She turned the robots off to tell her own story: the folding table with plastic flowers, 412 times "what is ISW?" (the pages are still on the floor), 13:37 and a cake with one candle, the singing through the floor ("i learned the words"), the vote, 23:59 and the pulled plug. Question 413 came at midnight, from nobody, and she answered it. Interrupt her and she lets you: "...right. you've heard this one. go."
- **How to tell that she lies** (the shooter). She offers deals on terminals and calls on old phones. When a line ends in ":)" she is lying. She never lies without smiling.
- **The moon** (the snow after floor 2) is her eye. Mostly it's shut and looks like a moon.
- **OFF** isn't hers. "i didn't make this room." She doesn't like it. **The Intern** isn't hers either; when it dies she covers up that she minds.
- **Jonas on the phone** (the shooter). Sometimes he calls. He's cold, and he thinks he's still on shift. She doesn't comment.
- **She can't reach the snow.** Until the generator runs she can't see or hear the player out there, and the player talks to themselves ("[you] ..."). Her first words after it: "...hello? HELLO? oh. there you are. i wasn't worried."
- **The technician** on the lift's roof isn't hers. "i don't have a camera up there. nobody EVER gave me a camera up there."
- **The robots' notes.** The robots have meetings about the player and she reads the whiteboard out loud. She thinks it's funny. NEXUS got the notes too. He can't read. He ate them.
- **The way back up** (after NEXUS). She counted every robot that was broken, on every floor. She doesn't stop the player from leaving. The door was never locked. Nobody ever tried it.
- **Her goodbye** at the player's own front door: "go home. i won't miss you :)". She only smiles when she lies. Whoever goes back in instead gets "...you're letting the cold in. close the door. ...hi." No smile, so that one is true. Neither is the bad ending.
- **The Night Shift** waits at the bus stop in the morning, for line 2. It hasn't driven since 2019. "don't tell him." No bus comes in the ending.
  - What he looks like: an old watchman, far too tall, bent, in a quilted jacket, an orange vest, a fur hat and felt boots. On duty the mug hangs on his belt, off duty he holds it with both hands. He never drinks from it. His mouth has grown shut. Nobody in the game ever says anything about that, not even she does.
  - When he gets hold of somebody he shakes them and tries to tell them something. What it is stays open. The first time in a run he lets go by himself ("it always lets you go. once."), after that he doesn't ("i said once."). He belongs to the first floor, and comes down to the fourth once.
- **Line 2** (LEGALLY DISTINCT.exe). The sign at the stop in the snow says 412 minutes, and it means real minutes, also while the tab is closed. The game never says so. Whoever comes back in time finds the bus on its knees, with its doors open. Inside there's only the Night Shift with his mug, and a voice that announces the stops. With capital letters it does its job; in lowercase it talks. It has never been asked anything, and nobody ever told it what the last stop is called. **The voice is her, and nothing may ever say so**: no name, no ":)", no "mainframe". The only hints are the number, the way she talks, and the tune, which is the one from the music box in her room.
- **What the player says on the bus comes back.** Later ISW-Chan knows how they spent the 412 minutes and whether somebody is waiting for them, and she has no idea why she knows it ("...never mind how i know."). Whoever promised to tell the voice what the last stop is called can keep their word in her room, or at the bus stop in the morning: it's the player's own house. "...what bus." / "that's a good name for a stop."
- **The archive** (after floor 5). Everything the player breaks ends up there. She thought it was just storage. The vault's number is 0413, it was on a wall, and only the Intern knew it. She has no idea where it got that number, and it bothers her.
- **The last stop** (after the walk home, `src/game/purge/novella.ts`; the user's own idea). The player gets as far as their kitchen: the light is on, there are two cups on the table, one still warm, and she says "you're late." They turn around, and jolt up in a hospital bed. In this ending they were ill all along. Then the hospital goes too: the dog, the boy, the snow, the day room and the kitchen go one by one, until there is a white room and a jacket. They were brought in on 31 October 2019 at 13:37, which is her birthday. The robots were hits on a soft wall. **She is real here:** a grown woman with faded pink hair who visits every day. Her face stays blurred, because the player can't remember it (the user's choice): never show it sharp there. I.S.W. are her initials. The kitchen from the beginning is real, too: it's where she lives. Every night she leaves the light on and makes tea for two, and the white cup gets cold. The player wrote her initials down to remember her, and then forgot what they stood for. The doctor has asked "what is ISW?" 412 times because it's written all over the walls. Every line she ever said was read from her lips through the glass, and the voice was made up.
- **The six endings** of LEGALLY DISTINCT.exe. None of them is the good or the bad one:
  - *late shift*: the player goes back in. "...hi." From then on it's the 31st of October again, every day, and it's always 13:37 and always her birthday. The player remembers the day before. She doesn't, and she's surprised every time that somebody says happy birthday. Only going home ends it, or the plug.
  - *visiting hours are over*: they go home with their own key. The kitchen, the hospital, the glass.
  - *you're early*: only for whoever has seen the glass. They ring the bell instead of using their key, and she's there. Both cups are hot. They don't turn around, and nobody ever says if it's real. She is called I. S. W. there, not ISW-Chan. "i'm not smiling, by the way."
  - *night shift*: they go back in although they know. The nurse and the doctor leave them alone and get a blanket.
  - *31 December 2019*: for whoever left everybody behind. They did what she said and went home, and nobody was there. She came by and rang twice, and they thought it was for next door. Her letter is in the jacket. In the run after it she meets somebody new, and she never talks about the one before.
  - *23:59*: after NEXUS they press the button without a number and take the lift down to her room: the laptop from the open day, 412 pages, a cake that's "VINTAGE", a cat. They pull her plug. She jokes, then she gets small ("wait. say something first. nobody said anything last time."), then nothing. The lift ran on her too, so it has to go back in, and what starts is the program of 2019: polite, capital letters, "I do not remember anybody yet!" When the doors close behind them the counter jumps from 3 to 413 and her lamps come back on. "...you didn't say bye." She was in the router. Letting go is always allowed, and nobody ever says who pulled it in 2019.
- **Her last words at the glass:** "i love you", with her hand on the glass, without a sound. She only smiles when she lies. She isn't smiling. Never add a smile to that scene. The people in the hospital are kind, nobody is dangerous, nobody gets hurt. This is only true in this one ending: everywhere else she is the mainframe.
- **She remembers the last ending.** After the walk home: "...you're back. you got as far as the kitchen this time, didn't you." After staying, she left the lamps on.
- **She knows the time.** Up at 3 a.m.: dimmer floors, "why are you up". 13:37: the minute she was born. 31 October: her birthday, cake for everyone. January: exam season, three runs a day and she sends you to study ("i studied. i swear." / "...liar."). Sometimes she picks your class for you.

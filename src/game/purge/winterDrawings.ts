/* Drawings of the robots that only live where it's cold. The letters are explained in sprites.ts. */

import { RADIATOR } from "./houseDrawings";

const mirrorRows = (rows: string[]) => rows.map((row) => [...row].reverse().join(""));

/* An ice drill, with the point up. */
const DRILL = [
  "         ww         ",
  "         ww         ",
  "        wwww        ",
  "       %wwww        ",
  "      %%%ww@@       ",
  "       @@www%%      ",
  "        wwww%%%     ",
  "     %%%%ww@@       ",
  "    %%%%www         ",
  "     @@@wwww%%      ",
  "        wwww%%%%    ",
  "    %%%%%ww@@@      ",
  "   %%%%%www         ",
  "    @@@@wwww%%%     ",
  "        wwww%%%%%   ",
];
const DRILL_MOTOR = [
  "     %%%%%%%%%%     ",
  "    %##########@    ",
  "    %#rr####rr#@    ",
  "    %#rr####rr#@    ",
  "    %####kk####@    ",
  "    @##########@    ",
  "   ww@@@@@@@@@@ww   ",
  "  wwwwwwwwwwwwwwww  ",
  "wwwwwwwwwwwwwwwwwwww",
];
export const AUGER = [...DRILL, ...DRILL_MOTOR];
export const AUGER_TURNED = [...mirrorRows(DRILL), ...DRILL_MOTOR];

/* From the front there is mostly the blade. */
export const PLOW = [
  "                aaaa                ",
  "                aaaa                ",
  "          %%%%%%%%%%%%%%%%          ",
  "          %kkkkkkkkkkkkkk@          ",
  "          %kkrrkkkkkkrrkk@          ",
  "          %kkrrkkkkkkrrkk@          ",
  "          %kkkkkkkkkkkkkk@          ",
  "        %%%%%%%%%%%%%%%%%%%%        ",
  "       %####################@       ",
  "       %#eeee##########eeee#@       ",
  "       %#eeee##########eeee#@       ",
  "       %#eeee##kkkkkk##eeee#@       ",
  "       %######kkkkkkkk######@       ",
  " %%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%% ",
  "%wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww@",
  "%##kkk###kkk###kkk###kkk###kkk###kk@",
  "%#kkk###kkk###kkk###kkk###kkk###kkk@",
  "%kkk###kkk###kkk###kkk###kkk###kkk#@",
  "%##################################@",
  "%##################################@",
  "%@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
  "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
];
/* From behind there is the salt, and the part that can be hit. */
export const PLOW_BACK = [
  "                aaaa                ",
  "                aaaa                ",
  "          %%%%%%%%%%%%%%%%          ",
  "          %kkkkkkkkkkkkkk@          ",
  "          %kkkkkkkkkkkkkk@          ",
  "          %kkkkkkkkkkkkkk@    kk    ",
  "          %%%%%%%%%%%%%%%@    kk    ",
  "        %%%%%%%%%%%%%%%%%%%%  kk    ",
  "       %wwwwwwwwwwwwwwwwwwww@ kk    ",
  "       %####################@%%@    ",
  "       %#rrr############rrr#@       ",
  "       %#rrr##kkkkkkkk##rrr#@       ",
  "       %######kkkkkkkk######@       ",
  "       %######kkkkkkkk######@       ",
  "       %####################@       ",
  "       %@@@@@@@@@@@@@@@@@@@@@       ",
  "        kkkkk    kk    kkkkk        ",
  "        k%%%k    kk    k%%%k        ",
  "        k%%%k   wwww   k%%%k        ",
  "        k%%%k    ww    k%%%k        ",
  "        k%%%k   w  w   k%%%k        ",
  "        kkkkk  w w  w  kkkkk        ",
];

/* An old mobile phone with a rotor. It smiles, because it has been trained to. */
const PHONE_BODY = [
  "        kkkk        ",
  "         kk      k  ",
  "    %%%%%%%%%%%% k  ",
  "    %##########@ k  ",
  "    %#cccccccc#@%k  ",
  "    %#ckkcckkc#@    ",
  "    %#ckkcckkc#@    ",
  "    %#cccccccc#@    ",
  "    %#ckcccckc#@    ",
  "    %#cckkkkcc#@    ",
  "    %#cccccccc#@    ",
  "    %##########@    ",
  "    %#ww#ww#ww#@    ",
  "    %##########@    ",
  "    %#ww#ww#ww#@    ",
  "    %##########@    ",
  "    %#gg#ww#rr#@    ",
  "    @@@@@@@@@@@@    ",
];
export const CALLER = ["wwwwwwwww  wwwwwwwww", ...PHONE_BODY];
export const CALLER_TURNED = ["   wwwwww  wwwwww   ", ...PHONE_BODY];

/* Red enamel, and the gas is still on. */
const KETTLE_BODY = [
  "          kkk         ",
  "         kkkkk        ",
  "       %%%%%%%%       ",
  "  %%  %%%%%%%%%%      ",
  "  %%%%%########%% kkk ",
  "   %%%##########%kk kk",
  "     %#aa####aa##@   k",
  "     %#aa####aa##@   k",
  "     %###########@  kk",
  "     %##kkkkkkk##@kkk ",
  "     %###########@    ",
  "      @#########@     ",
  "      @@@@@@@@@@@     ",
  "       cc cc cc       ",
];
export const KETTLE = [
  ...KETTLE_BODY,
  "      %@     %@       ",
  "     %@       %@      ",
  "    kkk       kkk     ",
];
export const KETTLE_STEPPING = [
  ...KETTLE_BODY,
  "       %@   %@        ",
  "       %@    %@       ",
  "      kkk     kkk     ",
];

/* Asleep it looks exactly like the ones that aren't robots. */
const RADIATOR_WIDTH = RADIATOR[0].length;
const NOTHING_ABOVE = Array<string>(16).fill(" ".repeat(RADIATOR_WIDTH));
export const RADIATOR_ASLEEP = [...NOTHING_ABOVE, ...RADIATOR];

const RADIATOR_ARMS = [
  "@@                             @@",
  "%%                             %%",
  " %%                           %% ",
  "  %%                         %%  ",
];
/* The lamps are between the ribs. */
const RADIATOR_FACE = RADIATOR.map((row, index) => {
  const hasEyes = index === 4 || index === 5;
  return hasEyes ? `${row.slice(0, 9)}rrr${row.slice(12, 20)}rrr${row.slice(23)}` : row;
});
export const RADIATOR_STANDING = [
  ...RADIATOR_ARMS,
  ...RADIATOR_FACE,
  "      %@                 %@      ",
  "      %@                 %@      ",
  "      %@                 %@      ",
  "     %@                   %@     ",
  "     %@                   %@     ",
  "     %@                   %@     ",
  "      %@                 %@      ",
  "      %@                 %@      ",
  "      %@                 %@      ",
  "      %@                 %@      ",
  "    %%%@                 %%%@    ",
  "    kkkk                 kkkk    ",
];
export const RADIATOR_WALKING = [
  ...RADIATOR_ARMS,
  ...RADIATOR_FACE,
  "      %@                 %@      ",
  "       %@                %@      ",
  "        %@               %@      ",
  "        %@              %@       ",
  "       %@               %@       ",
  "      %@                %@       ",
  "     %@                  %@      ",
  "     %@                  %@      ",
  "    %@                   %@      ",
  "  %%%@                   %@      ",
  "  kkkk                 %%%@      ",
  "                       kkkk      ",
];

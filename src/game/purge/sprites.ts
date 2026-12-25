/* The drawings of robots and items. Each letter is a material, so a drawing can be lit and scaled:

     #  body         %  light side of the body    @  dark side of the body
     k  black        w  steel                     space  see-through
     r a g c p  lamps: red, amber, green, cyan, pink */

import type { Color } from "./screen";
import type { ItemKind, RobotKind } from "./types";

export interface Sprite {
  frames: string[][];
  color: Color;
  /* Size in tiles. */
  width: number;
  height: number;
}

/* Makes every row as long as the longest one. */
function padRows(rows: string[]): string[] {
  const length = Math.max(...rows.map((row) => row.length));
  return rows.map((row) => row.padEnd(length));
}

function createSprite(color: Color, width: number, height: number, ...frames: string[][]): Sprite {
  return { frames: frames.map(padRows), color, width, height };
}

const SWEEPER = [
  "            ww            ",
  "            ww            ",
  "           www            ",
  "           www            ",
  "           kkk            ",
  "        %%%kkk%%%%        ",
  "    %%%%%%%kkk%%%%%%%%    ",
  "  %%%%%##########%%%%%%%  ",
  " %%%####rr######rr####%%% ",
  "%%######rr######rr######%%",
  "@@@@@@@@@@@@@@@@@@@@@@@@@@",
  " @@@kkkkkkkkkkkkkkkkkk@@@ ",
  "   kk    kk    kk    kk   ",
];
const DRONE = [
  "wwwwwwwww          wwwwwwwww",
  "    kk                kk    ",
  "    %%    %%%%%%%%    %%    ",
  "    %%%%%%%%%%%%%%%%%%%%    ",
  "      %%##########%%        ",
  "     %####kkkkkkkk####%     ",
  "     %###kkkrrrrkkk###%     ",
  "     %###kkrrrrrrkk###%     ",
  "     %###kkkrrrrkkk###@     ",
  "     @####kkkkkkkk####@     ",
  "      @@@@@@@@@@@@@@@@      ",
  "         @@@@@@@@@@         ",
  "           kwwk             ",
  "           kwwk             ",
];
const WALKER = [
  "%%%%%%%%%%%%%%%%%%%%%%",
  "%####################@",
  "%#kkkkkkkkkkkkkkkkkk#@",
  "%#kkrrrkkkkkkkkrrrkk#@",
  "%#kkrrrkkkkkkkkrrrkk#@",
  "%#kkkkkkkkkkkkkkkkkk#@",
  "%####################@",
  "%#wwwwwwwwwwwwkkgkgk#@",
  "%#wwwwwwwwwwwwkkkkkk#@",
  "%####################@",
  "%#wwwwwwwwwwwwkkakgk#@",
  "%#wwwwwwwwwwwwkkkkkk#@",
  "%####################@",
  "%#wwwwwwwwwwwwkkgkkk#@",
  "%#wwwwwwwwwwwwkkkkkk#@",
  "%####################@",
  "%#kkkkkkkkkkkkkkkkkk#@",
  "@@@@@@@@@@@@@@@@@@@@@@",
];
const WALKER_LEGS_TOGETHER = [
  "   %%#@        %%#@   ",
  "   %%#@        %%#@   ",
  "  %%#@          %%#@  ",
  "  %%#@          %%#@  ",
  " %%%##@        %%%##@ ",
  " kkkkkk        kkkkkk ",
];
const WALKER_LEGS_STEPPING = [
  "   %%#@        %%#@   ",
  "    %%#@      %%#@    ",
  "    %%#@      %%#@    ",
  "   %%#@        kkkkk  ",
  "  %%%##@              ",
  "  kkkkkk              ",
];
const PRINTER = [
  "       wwwwwwwwwwww       ",
  "       wwwwwwwwwwww       ",
  "       wwwwwwwwwwww       ",
  "  %%%%%%%%%%%%%%%%%%%%%%  ",
  " %######################@ ",
  " %##kkkkkkkkkkkk##aa#gg#@ ",
  " %##krrkkkkkkrrk########@ ",
  " %##kkkkkkkkkkkk########@ ",
  " %######################@ ",
  "%%%%%%%%%%%%%%%%%%%%%%%%%%",
  "%#kkkkkkkkkkkkkkkkkkkkkk#@",
  "%#kkkwwwwwwwwwwwwwwwwkkk#@",
  "%########################@",
  "%##@@@@@@@@@@@@@@@@@@@@##@",
  "%##@@@@@@@@@kk@@@@@@@@@##@",
  "@@@@@@@@@@@@@@@@@@@@@@@@@@",
  "  kk                  kk  ",
];
const COURIER = [
  "    aaaaaaaaaaaa    ",
  "    a##########a    ",
  "    a####aa####a    ",
  "    a###aaaa###a    ",
  "    a####aa####a    ",
  "    a##########a    ",
  " %%%%%%%%%%%%%%%%%% ",
  " %##gg##########gg@ ",
  " %################@ ",
  " @@@@@@@@@@@@@@@@@@ ",
  "   kkkk      kkkk   ",
];

function withLastRow(rows: string[], lastRow: string): string[] {
  return [...rows.slice(0, -1), lastRow];
}

function withFirstRow(rows: string[], firstRow: string): string[] {
  return [firstRow, ...rows.slice(1)];
}

/* A big dog made of spare parts. */
const NEXUS_HEAD = [
  "   %                        @   ",
  "   %%                      #@   ",
  "   %#%                    %#@   ",
  "   %##%                  %##@   ",
  "   %#k#%                %#k#@   ",
  "   %#kk#%%%%%%%%%%%%%%%%#kk#@   ",
  "   %##k###################k#@   ",
  "    %#######################@   ",
  "    %#kkkkk#########kkkkk###@   ",
  "    %#krrrkk#######kkrrrk###@   ",
  "    %##krrrk#######krrrk###@    ",
  "     %##kkkk##%%%##kkkk###@     ",
  "      %######%%%%%#######@      ",
  "       %####%kkkkk%#####@       ",
  "       %###%#kkkkk#%####@       ",
  "        %##%##kkk##%###@        ",
];
const JAW_SHUT = [
  "        %#wkwkwkwkwkw#@         ",
  "         %############@         ",
  "          @@@@@@@@@@@@          ",
];
const JAW_OPEN = [
  "        %#wkwkwkwkwkw#@         ",
  "        %#kkkkrrrkkkk#@         ",
  "        %#kkkrrrrrkkk#@         ",
  "         %#wkwkwkwkw#@          ",
  "          @@@@@@@@@@@           ",
];
const NEXUS_BODY = [
  "     %%%%%%aaaaaaaaaa%%%%%%    ",
  "   %%%#######wwww######%%%@@   ",
  "  %%#####################@@@  ",
  "  %#####@@@########@@@####@@  ",
  "  %####@  %########@  @###@@  ",
  "  %###@    %%####@@    %##@   ",
  "  %###@                %##@   ",
  "  %###@                %##@   ",
  " %%###@@              %%##@@  ",
  " wkwkwk               wkwkwk  ",
];
const NEXUS_LYING = [
  "                                          ",
  "    %%%            %%%                    ",
  "   %###%%%%%%%%%%%%###%   %%%%%%%%%%%%%   ",
  "   %####################%%##############%% ",
  "  %###kkkkk####kkkkk####%################@@",
  "  %####################@%################@@",
  "  %######kkkkkk########@%################@ ",
  "   @%#####kkkk#######@@#################@@ ",
  "%%%%%%%%%%%%%%%%%%%%%%%%#######%%%%%%%%@@@ ",
  "wkwkw@@@@@@@@@@@wkwkw@@@@@@@@@@@@wkwkw@@   ",
];

/* The Night Shift: far too tall, long arms, an old safety vest. */
const NIGHT_HEAD = [
  "        %%%%%%        ",
  "       %######@       ",
  "       %kk##kk@       ",
  "       %ka##ak@       ",
  "       %######@       ",
  "        @kkkk@        ",
  "         @##@         ",
  "    %%%%%%##%%%%%%    ",
  "   %##aa######aa##@   ",
  "   %#@#aa####aa#%#@   ",
];
const NIGHT_ARMS_DOWN = [
  "   %#@##aaaaaa##%#@   ",
  "   %#@%########@%#@   ",
  "   %#@%#wwwwww#@%#@   ",
  "   %#@%########@%#@   ",
  "   %#@ %######@ %#@   ",
  "   %#@ %######@ %#@   ",
  "   %#@ %#@  %#@ %#@   ",
  "   www %#@  %#@ www   ",
  "  w w wk#@  %#kw w w  ",
];
const NIGHT_ARM_OUT = [
  "   %#@##aaaaaa##%#@   ",
  "  %#@ %########@ %#@  ",
  " %#@  %#wwwwww#@ %#@  ",
  "%#@   %########@  %#@ ",
  "www    %######@   %#@ ",
  "w w w  %######@   www ",
  "       %#@  %#@  w w w",
  "       %#@  %#@       ",
  "       %#@  %#@       ",
];
const NIGHT_LEGS = [
  "       %#@  %#@       ",
  "       %#@  %#@       ",
  "       %#@  %#@       ",
  "       %#@  %#@       ",
  "      kkkk  kkkk      ",
];

/* A knot of network cables on six legs, with teeth. */
const CRAWLER = [
  "   %%      %%%%%%      %%   ",
  "  %  %%  %%######%%  %%  %  ",
  " %     %%##########%%     % ",
  "%      %####kkkk####%      %",
  "%   %%%%##kkkkkkkk##%%%%   %",
  "%  %    @#kwkwwkwk#@    %  %",
  "@ @   %% @kkkkkkkk@ %%   @ @",
  "@ @  @    @@wkkw@@    @  @ @",
  "w w  w                w  w w",
];
const CRAWLER_STEPPING = [
  "    %%     %%%%%%     %%    ",
  "   % %%  %%######%%  %% %   ",
  "  %    %%##########%%    %  ",
  "  %    %####kkkk####%    %  ",
  " %  %%%%##kkkkkkkk##%%%%  % ",
  " % %    @#kwkwwkwk#@    % % ",
  "@  @ %%  @kwkkkkwk@  %% @  @",
  "@  @ @    @@kkkk@@    @ @  @",
  "w  w  w              w  w  w",
];

/* A computer mouse. The cable is its tail. */
const MOUSE = [
  "         kkk ",
  "  %%%%%%%  kk",
  " %##kk###%  k",
  "%###kk####@kk",
  "%#w########@ ",
  " @@@@@@@@@@  ",
];

const VENDING_TOP = [
  "%%%%%%%%%%%%%%%%%%%%",
  "%#cccccccccccccccc#@",
  "%#cccccccccccccccc#@",
  "%##################@",
  "%#krrkkggkkaak#####@",
  "%#krrkkggkkaak#ww##@",
  "%#kkkkkkkkkkkk#ww##@",
  "%#kppkkcckkrrk#####@",
  "%#kppkkcckkrrk#rr##@",
  "%#kkkkkkkkkkkk#rr##@",
  "%#kaakkrrkkggk#####@",
  "%#kaakkrrkkggk#####@",
  "%#kkkkkkkkkkkk#####@",
  "%##################@",
];
const VENDING_FLAP_SHUT = ["%##@@@@@@@@@@@@@@##@", "%##@@@@@@@@@@@@@@##@"];
const VENDING_FLAP_OPEN = ["%##kkkkkrrrrkkkkk##@", "%##kkkkkrrrrkkkkk##@"];
const VENDING_BOTTOM = [
  "%##################@",
  "@@@@@@@@@@@@@@@@@@@@",
  "  kk            kk  ",
];

/* Carries a piece of brick wall in front of it. */
const FIREWALL_FRONT = [
  "       %%%%%%%%       ",
  "       %#rkkr#@       ",
  "       @######@       ",
  " %%%%%%%%%%%%%%%%%%%% ",
  " %#####k#######k####@ ",
  " %#####k#######k####@ ",
  " kkkkkkkkkkkkkkkkkkkk ",
  " %##k#######k#######@ ",
  " %##k#######k#######@ ",
  " kkkkkkkkkkkkkkkkkkkk ",
  " %#####k#######k####@ ",
  " %#####k#######k####@ ",
  " kkkkkkkkkkkkkkkkkkkk ",
  " %##k#######k#######@ ",
  " %##k#######k#######@ ",
  " @@@@@@@@@@@@@@@@@@@@ ",
];
const FIREWALL_LEGS = ["     www      www     ", "    kkkk      kkkk    "];
const FIREWALL_LEGS_STEPPING = ["      www    www      ", "     kkkk      kkkk   "];
/* From behind there is no wall: just a robot with its cables out. */
const FIREWALL_BACK = [
  "       wwwwwwww       ",
  "       wwwwwwww       ",
  "       kwwwwwwk       ",
  " kk   wwwwwwwwww   kk ",
  " kk  wwwkkkkkkwww  kk ",
  " kwwwwwwkrrrrkwwwwwwk ",
  " kk  wwwkrrrrkwww  kk ",
  " kk   wwkrrrrkww   kk ",
  " kk   wwkrrrrkww   kk ",
  " kk   wwkkkkkkww   kk ",
  "      wwwwwwwwww      ",
  "      kwwkkkkwwk      ",
  "       wwwwwwww       ",
  "       www  www       ",
  "       www  www       ",
  "       www  www       ",
];

const PROJECTOR = [
  "    %%%%%%%%%%%%    ",
  "  %%############@@  ",
  " %######wwww#####@@ ",
  " %#####wccccw####@@ ",
  " %#####wccccw####@@ ",
  " %######wwww###gg@@ ",
  "  @@@@@@@@@@@@@@@@  ",
  "    kk        kk    ",
];

const WALKER_WIDTH = 0.72;
const NEXUS_COLOR: Color = [122, 116, 128];

export const ROBOT_SPRITES: Record<RobotKind, Sprite> = {
  sweeper: createSprite(
    [150, 158, 170],
    0.72,
    0.42,
    SWEEPER,
    withLastRow(SWEEPER, "     kk    kk    kk    kk "),
  ),
  drone: createSprite(
    [96, 132, 168],
    0.86,
    0.5,
    DRONE,
    withFirstRow(DRONE, "  wwwww              wwwww  "),
  ),
  walker: createSprite(
    [120, 126, 118],
    WALKER_WIDTH,
    0.96,
    [...WALKER, ...WALKER_LEGS_TOGETHER],
    [...WALKER, ...WALKER_LEGS_STEPPING],
  ),
  printer: createSprite([196, 190, 172], 0.78, 0.62, PRINTER, withFirstRow(PRINTER, "")),
  courier: createSprite(
    [150, 112, 66],
    0.66,
    0.55,
    COURIER,
    withLastRow(COURIER, "    kkkk      kkkk  "),
  ),
  crawler: createSprite([74, 82, 92], 0.78, 0.44, CRAWLER, CRAWLER_STEPPING),
  mouse: createSprite([176, 170, 156], 0.3, 0.17, MOUSE),
  vending: createSprite(
    [150, 40, 44],
    0.8,
    1.15,
    [...VENDING_TOP, ...VENDING_FLAP_SHUT, ...VENDING_BOTTOM],
    [...VENDING_TOP, ...VENDING_FLAP_OPEN, ...VENDING_BOTTOM],
  ),
  /* The third picture is its back. */
  firewall: createSprite(
    [186, 86, 58],
    0.86,
    1,
    [...FIREWALL_FRONT, ...FIREWALL_LEGS],
    [...FIREWALL_FRONT, ...FIREWALL_LEGS_STEPPING],
    [...FIREWALL_BACK, ...FIREWALL_LEGS],
  ),
  projector: createSprite([206, 206, 198], 0.56, 0.36, PROJECTOR),
  night: createSprite(
    [104, 112, 116],
    0.62,
    0.99,
    [...NIGHT_HEAD, ...NIGHT_ARMS_DOWN, ...NIGHT_LEGS],
    [...NIGHT_HEAD, ...NIGHT_ARM_OUT, ...NIGHT_LEGS],
  ),
  nexus: createSprite(
    NEXUS_COLOR,
    1.35,
    1.25,
    [...NEXUS_HEAD, ...JAW_SHUT, ...NEXUS_BODY],
    [...NEXUS_HEAD, ...JAW_OPEN, ...NEXUS_BODY.slice(2)],
  ),
};
export const NEXUS_LYING_SPRITE = createSprite(NEXUS_COLOR, 1.9, 0.62, NEXUS_LYING);

export const ITEM_SPRITES: Record<ItemKind, Sprite> = {
  heal: createSprite([214, 220, 214], 0.4, 0.3, [
    "%%%%%%%%%%%%%%",
    "%######rr####@",
    "%####rrrrrr##@",
    "%####rrrrrr##@",
    "%######rr####@",
    "@@@@@@@@@@@@@@",
  ]),
  staples: createSprite([176, 44, 40], 0.36, 0.2, [
    "%%%%%%%%%%%%",
    "%##wwwwww##@",
    "%##wkwkww##@",
    "@@@@@@@@@@@@",
  ]),
  toner: createSprite([70, 74, 82], 0.44, 0.28, [
    "  %%%%%%%%%%%%  ",
    " %############@ ",
    "%##cccccccccc##@",
    "%##############@",
    "%##wwwwwwwwww##@",
    "@@@@@@@@@@@@@@@@",
  ]),
  pings: createSprite([58, 92, 110], 0.34, 0.32, [
    "w        w  ",
    "w        w  ",
    "w        w  ",
    "%%%%%%%%%%%%",
    "%#c#c#c#c##@",
    "%##########@",
    "@@@@@@@@@@@@",
  ]),
  plate: createSprite([92, 104, 74], 0.42, 0.4, [
    "%%%%%    %%%%%",
    "%####%  %####@",
    "%############@",
    "%###wwwwww###@",
    "%###wwwwww###@",
    "%############@",
    "%############@",
    " %##########@ ",
    " @@@@@@@@@@@@ ",
  ]),
  battery: createSprite([60, 66, 74], 0.24, 0.32, [
    "   wwww   ",
    "%%%%%%%%%%",
    "%##gggg##@",
    "%##gggg##@",
    "%##gggg##@",
    "%aaaaaaaa@",
    "%########@",
    "%########@",
    "@@@@@@@@@@",
  ]),
  fuse: createSprite([150, 120, 60], 0.26, 0.46, [
    "  wwwwww  ",
    " wwwwwwww ",
    " %aaaaaa@ ",
    " %aawwaa@ ",
    " %aaawaa@ ",
    " %aawaaa@ ",
    " %aaaaaa@ ",
    " wwwwwwww ",
    "  wwwwww  ",
  ]),
};

export const WRECK_ROWS = [
  "      %   w     ",
  "  k %%#@ k  %%  ",
  " %%##@@w%##@@@k ",
  "@@@@@@@@@@@@@@@@",
];

const LIFT_COLOR: Color = [126, 130, 138];
const LIFT_TOP = "%%%%%%%%%%%%%%%%%%%%";
const LIFT_BOTTOM = "@@@@@@@@@@@@@@@@@@@@";
const LIFT_DOOR_ROWS = 12;
export const LIFT_SHUT_SPRITE = createSprite(LIFT_COLOR, 0.86, 0.98, [
  LIFT_TOP,
  "%########rr########@",
  "%##%%%%%%@%%%%%%###@",
  ...Array<string>(LIFT_DOOR_ROWS).fill("%##%#####@%####@##@"),
  LIFT_BOTTOM,
]);
export const LIFT_OPEN_SPRITE = createSprite(LIFT_COLOR, 0.86, 0.98, [
  LIFT_TOP,
  "%########gg########@",
  "%##%%aaaaaaaaaa%###@",
  ...Array<string>(LIFT_DOOR_ROWS).fill("%##%aaaaaaaaaaa@##@"),
  LIFT_BOTTOM,
]);

const LOCKER_COLOR: Color = [92, 118, 128];
export const LOCKER_SHUT_SPRITE = createSprite(LOCKER_COLOR, 0.46, 0.86, [
  "%%%%%%%%%%%%",
  "%##########@",
  "%##kkkkkk##@",
  "%##########@",
  "%##kkkkkk##@",
  "%##########@",
  "%##kkkkkk##@",
  "%##########@",
  "%#######ww#@",
  "%#######ww#@",
  "%##########@",
  "%##########@",
  "%##########@",
  "%##########@",
  "@@@@@@@@@@@@",
]);
export const LOCKER_OPEN_SPRITE = createSprite(LOCKER_COLOR, 0.62, 0.86, [
  "%%%%%%%%%%%%    ",
  "%kkkkkkkkkk@%%% ",
  "%kkkkkkkkkk@%##@",
  "%kkkkkkkkkk@%##@",
  "%wwwwwwwwww@%##@",
  "%kkkkkkkkkk@%##@",
  "%kkkkkkkkkk@%##@",
  "%kkkkkkkkkk@%ww@",
  "%wwwwwwwwww@%ww@",
  "%kkkkkkkkkk@%##@",
  "%kkkkkkkkkk@%##@",
  "%kkkkkkkkkk@%##@",
  "%kkkkkkkkkk@%@@@",
  "@@@@@@@@@@@@    ",
]);

/* Security cameras: seen from the front, from the side, and shot to pieces. */
const CAMERA_COLOR: Color = [150, 158, 168];
export const CAMERA_SPRITE = createSprite(
  CAMERA_COLOR,
  0.42,
  0.34,
  [
    "     ww     ",
    "    wwww    ",
    " %%%%%%%%%% ",
    "%##########@",
    "%##kkkkkk##@",
    "%##krrrrk##@",
    "%##krrrrk##@",
    "%##kkkkkk##@",
    " @@@@@@@@@@ ",
  ],
  [
    "         ww ",
    "         ww ",
    "  %%%%%%%%%%",
    "kk#########@",
    "rk#########@",
    "rk#########@",
    "kk#########@",
    "  @@@@@@@@@@",
    "            ",
  ],
);
export const BROKEN_CAMERA_SPRITE = createSprite(CAMERA_COLOR, 0.42, 0.34, [
  "     ww     ",
  "      w     ",
  "      w     ",
  "   %% k     ",
  "  %##@k@    ",
  "   ##kk##   ",
  "  @ k@@  k  ",
  "    k   @   ",
  "            ",
]);

/* The thrown blade, a quarter turn per frame. */
export const BLADE_SPRITE = createSprite(
  [200, 210, 220],
  0.7,
  0.42,
  [
    "              ",
    "              ",
    "kkkwwwwwwwwwww",
    "kkkwwwwwwwww  ",
    "              ",
    "              ",
  ],
  [
    "kk            ",
    " kkww         ",
    "   wwwww      ",
    "     wwwww    ",
    "       wwwww  ",
    "          ww  ",
  ],
  [
    "     kkkk     ",
    "     kkkk     ",
    "     wwww     ",
    "     wwww     ",
    "     wwww     ",
    "      www     ",
  ],
  [
    "            kk",
    "         wwkk ",
    "      wwwww   ",
    "    wwwww     ",
    "  wwwww       ",
    "  ww          ",
  ],
);

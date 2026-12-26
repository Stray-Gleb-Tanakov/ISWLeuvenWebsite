/* The drawings of robots and items. Each letter is a material, so a drawing can be lit and scaled:

     #  body         %  light side of the body    @  dark side of the body
     k  black        w  steel                     space  see-through
     r a g c p e  lamps: red, amber, green, cyan, pink, white */

import * as basementDrawings from "./basementDrawings";
import { clockRows } from "./clockSprite";
import * as houseDrawings from "./houseDrawings";
import * as drawings from "./propDrawings";
import * as winter from "./winterDrawings";
import type { Color } from "./screen";
import type { ItemKind, Prop, RobotKind } from "./types";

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

/* An old modem on a body that is much too long. No eyes, only a loudspeaker. */
const DIAL_UP_HEAD = [
  "   %%%%%%%%%%%%%%%%%%   ",
  "  %##################@  ",
  "  %#gg#gg#aa#rr#gg#aa@  ",
  "  %##################@  ",
  "  %##kkkkkkkkkkkkkk##@  ",
  "  %##kwkwkwkwkwkwkk##@  ",
  "  %##kkkkkkkkkkkkkk##@  ",
  "  %##kwkwkwkwkwkwkk##@  ",
  "  %##kkkkkkkkkkkkkk##@  ",
  "  @@@@@@@@@@@@@@@@@@@@  ",
];
const DIAL_UP_HEAD_SCREAMING = [
  "   %%%%%%%%%%%%%%%%%%   ",
  "  %#rr#rr#rr#rr#rr#rr@  ",
  "  %##################@  ",
  "  %##kkkkkkkkkkkkkk##@  ",
  "  %##kkkkkkkkkkkkkk##@  ",
  "  %##kkkkkrrrrkkkkk##@  ",
  "  %##kkkkrrrrrrkkkk##@  ",
  "  %##kkkkkrrrrkkkkk##@  ",
  "  %##kkkkkkkkkkkkkk##@  ",
  "  @@@@@@@@@@@@@@@@@@@@  ",
];
const DIAL_UP_BODY = [
  "          %##@          ",
  "          %##@          ",
  "    %%%%%%%##%%%%%%%    ",
  "   %#@   %####@   %#@   ",
  "  %#@    %####@    %#@  ",
  "  %#@    @####@    %#@  ",
  " %#@      %##@      %#@ ",
  " %#@      %##@      %#@ ",
  " %#@      %##@      %#@ ",
  " %#@     %####@     %#@ ",
  " %#@     %#@%#@     %#@ ",
  " %#@     %#@%#@     %#@ ",
  " %#@     %#@%#@     %#@ ",
  " %#@    %#@  %#@    %#@ ",
  " www    %#@  %#@    www ",
  "w w w   %#@  %#@   w w w",
  "w w w   %#@  %#@   w w w",
  "        %#@  %#@        ",
  "       %##@  %##@       ",
];
const DIAL_UP_BODY_STEPPING = [
  "          %##@          ",
  "          %##@          ",
  "    %%%%%%%##%%%%%%%    ",
  "   %#@   %####@   %#@   ",
  "   %#@   %####@    %#@  ",
  "   %#@   @####@     %#@ ",
  "   %#@    %##@      %#@ ",
  "  %#@     %##@      %#@ ",
  "  %#@     %##@     %#@  ",
  "  %#@    %####@    %#@  ",
  "  %#@   %#@ %#@    %#@  ",
  "  www   %#@  %#@   www  ",
  " w w w %#@   %#@  w w w ",
  " w w w %#@    %#@ w w w ",
  "      %#@     %#@       ",
  "      %#@     %#@       ",
  "      %#@      %#@      ",
  "     %#@       %#@      ",
  "    %##@       %##@     ",
];

/* The player, as robots see them: a hood, a flashlight and the arm of a paper cutter. */
const YESTERDAY_TOP = [
  "       %%%%%%         ",
  "      %######@        ",
  "     %###kkkk#@       ",
  "     %##kkkkkk@     w ",
  "     %##krkkrk@    ww ",
  "     %##kkkkkk@    ww ",
  "     %###kkkk#@   ww  ",
  "    %%########@@  ww  ",
  "   %###########@@ww   ",
  "   %##%######@##@ww   ",
  "   %##%######@##@w    ",
  "   %##%######@###r    ",
  "   %##%######@ %#rr   ",
  "   %##%######@   r    ",
  "    %#%######@        ",
  "    ww%######@        ",
];
const YESTERDAY_LEGS = [
  "      %##@%##@        ",
  "      %##@%##@        ",
  "      %##@%##@        ",
  "      %##@%##@        ",
  "      %##@%##@        ",
  "      kkkkkkkk        ",
];
const YESTERDAY_LEGS_RUNNING = [
  "      %##@%##@        ",
  "     %##@  %##@       ",
  "     %##@   %##@      ",
  "    %##@     %##@     ",
  "    %##@      kkk     ",
  "    kkk               ",
];

const TERMINAL = [
  "  %%%%%%%%%%%%%%  ",
  "  %kkkkkkkkkkkk@  ",
  "  %kggkgggkkkkk@  ",
  "  %kkkkkkkkkkkk@  ",
  "  %kgkggggkggkk@  ",
  "  %kkkkkkkkkkkk@  ",
  "  %kggkgkkkkkkk@  ",
  "  %kkkkkkkkkkkk@  ",
  "  @@@@@@@@@@@@@@  ",
  "      %##@        ",
  " %%%%%%%%%%%%%%%% ",
  "%#w#w#w#w#w#w#w##@",
  "%##w#w#w#w#w#w#w#@",
  "@@@@@@@@@@@@@@@@@@",
  "      %####@      ",
  "      %####@      ",
  "      %####@      ",
  "      %####@      ",
  "      %####@      ",
  "    %%%%%%%%%%    ",
  "    @@@@@@@@@@    ",
];
const DEAD_TERMINAL = TERMINAL.map((row) => row.replace(/g/g, "k"));

/* Off the hook, and on it. */
const PHONE_TOP = [
  "  %%%%%%%%%%  ",
  " %####@@####@ ",
  " %##@    @##@ ",
  "   %%%%%%%%   ",
];
const PHONE_BODY = [
  "  %##w##w##@  ",
  "  %#wwkkww#@  ",
  "  %##w##w##@  ",
  "  %####a###@  ",
  "  @@@@@@@@@@  ",
  "     %#@      ",
  "     %#@      ",
  "     %#@      ",
  "   %%%%%%%    ",
];
const PHONE = [...PHONE_TOP, ...PHONE_BODY];
const PHONE_OFF_HOOK = [
  "              ",
  "              ",
  "              ",
  "   %%%%%%%%   ",
  ...PHONE_BODY.slice(0, 4).map((row) => row.replace("a", "k")),
  "  @@@@@@@@@@@ ",
  "     %#@    @ ",
  "     %#@   %#@",
  "     %#@   %#@",
  "   %%%%%%% @@@",
];

/* One big eye, a lanyard, and a lamp that is too big for it. */
const INTERN_HEAD = [
  "      cc      ",
  "      %@      ",
  "   %%%%%%%%   ",
  "  %########@  ",
  "  %#wwwwww#@  ",
  "  %#wwkkww#@  ",
  "  %#wwkkww#@  ",
  "  %#wwwwww#@  ",
  "  %########@  ",
  "   @@@@@@@@   ",
];
const INTERN_STANDING = [
  "    %r##r@    ",
  "   %##rr##@   ",
  "   %##ww##@   ",
  "    @####@    ",
  "     %  @     ",
  "    kk  kk    ",
];
const INTERN_WALKING = [
  "    %r##r@    ",
  "   %##rr##@   ",
  "   %##ww##@   ",
  "    @####@    ",
  "    %    @    ",
  "   kk     kk  ",
];
const INTERN_SWINGING = [
  "    %r##r@  a ",
  "   %##rr##@a  ",
  "   %##ww##a   ",
  "    @####@    ",
  "     %  @     ",
  "    kk  kk    ",
];

/* An electric heater. Nobody knows where the cable goes. */
const HEATER = [
  "  %%%%%%%%%%  ",
  " %##########@ ",
  " %#aaaaaaaa#@ ",
  " %#kkkkkkkk#@ ",
  " %#aaaaaaaa#@ ",
  " %#kkkkkkkk#@ ",
  " %#aaaaaaaa#@ ",
  " %##########@ ",
  " @@@@@@@@@@@@ ",
  "  kk      kk  ",
];
/* A radio mast with a red lamp on top. */
const MAST_PART = [
  "    %@          %@    ",
  "    %@@       %%%@    ",
  "    %@ @@   %%  %@    ",
  "    %@   @%%    %@    ",
  "    %@  %% @@   %@    ",
  "    %@%%     @@ %@    ",
  "    %%%%%%%%%%%%%@    ",
];
const MAST = [
  "          rr          ",
  "          rr          ",
  "    %%%%%%%%%%%%%@    ",
  ...MAST_PART,
  ...MAST_PART,
  ...MAST_PART,
  ...MAST_PART,
  ...MAST_PART,
  "  %%##@@      %%##@@  ",
];
const SNOW_HEAP = [
  "      %%%%      ",
  "   %%%####@@    ",
  "  %#########@@  ",
  " %############@ ",
  "%##############@",
];

const LAPTOP = [
  "   %%%%%%%%%%%%   ",
  "   %pppppppppp@   ",
  "   %pwwppppwwp@   ",
  "   %pwwppppwwp@   ",
  "   %pppppppppp@   ",
  "   %pppwwwwppp@   ",
  "   %pppppppppp@   ",
  "   @@@@@@@@@@@@   ",
  " %%%%%%%%%%%%%%%% ",
  "%#k#k#k#k#k#k#k##@",
  "@@@@@@@@@@@@@@@@@@",
];
/* Plastic. They still look the same as in 2019. */
const FLOWERS = [
  "   pp   aa  ",
  "  pawp aawa ",
  " p pp  aaa  ",
  "pwp g  g  pp",
  " p  g g  pwp",
  "  g g g g p ",
  "   gg gg g  ",
  "    gggg    ",
  "   %%%%%%   ",
  "   %####@   ",
  "   %####@   ",
  "    %##@    ",
  "    @@@@    ",
];
/* One candle. */
const CAKE = [
  "       a        ",
  "       a        ",
  "       w        ",
  "    pppwpppp    ",
  "  ppwwppwwpppp  ",
  "  %%%%%%%%%%%%  ",
  "  %##########@  ",
  "  pppppppppppp  ",
  "  %##########@  ",
  "  @@@@@@@@@@@@  ",
  " wwwwwwwwwwwwww ",
];
const MUG = [
  " wwwwwww   ",
  " waaaaawww ",
  " %aaaaa@ w ",
  " %aaaaa@ w ",
  " %aaaaa@ww ",
  " %aaaaa@   ",
  " @@@@@@@   ",
];
/* With a vote halfway in. */
const BALLOT_BOX = [
  "      ww      ",
  "      ww      ",
  " %%%%%kk%%%%% ",
  " %##########@ ",
  " %##wwwwww##@ ",
  " %##wkkkkw##@ ",
  " %##wwwwww##@ ",
  " %##########@ ",
  " @@@@@@@@@@@@ ",
];
const PLUG = [
  "                %%%%%    ",
  "%%%%          %%####@www ",
  "%###%%%    %%%%#####@    ",
  "   @##%%%%%%###@####@www ",
  "      @@####@@  @@@@@    ",
];
const CHAIR = [
  "  %%%%%%%%  ",
  "  %######@  ",
  "  %######@  ",
  "  %######@  ",
  "  @@@@@@@@  ",
  "   k    k   ",
  "  %%%%%%%%  ",
  " %########@ ",
  " @@@@@@@@@@ ",
  "  k      k  ",
  "  k      k  ",
  "  k      k  ",
  "  k      k  ",
];

/* A round housing with five blades, a bit further around in every frame. */
const VENTILATOR_SIZE = 30;
const VENTILATOR_BLADES = 5;

function createVentilatorFrame(turn: number): string[] {
  return Array.from({ length: VENTILATOR_SIZE }, (_, row) => {
    const pixels = Array.from({ length: VENTILATOR_SIZE }, (__, column) => {
      const x = ((column + 0.5) / VENTILATOR_SIZE) * 2 - 1;
      const y = ((row + 0.5) / VENTILATOR_SIZE) * 2 - 1;
      const fromCentre = Math.hypot(x, y);
      if (fromCentre > 1) return " ";
      if (fromCentre > 0.88) return "%";
      if (fromCentre < 0.16) return "r";
      const angle = Math.atan2(y, x) / (Math.PI * 2) + 1 + fromCentre * 0.12;
      const bladePosition = (angle * VENTILATOR_BLADES + turn) % 1;
      if (bladePosition < 0.42) return "#";
      return bladePosition < 0.5 ? "@" : "k";
    });
    return pixels.join("");
  });
}

/* A person-shaped hole. All that can be seen of it is the eyes. */
const OFF_HEADS = {
  calm: [
    "         ######         ",
    "        ########        ",
    "        #e####e#        ",
    "        #e####e#        ",
    "        ########        ",
    "         ######         ",
  ],
  stunned: [
    "         ######         ",
    "        #ee##ee#        ",
    "        #ee##ee#        ",
    "        #ee##ee#        ",
    "        ########        ",
    "         ######         ",
  ],
  striking: [
    "         ######         ",
    "        #e####e#        ",
    "        ##e##e##        ",
    "        ########        ",
    "        #eeeeee#        ",
    "         #e##e#         ",
  ],
};
const OFF_BODY = [
  "          ####          ",
  "      ############      ",
  "     ##############     ",
  "    ################    ",
  "   ###  ########  ###   ",
  "   ##   ########   ##   ",
  "  ###   ########   ###  ",
  "  ##    ########    ##  ",
  "  ##     ######     ##  ",
  " ###     ######     ### ",
  " ##      ######      ## ",
  " ##      ######      ## ",
  " ##      ######      ## ",
  "####     ######     ####",
  "# ##     ##  ##     ## #",
  "# #      ##  ##      # #",
  "         ##  ##         ",
  "         ##  ##         ",
  "         ##  ##         ",
  "        ###  ###        ",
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
  auger: createSprite([92, 118, 140], 0.62, 1.1, winter.AUGER, winter.AUGER_TURNED),
  /* The second picture is its back. */
  plow: createSprite([222, 122, 38], 1.75, 1.1, winter.PLOW, winter.PLOW_BACK),
  caller: createSprite([92, 100, 116], 0.52, 0.56, winter.CALLER, winter.CALLER_TURNED),
  kettle: createSprite([188, 50, 46], 0.58, 0.5, winter.KETTLE, winter.KETTLE_STEPPING),
  /* Asleep, standing and walking. */
  radiator: createSprite(
    [176, 172, 160],
    0.6,
    0.7,
    winter.RADIATOR_ASLEEP,
    winter.RADIATOR_STANDING,
    winter.RADIATOR_WALKING,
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
  /* The last picture is for when it screams. */
  dialup: createSprite(
    [184, 172, 138],
    0.95,
    1.35,
    [...DIAL_UP_HEAD, ...DIAL_UP_BODY],
    [...DIAL_UP_HEAD, ...DIAL_UP_BODY_STEPPING],
    [...DIAL_UP_HEAD_SCREAMING, ...DIAL_UP_BODY],
  ),
  echo: createSprite(
    [64, 74, 84],
    0.8,
    0.86,
    [...YESTERDAY_TOP, ...YESTERDAY_LEGS],
    [...YESTERDAY_TOP, ...YESTERDAY_LEGS_RUNNING],
  ),
  off: createSprite(
    [9, 10, 15],
    0.9,
    1.3,
    [...OFF_HEADS.calm, ...OFF_BODY],
    [...OFF_HEADS.stunned, ...OFF_BODY],
    [...OFF_HEADS.striking, ...OFF_BODY],
  ),
  night: createSprite(
    [104, 112, 116],
    0.62,
    0.99,
    [...NIGHT_HEAD, ...NIGHT_ARMS_DOWN, ...NIGHT_LEGS],
    [...NIGHT_HEAD, ...NIGHT_ARM_OUT, ...NIGHT_LEGS],
  ),
  /* The real picture is glued together in heapSprite.ts. */
  heap: createSprite([128, 116, 104], 3.2, 2.2, drawings.SOME_PARTS),
  /* His leg, and what looks in through the hole. */
  roof: createSprite([112, 108, 100], 0.5, 2.1, drawings.ROOF_LEG),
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

/* The second picture is for when it's used up. */
export const TERMINAL_SPRITE = createSprite([112, 122, 112], 0.62, 0.92, TERMINAL, DEAD_TERMINAL);
export const PROP_SPRITES: Record<Prop["kind"], Sprite> = {
  laptop: createSprite([120, 124, 132], 0.62, 0.42, LAPTOP),
  /* Half as high as the player, or a bit less. */
  chair: createSprite([110, 74, 52], 0.32, 0.42, CHAIR),
  flowers: createSprite([150, 156, 164], 0.36, 0.4, FLOWERS),
  cake: createSprite([236, 214, 178], 0.5, 0.36, CAKE),
  mug: createSprite([170, 176, 184], 0.22, 0.18, MUG),
  ballotBox: createSprite([150, 112, 74], 0.5, 0.4, BALLOT_BOX),
  plug: createSprite([196, 196, 204], 0.9, 0.16, PLUG),
  heater: createSprite([150, 142, 132], 0.6, 0.5, HEATER),
  /* The second picture is for when the power is off. */
  pole: createSprite([96, 104, 114], 0.9, 2.3, drawings.LAMP_POLE, drawings.LAMP_POLE_OFF),
  mast: createSprite([116, 126, 138], 1.5, 5.2, MAST),
  generator: createSprite(
    [140, 92, 44],
    1.25,
    0.95,
    drawings.GENERATOR,
    drawings.GENERATOR_RUNNING,
  ),
  busStop: createSprite([112, 126, 140], 3.1, 1.75, drawings.BUS_STOP),
  whiteboard: createSprite([132, 138, 146], 1.7, 1.25, drawings.WHITEBOARD),
  badge: createSprite([92, 186, 196], 0.36, 0.2, drawings.BADGE),
  can: createSprite([150, 150, 156], 0.16, 0.08, drawings.CAN),
  /* Only in the morning, after its shift. */
  nightShift: ROBOT_SPRITES.night,
  homeDoor: createSprite([112, 88, 70], 1.35, 1.4, drawings.HOME_DOOR),
  doorbell: createSprite([128, 134, 142], 0.52, 1.02, drawings.DOORBELL, drawings.DARK_DOORBELL),
  keypad: createSprite([104, 112, 122], 0.34, 0.5, drawings.KEYPAD, drawings.KEYPAD_OPEN),
  swordStone: createSprite(
    [92, 98, 110],
    1.1,
    1.5,
    drawings.SWORD_IN_STONE,
    drawings.EMPTY_STONE,
  ),
  radiator: createSprite([176, 172, 160], 0.6, 0.3, houseDrawings.RADIATOR),
  stove: createSprite([150, 152, 152], 0.3, 0.5, houseDrawings.POT, houseDrawings.NO_POT),
  kitchenTable: createSprite([176, 74, 62], 0.68, 0.36, houseDrawings.KITCHEN_TABLE),
  key: createSprite([255, 186, 66], 0.2, 0.4, houseDrawings.KEY),
  swing: createSprite([86, 128, 150], 1.4, 0.95, houseDrawings.SWING, houseDrawings.SWING_BACK),
  birch: createSprite([206, 214, 222], 1.7, 3.7, houseDrawings.BIRCH),
  sled: createSprite([150, 112, 74], 0.42, 0.14, houseDrawings.SLED),
  shelf: createSprite([138, 104, 72], 0.62, 0.62, basementDrawings.SHELF),
  boxes: createSprite([164, 130, 88], 0.66, 0.4, basementDrawings.BOXES),
  bicycle: createSprite([150, 78, 70], 0.72, 0.42, basementDrawings.BICYCLE),
  laundry: createSprite([150, 176, 196], 1.25, 0.86, basementDrawings.LAUNDRY, basementDrawings.LAUNDRY_MOVING),
  train: createSprite([128, 98, 70], 1.15, 0.5, basementDrawings.TRAIN, basementDrawings.TRAIN_FURTHER),
  cinema: createSprite([112, 82, 60], 1.3, 0.86, basementDrawings.CINEMA, basementDrawings.CINEMA_FLICKER),
  piano: createSprite([112, 70, 50], 0.95, 0.56, basementDrawings.PIANO),
  cats: createSprite([150, 150, 152], 1.3, 0.56, basementDrawings.CATS, basementDrawings.CATS_ASLEEP),
  suitcase: createSprite([140, 96, 64], 1.05, 0.5, basementDrawings.SUITCASE),
  clock: createSprite([62, 66, 74], 1.5, 0.6, clockRows("00:00")),
};
export const STAIRS_SPRITE = createSprite([120, 128, 138], 1.05, 1.36, drawings.STAIRS);
/* NEXUS is smaller when he isn't angry. */
export const DOG_SPRITE: Sprite = { ...ROBOT_SPRITES.nexus, width: 0.95, height: 0.86 };
export const DOG_LYING_SPRITE: Sprite = { ...NEXUS_LYING_SPRITE, width: 1.3, height: 0.44 };
export const ROOF_FACE_SPRITE = createSprite([86, 84, 80], 1.1, 0.62, drawings.ROOF_FACE);
export const SNOWMAN_SPRITE = createSprite([206, 218, 234], 1.15, 1.35, drawings.SNOWMAN);
export const SNOW_HEAP_SPRITE = createSprite([196, 212, 234], 0.95, 0.34, SNOW_HEAP);
/* The second picture is for after a call. */
export const PHONE_SPRITE = createSprite([148, 74, 66], 0.42, 0.8, PHONE, PHONE_OFF_HOOK);
/* Standing, walking and swinging its ruler. */
export const INTERN_SPRITE = createSprite(
  [92, 186, 196],
  0.4,
  0.46,
  [...INTERN_HEAD, ...INTERN_STANDING],
  [...INTERN_HEAD, ...INTERN_WALKING],
  [...INTERN_HEAD, ...INTERN_SWINGING],
);
export const VENTILATOR_SPRITE = createSprite(
  [118, 128, 136],
  1.9,
  1.9,
  ...[0, 0.25, 0.5, 0.75].map(createVentilatorFrame),
);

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

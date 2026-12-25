/* Drawings of things that only stand there. The letters are explained in sprites.ts. */

export const LAMP_POLE = [
  "   %%%%%%%%%%   ",
  "   %aaaaaaaa@   ",
  "    @@@%@@@@    ",
  ...Array<string>(17).fill("       %@       "),
  "      %##@      ",
];
export const LAMP_POLE_OFF = LAMP_POLE.map((row) => row.replace(/a/g, "k"));

/* With a cord to pull. */
export const GENERATOR = [
  "          %@            ",
  "          %@            ",
  "   %%%%%%%%%%%%%%%%%%   ",
  "   %################@   ",
  "  %%%%%%%%%%%%%%%%%%%%  ",
  "  %##kkkkkkkk####rr##@  ",
  "  %##kwkwkwkk####rr##@  ",
  "  %##kkkkkkkk########@  ",
  "  %##kwkwkwkk##%%%%##@  ",
  "  %##kkkkkkkk##%ww%##@www",
  "  %############%ww%##@  w",
  "  %############%%%%##@ ww",
  "  @@@@@@@@@@@@@@@@@@@@  ",
  "  %#@   %#@   %#@  %#@  ",
  " @@@@@@@@@@@@@@@@@@@@@@ ",
];
export const GENERATOR_RUNNING = GENERATOR.map((row) => row.replace(/rr/g, "gg"));

/* A shelter with a bench, and a sign with a number on it. */
export const BUS_STOP = [
  "%%%%%%%%%%%%%%%%%%%%%%%%%%        aaaaaa",
  "@@@@@@@@@@@@@@@@@@@@@@@@@@        akkkka",
  " %@                    %@         aaaaka",
  " %@                    %@         akkkka",
  " %@                    %@         akaaaa",
  " %@                    %@         akkkka",
  " %@                    %@         aaaaaa",
  " %@   wwwwwwww         %@           %@  ",
  " %@   wkkkkkkw         %@           %@  ",
  " %@   wkwwkwkw         %@         wwwwww",
  " %@   wkkwkkkw         %@         wkkwkw",
  " %@   wkwkkwkw         %@         wwkkww",
  " %@   wwwwwwww         %@         wkkkkw",
  " %@                    %@         wwwwww",
  " %@                    %@           %@  ",
  " %@  %%%%%%%%%%%%%%%   %@           %@  ",
  " %@  @@@@@@@@@@@@@@@   %@           %@  ",
  " %@   %@         %@    %@           %@  ",
  " %@   %@         %@    %@           %@  ",
  " %@   %@         %@    %@           %@  ",
  " %@   %@         %@    %@          %##@ ",
];

/* Three balls, two eyes, and a lanyard. Its right arm points at something. */
export const SNOWMAN = [
  "         %%%%%%             ",
  "        %######@            ",
  "        %#k##k#@            ",
  "        %##aa##@            ",
  "        @##kk##@            ",
  "         @@@@@@             ",
  "       ck%%%%kc%         kk ",
  "      %#c####c##@   kkkkkk  ",
  "  k  %###c##c###@kkkk    kk ",
  "   kk%####cc####@           ",
  "     %####ww####@           ",
  "     @####ww####@           ",
  "      @########@            ",
  "    %%%%%%%%%%%%%%          ",
  "   %##############@         ",
  "  %################@        ",
  "  %################@        ",
  "  @################@        ",
  "   @##############@         ",
  "    @@@@@@@@@@@@@@          ",
];

/* Somebody had a meeting here. */
export const WHITEBOARD = [
  "%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%",
  "%wwwwwwwwwwwwwwwwwwwwwwwwwwww@",
  "%wwwwwkkkkwwwwwwwwwwwwwwwwwww@",
  "%wwwwkwwwwkwwwwkkkkkkkwkkkkww@",
  "%wwwwkwwwwkwwwwwwwwwwwwwwwwww@",
  "%wwwwwkkkkwwwwwkkkkkwkkkkkwww@",
  "%wwwwwwkkwwwwwwwwwwwwwwwwwwww@",
  "%wwwkkkkkkkkwwwkkkkkkkkwkkwww@",
  "%wwwwwwkkwwwwwwwwwwwwwwwwwwww@",
  "%wwwwwwkkwwwwwwrrrrrrrrrrrwww@",
  "%wwwwwkwwkwwwwwwwwwwwwwwwwwww@",
  "%wwwwkwwwwkwwwwkkkwkkkkkwwwww@",
  "%wwwwwwwwwwwwwwwwwwwwwwwwwwww@",
  "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
  "    %@    aa  rr        %@    ",
  "    %@                  %@    ",
  "    %@                  %@    ",
  "   %%%@                %%%@   ",
];

/* What is left of the Intern: a lanyard with a badge, and a small lamp that is still on. */
export const BADGE = [
  "      cc        ",
  "  cc  %@  cc    ",
  "    cc  cc      ",
  "     c  c   cc  ",
  "     wwwwwww    ",
  "     wkkwwww c  ",
  "     wkkwkkw    ",
  "     wwwwwww    ",
];

/* Warm cola, empty. */
export const CAN = [
  "  %%%%%%%%  ",
  " %rrrrrrrr% ",
  " %rwwrwwrr@ ",
  " @rrrrrrrr@ ",
  "  @@@@@@@@  ",
];

/* The technician's leg, from the ceiling to the floor. */
export const ROOF_LEG = [
  "    %##@    ",
  "    %##@    ",
  "   %####@   ",
  "   %#aa#@   ",
  "   %####@   ",
  "    %##@    ",
  "    %##@    ",
  "    wkkw    ",
  "    wkkw    ",
  "    %##@    ",
  "   %####@   ",
  "  %#kkkk#@  ",
  "  %#kwwk#@  ",
  "  %#kkkk#@  ",
  "   %####@   ",
  "    %##@    ",
  "    %#@     ",
  "    %#@     ",
  "    w#w     ",
  "    www     ",
  "    www     ",
  "    www     ",
  "     ww     ",
  "     ww     ",
  "     ww     ",
  "     w      ",
  "     w      ",
];
/* What looks in through the hole. */
export const ROOF_FACE = [
  "   %%%%%%%%%%%%%%   ",
  "  %##############@  ",
  "  %#aaaa####aaaa#@  ",
  "  %#aaaa####aaaa#@  ",
  "  %#aaaa####aaaa#@  ",
  "  %##############@  ",
  "  %##kkkkkkkkkk##@  ",
  "  %##k@k@k@k@kk##@  ",
  "   @@@@@@@@@@@@@@   ",
];

/* The way back up, with a green sign over it. */
export const STAIRS = [
  "  ggggggggggggggggg   ",
  "  geeegegegeeegeeeg   ",
  "  gegggegeggegggegg   ",
  "  geegggegggegggegg   ",
  "  gegggegeggegggegg   ",
  "  geeegegegeeeggegg   ",
  "  ggggggggggggggggg   ",
  "%%%%%%%%%%%%%%%%%%%%%%",
  "%@kkkkkkkkkkkkkkkkkk%@",
  "%@kkkkkkkkkkkkkkwwww%@",
  "%@kkkkkkkkkkkkkk####%@",
  "%@kkkkkkkkkkkkkk@@@@%@",
  "%@kkkkkkkkkkwwww@@@@%@",
  "%@kkkkkkkkkk####@@@@%@",
  "%@kkkkkkkkkk@@@@@@@@%@",
  "%@kkkkkkwwww@@@@@@@@%@",
  "%@kkkkkk####@@@@@@@@%@",
  "%@kkkkkk@@@@@@@@@@@@%@",
  "%@kkwwww@@@@@@@@@@@@%@",
  "%@kk####@@@@@@@@@@@@%@",
  "%@kk@@@@@@@@@@@@@@@@%@",
  "%@ww@@@@@@@@@@@@@@@@%@",
];

export const SOME_PARTS = [
  "      %   w     ",
  "  k %%#@ k  %%  ",
  " %%##@@w%##@@@k ",
  "@@@@@@@@@@@@@@@@",
];

/* Four digits. There are ten thousand numbers. */
export const KEYPAD = [
  "%%%%%%%%%%%%",
  "%kkkkkkkkkk@",
  "%krkkrkkrkk@",
  "%kkkkkkkkkk@",
  "%##########@",
  "%#ww#ww#ww#@",
  "%##########@",
  "%#ww#ww#ww#@",
  "%##########@",
  "%#ww#ww#ww#@",
  "%##########@",
  "%####ww####@",
  "@@@@@@@@@@@@",
];
export const KEYPAD_OPEN = KEYPAD.map((row) => row.replace(/r/g, "g"));

/* A server rack that somebody drove a sword through. */
const SWORD_STONE = [
  "  %%%%%%%%%%%%%%%%%%%%%%%  ",
  " %#######################@ ",
  " %#g#%%%%%%%#kk#%%%%%%%#a@ ",
  " %#######################@ ",
  " %#g#%%%%%%%#kk#%%%%%%%#a@ ",
  " %#######################@ ",
  " %#g#%%%%%%%#kk#%%%%%%%#a@ ",
  " %#######################@ ",
  "%#########################@",
  "@@@@@@@@@@@@@@@@@@@@@@@@@@@",
];
const HILT = [
  "           aaa             ",
  "           apa             ",
  "           kkk             ",
  "           wkw             ",
  "           kkk             ",
  "           wkw             ",
  "      aaaaaaaaaaaaa        ",
  "      a p aaaaa p a        ",
  "          wpppw            ",
  "          wpppw            ",
  "          wpppw            ",
  "          wpppw            ",
];
export const SWORD_IN_STONE = [...HILT, ...SWORD_STONE];
export const EMPTY_STONE = [...HILT.map((row) => " ".repeat(row.length)), ...SWORD_STONE];

/* Nine floors of names. The light is on at the third. */
export const DOORBELL = [
  "%%%%%%%%%%%%%%",
  "%############@",
  "%#kk#wwwww###@",
  "%############@",
  "%#kk#www#####@",
  "%############@",
  "%#kk#wwwwww##@",
  "%############@",
  "%#kk#wwww####@",
  "%############@",
  "%#kk#wwwww###@",
  "%############@",
  "%#kk#www#####@",
  "%############@",
  "%#aa#aaaaa###@",
  "%############@",
  "%#kk#wwwww###@",
  "%############@",
  "%#kk#wwww####@",
  "%############@",
  "@@@@@@@@@@@@@@",
  "      %@      ",
  "      %@      ",
  "      %@      ",
  "      %@      ",
  "      %@      ",
];

/* Nobody is home. */
export const DARK_DOORBELL = DOORBELL.map((row) => row.replace("#aa#", "#kk#").replace("aaaaa", "wwwww"));

/* The front door of an apartment block, with a lamp over it. */
export const HOME_DOOR = [
  "      aaaaaaaa          ",
  "  %%%%%%%%%%%%%%%%      ",
  "  %##############@      ",
  "  %#kkkkkkkkkkkk#@      ",
  "  %#kaaaakkaaaak#@      ",
  "  %#kaaaakkaaaak#@      ",
  "  %#kaaaakkaaaak#@      ",
  "  %#kaaaakkaaaak#@      ",
  "  %#kaaaakkaaaak#@      ",
  "  %#kkkkkkkkkkkk#@      ",
  "  %#############w@      ",
  "  %#############w@      ",
  "  %######@@######@      ",
  "  %######@@######@      ",
  "  %######@@######@      ",
  "  %######@@######@      ",
  "  %######@@######@      ",
  " @@@@@@@@@@@@@@@@@@     ",
];

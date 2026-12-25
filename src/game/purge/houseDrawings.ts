/* Drawings of what stands in the courtyard and in the kitchens. The letters are explained in sprites.ts. */

/* Cast iron, eight ribs. */
export const RADIATOR = [
  " %%  %%  %%  %%  %%  %%  %%  %%  ",
  "%##@%##@%##@%##@%##@%##@%##@%##@ ",
  "%##@%##@%##@%##@%##@%##@%##@%##@ ",
  "%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%@",
  "%##@%##@%##@%##@%##@%##@%##@%##@ ",
  "%##@%##@%##@%##@%##@%##@%##@%##@ ",
  "%##@%##@%##@%##@%##@%##@%##@%##@ ",
  "%##@%##@%##@%##@%##@%##@%##@%##@ ",
  "%##@%##@%##@%##@%##@%##@%##@%##@ ",
  "%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%@",
  "%##@%##@%##@%##@%##@%##@%##@%##@ ",
  " @@  @@  @@  @@  @@  @@  @@  @@  ",
];

/* With a pot on it, and the gas on. */
export const STOVE = [
  "       kkk              ",
  "  aaaaaaaaaaaa          ",
  "k aaaaaaaaaaaa k        ",
  "kkaaaaaaaaaaaakk        ",
  "  aaaaaaaaaaaa          ",
  "   cc cccc cc           ",
  "%%%%%%%%%%%%%%%%%%%%%%%%",
  "%wwwwwwwwwwwwwwwwwwwwww@",
  "%wwkkwwwkkwwwkkwwwkkwww@",
  "%wwkkwwwkkwwwkkwwwkkwww@",
  "%wwwwwwwwwwwwwwwwwwwwww@",
  "%@@@@@@@@@@@@@@@@@@@@@@@",
  "%wwwwwwwwwwwwwwwwwwwwww@",
  "%wwkkkkkkkkkkkkkkkkkkww@",
  "%wwkkkkkkkkkkkkkkkkkkww@",
  "%wwkkkkkkkkkkkkkkkkkkww@",
  "%wwkkkkkkkkkkkkkkkkkkww@",
  "%wwkkkkkkkkkkkkkkkkkkww@",
  "%wwwwwwwwwwwwwwwwwwwwww@",
  "%wwwwwwwwwwwwwwwwwwwwww@",
  "@@@@@@@@@@@@@@@@@@@@@@@@",
  " kk                  kk ",
];
/* Nobody has cooked here for a long time. */
export const COLD_STOVE = STOVE.map((row, index) => (index < 6 ? " ".repeat(row.length) : row));

/* A tablecloth, a cup and a bowl. */
export const KITCHEN_TABLE = [
  "      www               ",
  "      wwww    wwwwwwww  ",
  "      wwww     wwwwww   ",
  "%%%%%%%%%%%%%%%%%%%%%%%%",
  "%w##w##w##w##w##w##w##w@",
  "%##w##w##w##w##w##w##w#@",
  "%w##w##w##w##w##w##w##w@",
  "@ @ @ @ @ @ @ @ @ @ @ @ ",
  " %@                  %@ ",
  " %@                  %@ ",
  " %@                  %@ ",
  " %@                  %@ ",
  " %@                  %@ ",
  " %@                  %@ ",
];

/* It lies on the table, so there is nothing under it. */
export const KEY = [
  "  aaaa              ",
  " a    a             ",
  " a    aaaaaaaaaaaaa ",
  " a    a        a a  ",
  "  aaaa         a a  ",
  ...Array<string>(11).fill(" ".repeat(20)),
];

/* Two swings. One of them is always moving a bit. */
export const SWING = [
  "    %%%%%%%%%%%%%%%%%%%%%%%%%%%%%%    ",
  "  %@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@%@   ",
  "   %@   w    w          w    w   %@   ",
  "  %@    w    w          w    w    %@  ",
  "  %@    w    w         w    w     %@  ",
  "  %@    w    w         w    w     %@  ",
  "  %@    w    w         w    w     %@  ",
  " %@     w    w        w    w       %@ ",
  " %@     w    w        w    w       %@ ",
  " %@     w    w        w    w       %@ ",
  " %@     w    w       w    w        %@ ",
  " %@    rrrrrrrr      w    w        %@ ",
  "%@     @@@@@@@@     cccccccc        %@",
  "%@                  @@@@@@@@        %@",
  "%@                                  %@",
  "%@                                  %@",
  "%@                                  %@",
];
/* The same one, further to the right. */
export const SWING_BACK = [
  "    %%%%%%%%%%%%%%%%%%%%%%%%%%%%%%    ",
  "  %@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@%@   ",
  "   %@   w    w          w    w   %@   ",
  "  %@    w    w          w    w    %@  ",
  "  %@    w    w           w    w   %@  ",
  "  %@    w    w           w    w   %@  ",
  "  %@    w    w           w    w   %@  ",
  " %@     w    w            w    w   %@ ",
  " %@     w    w            w    w   %@ ",
  " %@     w    w            w    w   %@ ",
  " %@     w    w             w    w  %@ ",
  " %@    rrrrrrrr            w    w  %@ ",
  "%@     @@@@@@@@           cccccccc  %@",
  "%@                        @@@@@@@@  %@",
  "%@                                  %@",
  "%@                                  %@",
  "%@                                  %@",
];

/* The bark is white, with black marks. */
export const BIRCH = [
  "        k          k      ",
  "   k     k   w    k   k   ",
  "    k     k  w   k   k    ",
  " k   kk    k w  k  kk  k  ",
  "  kk   kk   kwwk kk   k   ",
  "    kk   kk  ww kk  kk    ",
  "      kk  kk ww k kkk     ",
  "  k     kk  kww kk     k  ",
  "   kkk    kk ww k   kkk   ",
  "      kkk   kww kkkk      ",
  "         kk  wwk          ",
  "           kkww           ",
  "             ww           ",
  "            www           ",
  "            wkw           ",
  "            www           ",
  "            www           ",
  "            kkw           ",
  "            www           ",
  "            www           ",
  "            wkk           ",
  "            www           ",
  "            www           ",
  "            wkw           ",
  "            www           ",
  "           wwww           ",
  "           kkww           ",
  "           wwww           ",
  "           wwkk           ",
  "           wwww           ",
  "           wwww           ",
  "           wkkw           ",
  "          wwwwww          ",
];

/* It belongs to somebody who counts too fast. */
export const SLED = [
  "rrrrrrrrrrrrrrrrrrrr  ",
  "%%%%%%%%%%%%%%%%%%%%w ",
  "@@@@@@@@@@@@@@@@@@@@ w",
  " %@   %@    %@   %@  w",
  " %@   %@    %@   %@ w ",
  "wwwwwwwwwwwwwwwwwwww  ",
];

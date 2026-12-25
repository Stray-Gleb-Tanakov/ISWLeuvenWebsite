/* Drawings of what stands in the basements. The letters are explained in sprites.ts. */

/* A sheet, a shirt and two socks. There is no wind down here. */
export const LAUNDRY = [
  "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
  "  k        k  k    k  k  k k  ",
  " %wwwwwwwwwww@ %%%%%%%  ww w  ",
  " %wwwwwwwwwww@%%#####%% ww ww ",
  " %wwwwwwwwwww@%@#####@% w@ w@ ",
  " %wwwwwwwwwww@  #####   w@ w@ ",
  " %wwwwwwwwwww@  #####   ww@ww@",
  " %wwwwwwwwwww@  #####         ",
  " %wwwwwwwwwww@  @@@@@         ",
  " %wwwwwwwwwww@                ",
  " @@@@@@@@@@@@@                ",
  "                              ",
  "       %%%%%%%%%%             ",
  "       %wwwwwwwwg             ",
  "       %ww@@@@www             ",
  "       %w@kkkk@ww             ",
  "       %w@kwwk@ww             ",
  "       %ww@@@@www             ",
  "       @@@@@@@@@@             ",
];
export const LAUNDRY_MOVING = [
  LAUNDRY[0],
  LAUNDRY[1],
  ...LAUNDRY.slice(2, 11).map((row) => ` ${row.slice(0, -1)}`),
  ...LAUNDRY.slice(11, 15),
  "       %w@kwwk@ww             ",
  "       %w@kkkk@ww             ",
  ...LAUNDRY.slice(17),
];

/* It goes round and round. Somebody has built a bus stop next to it. */
export const TRAIN = [
  "                      @@@     ",
  "                      %@%     ",
  "    aa                % %     ",
  "  rrrr%%%%%%%        g% %g    ",
  "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
  "%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%",
  "@############################@",
  "  %@                      %@  ",
  "  %@                      %@  ",
  "  %@                      %@  ",
  "  %@                      %@  ",
];
export const TRAIN_FURTHER = [
  "                      @@@     ",
  "                      %@%     ",
  "           aa         % %     ",
  "         rrrr%%%%%%% g% %g    ",
  ...TRAIN.slice(4),
];

/* A bedsheet with a picture on it: somebody with a flashlight, seen from behind. */
export const CINEMA = [
  "@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
  "@eeeeeeeeeeeeeeeeeeeeeeeeee@",
  "@eeeeeeeeeeekkkkeeeeeeeeeee@",
  "@eeeeeeeeeekkkkkkeeeeeeeeee@",
  "@eeeeeeeeeekkkkkkeeeeeeeeee@",
  "@eeeeeeeeeeekkkkeeeeeeeeeee@",
  "@eeeeeeeekkkkkkkkkkeeeeeeee@",
  "@eeeeeeekkkkkkkkkkkkeeeeeee@",
  "@eeeeeeekkkkkkkkkkkkeeeeeee@",
  "@eeeeeeekkkkkkkkkkkkeeeeeee@",
  "@eeeeeeekkkkkkkkkkkkeeeeeee@",
  "@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
  "                            ",
  " %%%   %%%   %%%   %%%   %%%",
  " %#@   %#@   %#@   %#@   %#@",
  " %%%   %%%   %%%   %%%   %%%",
  " % %   % %   % %   % %   % %",
];
export const CINEMA_FLICKER = CINEMA.map((row, index) => (index > 0 && index < 11 ? row.replace(/e/g, "w") : row));

/* Older than the house. Somebody keeps it in tune. */
export const PIANO = [
  "%%%%%%%%%%%%%%%%%%%%%%%%%%",
  "%########################@",
  "%###wwwwwwww#wwwwwwww####@",
  "%###w@@w@@@w#w@@@w@@w####@",
  "%###w@w@@@@w#w@@w@@@w####@",
  "%###wwwwwwww#wwwwwwww####@",
  "%########################@",
  "%wkwkwwkwkwkwwkwkwwkwkwkw@",
  "%wwwwwwwwwwwwwwwwwwwwwwww@",
  "@@@@@@@@@@@@@@@@@@@@@@@@@@",
  "%#@    %%%%%%%%%%      %#@",
  "%#@     %#    #@       %#@",
  "%#@     %#    #@       %#@",
  "%#@  aa %#    #@       %#@",
];

/* Eleven of them, on the warm pipe and under it. */
export const CATS = [
  "      # #          k k        ",
  " k k  ###   w w    kkk   # #  ",
  " kkk  g#g   www    gkg   ###  ",
  " gkgk#####  gwgww  kkkkk g#g##",
  "%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%",
  "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
  "  %@                      %@  ",
  "  %@  # #       w w       %@  ",
  "  %@  ###  k k  www   % % %@  ",
  "  %@  g#g  kkk  gwg   %%% %@  ",
  "  %@ ##### gkg wwwww  g%g %@  ",
  "  %@ #######kkwwwwwww %%%%%@  ",
];
export const CATS_ASLEEP = CATS.map((row) => row.replace(/g/g, "@"));

/* A sled, a box with two cups on it, and a suitcase. It's packed. */
export const SUITCASE = [
  "  %wwwwwwww@                  ",
  "  %w@@@@w@w@        ww  ww    ",
  "  %wwwwwwww@        w@w w@w   ",
  "      @@          %%%%%%%%%%  ",
  "      @@          %########@  ",
  "     @@@@         %########@  ",
  "  %%%%%%%%%%      %########@  ",
  "  %####r###@      @@@@@@@@@@  ",
  "  %#r######@  r               ",
  "  %########@ rrrrrrrrrrrrrrr  ",
  "  %########@ @@@@@@@@@@@@@@@w ",
  "  @@@@@@@@@@ wwwwwwwwwwwwwww  ",
];

/* Pickles, plums, and something from 1994. */
export const SHELF = [
  "%%%%%%%%%%%%%%%%%%%%",
  "%  gg  rr  gg  aa  @",
  "%  gg  rr  gg  aa  @",
  "%%%%%%%%%%%%%%%%%%%@",
  "%  rr  rr      gg  @",
  "%  rr  rr      gg  @",
  "%%%%%%%%%%%%%%%%%%%@",
  "%  aa  gg  aa  kk  @",
  "%  aa  gg  aa  kk  @",
  "%%%%%%%%%%%%%%%%%%%@",
  "%@                %@",
];

export const BOXES = [
  "     %%%%%%%%%%     ",
  "     %####a###@     ",
  "     %####a###@     ",
  "     @@@@@@@@@@     ",
  " %%%%%%%%% %%%%%%%%%",
  " %###a###@ %####a##@",
  " %###a###@ %####a##@",
  " %###a###@ %####a##@",
  " @@@@@@@@@ @@@@@@@@@",
];

export const BICYCLE = [
  "     %%%          @@    ",
  "      %           @     ",
  "      %%%%%%%%%%%%%     ",
  "      %%          %     ",
  "  @@@@ % %      % @@@@  ",
  " @    @   %    % @    @ ",
  "@   w  @   %  % @   w  @",
  "@  www%%%%%%%%  @  www @",
  "@   w  @        @   w  @",
  " @    @          @    @ ",
  "  @@@@            @@@@  ",
];

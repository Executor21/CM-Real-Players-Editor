CM Real Players Editor - Version 1.6
for Championship Manager 01/02 Bosman Edition 0.8.0+
(c) 2026 Executor21
Free and open source software (MIT license)
https://github.com/Executor21/CM-Real-Players-Editor

CONTENTS
  CM Real Players Editor 1.6 x64.exe        Portable program for 64-bit Windows 10 / 11, nothing to install.
  CM Real Players Editor 1.6 x32.exe        The same for 32-bit Windows 10.
  CM Real Players Editor 1.6 Win7 x64.exe   For 64-bit Windows 7 / 8 / 8.1.
  CM Real Players Editor 1.6 Win7 x32.exe   For 32-bit Windows 7 / 8 / 8.1.
  CM Real Players Editor 1.6 Source.zip     Source code (Electron).

WHAT IT DOES
  Edits real_players.tsv, the list of real players who join a game of the Bosman Edition in later seasons.
  The file is in the Seasons folder of the game. real_player_clubs.tsv and real_player_nations.tsv have to stay
  next to it, or the game adds no real players.

IMPORT AND EXPORT
  File > Export Players writes players to Excel or CSV. Change them there and bring them back with
  File > Import Players: every player is found again and a preview shows what changes, before anything happens.
  File > Save Import Template makes an empty sheet. Its second page says what goes in each column.
  Nothing is written to real_players.tsv until you save, and the first save keeps a copy (real_players.tsv.bak).

FIND DUPLICATES
  Certain    the game itself takes the two rows for one person: same names, same birth date.
  Likely     names and birth dates that nearly agree.
  Possible   same birth date and a similar name. Twins are found here too, so look before you delete.

What is new in each version: CHANGELOG.md in the source.

BUILDING THE EXE FROM SOURCE
  1. Install Node.js (version 18 or newer).
  2. Unzip the source and open a command prompt in that folder.
  3. npm install
  4. npm run dist        (64-bit)   or   npm run dist32        (32-bit)
     npm run dist:win7   (64-bit)   or   npm run dist32:win7   (32-bit) for Windows 7 / 8
  The exe is written to dist\CM Real Players Editor.exe
  (npm start runs the program without building it).
  npm test        checks the file format, the rules of the game, import, export, duplicates and the Greek texts
  npm run test:ui opens the program and clicks through it

SOURCE FILES
  main.js       Windows, menu bar, file dialogs, unsaved-work checks
  preload.js    Bridge between the windows and main.js
  index.html    Main window: player list, filters, save with review
  player.html   Player window: details, attributes, positions, profiles
  common.js     real_players.tsv read/write (ANSI, LF), the game's rules, themes
  longlist.js   Long lists that open whole, with a scroll bar
  panels.js     Import Players, Export Players and Find Duplicates windows
  transfer.js   Columns of the tables, reading CSV, the plan of an import
  duplicates.js The three grades of duplicates
  tables.js     Reading and writing XLSX (lib/cm0102-core, from CM0102 Tools Core, and lib/unzip.js)
  i18n.js, lang_el.js  English / Greek
  model.js      Attribute model fitted on the 3734 players of the 0.8.0 list
  common.css    Dark and Light colours
  afterPack.js  Puts the icon and version info into the exe
  icon.svg      Drawing of the program icon (icon.png and icon.ico are made from it)

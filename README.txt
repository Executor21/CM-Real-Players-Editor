CM Real Players Editor (Bosman Edition) - Version 1.1.2
for Championship Manager 01/02 Bosman Edition 0.8.0+
(c) 2026 Executor21

CONTENTS
  CM Real Players Editor.exe   Portable program for Windows x64, nothing to install.
  source\                      Source code (Electron).

BUILDING THE EXE FROM SOURCE
  1. Install Node.js (version 18 or newer).
  2. Open a command prompt in the source folder.
  3. npm install
  4. npm run dist
  The exe is written to source\dist\CM Real Players Editor.exe
  (npm start runs the program without building it).

SOURCE FILES
  main.js       Windows, file dialogs, unsaved-work checks
  preload.js    Bridge between the windows and main.js
  index.html    Main window: player list, filters, save with review
  player.html   Player window: details, attributes, positions, profiles
  common.js     real_players.tsv read/write (ANSI, LF), the game's rules, themes
  model.js      Attribute model fitted on the 3734 players of the 0.8.0 list
  common.css    Dark and Light colours
  afterPack.js  Puts the icon and version info into the exe

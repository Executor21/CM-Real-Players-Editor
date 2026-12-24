CM Real Players Editor - Version 1.5
for Championship Manager 01/02 Bosman Edition 0.8.0+
(c) 2026 Executor21

CONTENTS
  CM Real Players Editor 1.2.0 x64.exe   Portable program for 64-bit Windows, nothing to install.
  CM Real Players Editor 1.2.0 x32.exe   The same for 32-bit Windows.
  CM Real Players Editor 1.2.0 Source.zip  Source code (Electron).
  (Electron 33 needs Windows 10 or newer.)

NEW IN 1.2.0
  - Menu bar in the main window, like CM Scout, CM Tactic Ranks and CM Start Year:
      File:  Open, Save, Save As, Exit
      Edit:  Add Player, Edit Player, Duplicate Player, Delete, Select All, Find,
             Sort & Renumber
      View:  Only Players with Problems, Reset Filters, Dark / Light theme
      Help:  About
    The keyboard shortcuts are the same as before and are shown in the menu.
    Items that cannot be used right now are greyed out, like the toolbar buttons.
  - The "files missing next to real_players.tsv" message now has only an OK button.
  - All questions and messages use the program's own dialogs (same look and theme),
    not Windows message boxes. Only Open and Save As use the Windows file dialogs.
  - New program icon (player card with a pencil).
  - The exe's file version now matches the program version.

NEW IN 1.1.3
  - The game reads real_players.tsv only together with real_player_clubs.tsv and
    real_player_nations.tsv from the same folder; if one is missing, no real player
    joins. The editor now warns when they are not next to the file you open or save.
  - Nations named in real_player_nations.tsv (e.g. "China PR", "Netherlands Antilles")
    no longer give a "check the spelling" warning; nations are compared like the game
    does (no case, no accents).
  - Names with letters that Windows-1252 does not have (e.g. Ł, ć) are now an error
    instead of being saved silently as "?"; tabs, line breaks and quotes too.

BUILDING THE EXE FROM SOURCE
  1. Install Node.js (version 18 or newer).
  2. Unzip the source and open a command prompt in that folder.
  3. npm install
  4. npm run dist        (64-bit)   or   npm run dist32   (32-bit)
  The exe is written to dist\CM Real Players Editor.exe
  (npm start runs the program without building it).

SOURCE FILES
  main.js       Windows, menu bar, file dialogs, unsaved-work checks
  preload.js    Bridge between the windows and main.js
  index.html    Main window: player list, filters, save with review
  player.html   Player window: details, attributes, positions, profiles
  common.js     real_players.tsv read/write (ANSI, LF), the game's rules, themes
  longlist.js   Long lists that open whole, with a scroll bar
  model.js      Attribute model fitted on the 3734 players of the 0.8.0 list
  common.css    Dark and Light colours
  afterPack.js  Puts the icon and version info into the exe
  icon.svg      Drawing of the program icon (icon.png and icon.ico are made from it)

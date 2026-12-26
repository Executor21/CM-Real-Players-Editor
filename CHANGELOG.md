# Changelog — CM Real Players Editor

## 1.6
- **Import Players (XLSX, CSV, TSV)** with a preview: new players, updated players with every change, players that are possibly in the list already, and lines with problems, each with its line number and the reason. You choose what comes in. Drag and drop works too.
  - A player is found again by the rule of the game (names and birth date), then by his ID with the same name or birth date, then by a name that only one player has.
  - Only names, birth date, nation, Entry Year, position, CA and PA are needed. Missing attributes are made like Auto Attributes, or stay unknown. Names of nations and clubs take the spelling of the list and of `real_player_clubs.tsv`. Letters the game does not have (Ł, ć) are written plain, and the preview says so.
  - Another `real_players.tsv` can be imported in the same way. The column names of CM Database Tool are understood.
- **Export Players** (all, shown or selected) to Excel or CSV, and **Save Import Template**. The second sheet says what goes in each column.
- **Find Duplicates** in three grades: Certain (the game itself takes the two rows for one person), Likely and Possible. The rows stand next to each other with their differences marked; choose the one that stays, or answer Not The Same, which is remembered.
- **Undo / Redo** (Ctrl+Z, Ctrl+Y) for every change of the list.
- **Greek**, next to English (Options, or the View menu).
- Automatic tests (`npm test`, `npm run test:ui`).
- **Fix:** saving a player of a club whose name ends in a space in the game ("CSDC Deportivo Pereira ") lost that space, and the game could no longer find his club by that name.
- Opening a file says when values outside 0-20 had to be corrected, and the review before saving says when lines could not be read.

## 1.5
- **Every list opens whole, with a scroll bar.** The review before saving shows all the added, modified and removed players (it stopped at 150 of each).
- Player window: Nation, Second Nation, Club and Club Nation open the whole list when you click in the box, also when a name is already written there. Typing narrows the list; a name that is not in it can still be typed.

## 1.4
- **Fix:** a player window left open while you opened another file could overwrite a different player. The player windows now close with their file, after a question when they hold unsaved edits.
- Drag and drop also works in the Windows 7 build. About shows the version of the program.

## 1.3
- **Windows 7 / 8 / 8.1 builds** (Electron 22, the last version that runs there): `... Win7 x64.exe` and `... Win7 x32.exe` next to the normal ones. Same program and version; build them with `npm run dist:win7` and `npm run dist32:win7`.
- **The buttons moved to a side panel** (File, Players, Options), grouped like the sidebar of CM Database Tool 3.1; the filters stay at the top.
- The settings folder is now `%APPDATA%\CM Real Players Editor` (it was `cm0102-real-players-editor`; the old one is copied over once). The program is called "CM Real Players Editor" everywhere.
- **One look for all the tools.** The same About window everywhere (name, version, short description, free and open source note with a link to the repository, and `© 2026 Executor21` last). Every label, button and heading starts each word with a capital letter, menus included.
- Rounded version number (1.3).

## 1.2.0
- Menu bar in the main window (File, Edit, View, Help), like the other tools; shortcuts shown in the menu, unusable items greyed out.
- The "files missing next to real_players.tsv" message has only an OK button.
- All questions and messages use the program's own dialogs, not Windows message boxes. Only Open and Save As use the Windows file dialogs.
- New icon (player card with a pencil). The exe's file version now matches the program version.

## 1.1.3
- Warning when real_player_clubs.tsv and real_player_nations.tsv are not next to the file you open or save (the game reads real_players.tsv only together with them).
- Nations named in real_player_nations.tsv no longer give a spelling warning; nations are compared like the game does (no case, no accents).
- Letters Windows-1252 does not have (e.g. Ł, ć), tabs, line breaks and quotes are now an error instead of being saved as "?".

## 1.1.2 and earlier
- Earlier versions (1.0.x, 1.1.0-1.1.2) were uploaded to GitHub without a change list. The editor edits real_players.tsv for the Bosman Edition "real new players" rule: player list with filters, player window (details, attributes, positions, profiles), check against the game's rules, save with review. The attribute model was fitted on the 3,734 players of the 0.8.0 list.

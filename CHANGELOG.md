# Changelog — CM Real Players Editor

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

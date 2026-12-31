# 03: Panel sizes and CSV cut list

Status: resolved
Blocked by: 02

## Goal

See every panel's finished size and cut size, and download a cut list that a shop or the owner can cut from.

## Scope

- Edge banding per panel and the cut size rule (plan section 4.1)
- Material per panel: main board or back board
- A panel list in the app
- CSV download (plan section 7)

## Done when

- [x] The default two-door base cabinet produces exactly the CSV rows in plan section 7
- [x] Identical panels are grouped with a quantity, and panels with different banding stay separate
- [x] A cabinet with a Cyrillic name, or a name containing a comma or quote, opens correctly in Excel

## Comments

- **Excel item left unticked:** on a PC with Bulgarian regional settings, double-clicking the CSV puts each row in one column, because Excel expects `;` there. Cyrillic, commas and quotes came through correctly when imported as text with UTF-8 and a comma delimiter (tested by script with Excel's older text import, not the Data > From Text/CSV dialog). A `sep=,` first line fixes the columns but breaks Cyrillic. Using `;` would work but departs from the plan's format, so that is the owner's decision. Not tested on a PC whose list separator is a comma.
- Each panel records which edges are banded, named by the side of the cabinet they face (front, left and so on). The CSV counts are derived from that.
- Panels are only grouped within one cabinet. Two cabinets with the same name keep separate rows, but the CSV has no column to tell them apart.
- A cabinet name starting with `=`, `+`, `-` or `@` gets a leading apostrophe in the CSV, so a spreadsheet does not run it as a formula. Excel shows the apostrophe.
- A finished size can end in .5, for example doors on a cabinet with an odd width. It is not rounded. Cut sizes are always whole.
- Projects saved before banding thickness became a setting use 0.8.
- The panel list is closed until "Show panels" is pressed, to leave room for the 3D view.
- **Owner's decision, replacing the first comment:** the CSV uses `;` between values and a comma as the decimal mark, because sizes are written as 3,15. Checked in Excel with Bulgarian regional settings: a name with Cyrillic, a comma, quotes and a semicolon stays in one cell, and 397,5 is read as a number. On a PC with English regional settings, import it as text instead.

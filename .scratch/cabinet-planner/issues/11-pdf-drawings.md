# 11: PDF drawings

Status: resolved
Blocked by: 06

## Goal

Download a printable PDF to take into the garage.

## Scope

- Overview, cabinet and panel pages (plan section 7)
- The shopping list, including countertop length (plan section 4.9)
- The same drawing structure as the on-screen drawings
- An embedded font that covers Cyrillic

## Done when

- [x] Drawings match the on-screen ones and stay sharp when zoomed
- [x] Labels and dimensions do not overlap on the default two-door base cabinet's pages
- [x] A cabinet with a Cyrillic name exports correctly
- [x] Unconfirmed values are marked on every page that uses them
- [x] Shopping list quantities match the holes and panels in the project

## Comments

- **Pages:** overview (elevation, cabinet list, obstacle list), shopping list on its own page, then each cabinet followed by its drilled panels. Cabinets have numbers and obstacles letters, because names do not always fit in the elevation. A panel whose holes were left out because of an error still gets its page, which says not to drill.
- **Unconfirmed values** are marked on every page about something that uses them. The overview lists all that the project uses, and a cabinet's page those of its panels. The shopping list shows the mounting plate's height, so it is marked there too.
- **Board area** is the net area of the cut sizes. **Banding** is the net length of the banded finished edges. Nothing is added for saw cuts, waste or trimming, and the list says so.
- **Legs:** the plan gives no number. The list counts 4 per cabinet on legs, at any width, from the same function as the 3D view (`legs.ts`). A very wide cabinet may need more.
- **Countertop:** `Template.isBaseCabinet` says what a countertop lies on. The thickness is a project setting, because the plan says it adds to height: the overview draws it and includes it in "Top at" (858 for the default base cabinet). It is not in the 3D view, and overlaps with obstacles do not take it into account. A run also ends where the height changes. Overhang is not included.
- **Not on the shopping list,** because the plan does not mention them: screws, and what fixes the thin back. The list says so.
- **Font:** Liberation Sans 2.1.5 (SIL Open Font License 1.1, in `src/pdf/fonts`). It has the same letter widths as Arial, which the on-screen drawings use. Characters it lacks are printed as "?".
- The layout's estimate of text widths was too low for wide capitals such as "Ш" and "W", so a long name could run off the sheet. It now never is, which a test checks for every character of the font.
- **Printing:** the PDF asks for 100% scale, but the panels are drawn smaller than life. Use the dimensions, never measure the paper.
- **For issue 10:** `PdfButton` takes a `blockedReason`. Until it is given one, a project with errors can still be exported, with the errors marked.

# 02: Wall and first cabinet in 3D

Status: resolved
Blocked by: none

## Goal

Open the app, set the wall's size, add a two-door base cabinet, change its dimensions and see it in 3D. This sets up the project and the path every later issue builds on.

## Scope

- Project setup as in plan section 8, with Vitest
- Wall width and height
- The two-door base template, without holes yet
- The pure function that turns a cabinet and settings into panels, each with a finished size and a position
- 3D view with white panels and dark edge lines
- Editing the cabinet's name, width, height and depth
- Autosave of the current project in the browser

## Done when

- [x] An 800 × 720 × 560 cabinet shows every panel from plan section 4.2 in the right place, on 100 mm legs
- [x] Changing a dimension updates the 3D view immediately
- [x] Reloading the page keeps the wall and cabinet
- [x] Tests cover the finished panel sizes of the default cabinet

## Comments

- Added a "Show doors" checkbox to the 3D view, because closed doors hide the shelf, bottom and thin back.
- The adjustable shelf sits halfway between the bottom and the top rails. The plan does not give a height.
- This template is limited to 1200 high, because taller cabinets need a fixed shelf (plan section 4.6). Its other limits are 200-2800 wide and 200-1200 deep.
- The "Add" button is only shown until there is a cabinet. Adding more is issue 04.

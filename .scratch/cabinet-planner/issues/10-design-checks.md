# 10: Design checks

Status: resolved
Blocked by: 04, 06

## Goal

Stop designs that cannot be built from reaching the workshop, and point out risky ones.

## Scope

- All errors and warnings in plan section 5, in one list
- Clicking an entry selects the cabinet or panel it is about
- Errors disable the exports and say why
- An editable shelf span limit

Checks for templates that do not exist yet are added with that template.

## Done when

- [x] Each error and warning has a test with a design that triggers it
- [x] Hole collisions are found between holes drilled from opposite faces of a panel
- [x] Every default template passes with no errors
- [x] Warnings never block an export

## Comments

- **For the owner:** base cabinets over 753 high, and one-door ones from 687 wide, now have an error, so nothing can be exported. Their doors get a third hinge level with the shelf, and only 0.75 of board is left between a shelf-pin hole and a mounting plate hole. The plan's rules cause this (see issue 06). It goes away once the shelf is moved out of the hinge's way.
- **Board around a hole:** at least 1 mm, to other holes, to the far face and to the panel's edges. Less is an error, because chipboard that thin breaks out. The plan gives no figure. The default cabinets have at least 2 between holes.
- Holes are taken as cylinders with a flat bottom. The centre point of a drill bit reaches deeper and is not counted.
- The only holes that may meet are a Minifix bolt hole in a panel's end and the cam hole it ends in the centre of. Only holes for handles go through a panel. A new kind of hole may also be exactly as deep as the board, unless it is added to `BLIND` in `holeChecks.ts`.
- Hole collisions are true intersections in base cabinets 263-265, 269-283 and 315-329 high, as issue 06 found.
- **Past the wall:** the body and legs count, at both ends and the top. Doors and handles do not: closed doors are narrower than the body, and they stick out into the room.
- **Sheet:** only the main board is checked, as 2800 ? 2070 by cut size, with nothing taken off for trimming the sheet's edges. The back board's sheet size is unconfirmed, so a thin back is never reported. A two-door base cabinet can have one up to 2798 long: check that with the supplier.
- **Shelf span:** the shelf's own length, or the parts between uprights that touch its underside. The default limit of 800 is reached by a cabinet 838 wide.
- A shelf in a hinge's way stays a warning, as in issue 06, although it cannot be built like that. The plan does not list it as an error.
- **Drawings:** an error anywhere in a cabinet puts "Do not drill from this drawing" on all its drawings. Warnings about drilling are printed too, but not those about shelf spans and door widths.
- The sidebar marks each cabinet and obstacle with its worst problem, and the messages are only in the list. In 3D the colours now cover every problem, not only overlaps.
- The errors for drawers (no runner fits) and the warning for a 3 mm bottom come with issue 08. They reach the list through `withProblems`.
- Panels larger than the sheet, and doors beyond the hinge limits, cannot be made within the current templates' size limits. Their tests use larger cabinets.

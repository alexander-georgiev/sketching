# 04: Arrange cabinets on the wall

Status: resolved
Blocked by: 02

## Goal

Place several cabinets along the wall, around windows, sockets and pipes.

## Scope

- Adding, duplicating and deleting cabinets
- Dragging along the wall, snapping to its ends and to neighbouring cabinets
- Typing an exact position, and a height above the floor
- Remaining free wall length
- Obstacles: add, name, size, move and delete
- Highlighting overlaps between cabinets, and between a cabinet and an obstacle

## Done when

- [x] Snapped cabinets touch with no gap or overlap
- [x] A wall cabinet above a base cabinet does not count as an overlap
- [x] Overlaps with cabinets and with obstacles look different, because one is an error and the other a warning (plan section 5)

## Comments

- "Height above the floor" is measured to a cabinet's lowest point: the feet if its template stands on legs, otherwise the body. A base cabinet on legs is at 0 with its body at 100. A wall cabinet will be at 1400. A raised cabinet keeps its legs at their normal length.
- Free wall length is the wall width with no cabinet at any height. Cabinets above one another count once, and obstacles are not subtracted.
- Cabinets snap within 12 pixels, so zooming in allows finer placement. They snap only to cabinets that share some height with them, so a base cabinet passes under a wall cabinet. A snap that would overlap another cabinet is skipped. Cabinets do not snap to obstacles.
- A new or duplicated cabinet goes in the first space free of cabinets and obstacles, then in the first free of cabinets only. If the wall is full, it goes at the left end and shows as an overlap.
- New and duplicated items get a number if their name is taken, because overlap messages use names.
- Obstacles are moved by typing, not by dragging, so that a measured position is not changed by accident.
- Errors are red with a solid outline and "Error:" in the sidebar. Warnings are amber with a dashed outline and "Warning:". An overlapped obstacle's outline shows through the cabinet in front of it.
- Shrinking the wall or widening a cabinet can leave it past the wall's end. This is not highlighted yet: that check is in issue 10.
- The wall cabinet template does not exist yet (issue 07), so the second item was checked with a base cabinet raised to 1400.
- **Added later for the owner:** a concrete column, 400 wide and 400 deep by default, and always as high as the wall. It is solid, so a cabinet in the same place is an error and blocks the export, unlike with other obstacles. Cabinets snap to its sides, and it is subtracted from the free wall length. No check covers doors that would hit a column deeper than the cabinet beside it.

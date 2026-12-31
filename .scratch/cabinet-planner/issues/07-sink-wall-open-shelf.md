# 07: Sink base, wall cabinet and open shelf unit

Status: resolved
Blocked by: 06

## Goal

Add the three templates that vary the basic body.

## Scope

- **Sink base:** no shelf, no thin back, a lower back rail, and a sink shown in 3D
- **Wall cabinet:** one or two doors, a solid top, a back rail at the top, and handles near the bottom
- **Open shelf unit:** no doors, one fixed shelf and three adjustable ones
- The rule that cabinets over 1200 tall get a fixed shelf

## Done when

- [x] Default sizes and contents match plan section 6
- [x] Shelves in the wall cabinet stop short of the back rail: 282 deep at the default depth
- [x] The open shelf unit's fixed shelf has Minifix and dowel holes that line up with its sides
- [x] Making any cabinet taller than 1200 adds the fixed shelf

## Comments

- **Shelf heights** follow one rule, now in plan section 4.6. It solves the clash from issue 06: a shelf moves out of the way of a hinge. A test checks every whole height of every template, at two widths.
- **Still a warning:** base cabinets 263-295 high and wall cabinets 263-318 high have no room for every shelf between their hinges. Base cabinets up to 359 high and wall cabinets up to 446 high can get fewer spare pin holes. Wide, heavy doors get more hinges, and with a door 1200 wide this goes up to 516.
- **Spare heights count as shelf heights:** the shelf has to clear the hinges there too, not only its pins. The clearance of 5 is there because the hinge's length is only scaled from a photo.
- **Taller than 1200:** the number of adjustable shelves stays the same and is divided over the two spaces. The sink base has none, so it only gets the fixed shelf.
- **Height limits:** 2500 for cabinets with doors, because hinges carry doors up to 2500 high, and 2800 for the open shelf unit. A wide door can still be too heavy, which is an error. A thin back over 2070 in both directions is larger than the main board's sheet. Nothing reports that until issue 10.
- **Sink base:** the back rail stands on the bottom, 18-118 high. Its joints are 43 and 93 up, at least 53 from the bottom's joints. Its cams face the open back, so tighten them before the cabinet goes against the wall. The body stands 3 from the wall, like its neighbours, so that the fronts line up. Between the top rails there is 360 front to back for the sink. The sink in 3D is only a picture, and is left out where it would not fit.
- **Wall cabinet:** the thin back covers the cams of the back rail, so tighten those before fixing the thin back.
- **Open shelf unit:** it has no legs, because the plan mentions them only for base cabinets. It keeps its fixed shelf at any height, and is at least 600 high. The odd adjustable shelf goes above the fixed one, which leaves the higher openings at the bottom.
- **Handles on tall base cabinets** are still 60 from the top, as the plan says for floor cabinets. On one 2500 high that is out of reach.
- **Holes from both faces:** only doors have them, for hinges and handles, and they do not meet.
- **Drawings:** letters now also avoid numbers, and the 0 of a row stays at its corner. Some labels still touch in a one-door base 200 deep and up to 400 high, and in a fixed shelf over 2700 long and under 200 deep.

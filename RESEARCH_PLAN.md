# Cabinet Planner: Plan

A browser app for planning cabinets along one measured wall. You place cabinets from templates, adjust their dimensions, and export a cut list (CSV) and dimensioned drilling drawings (PDF).

Terms are defined in [GLOSSARY.md](./GLOSSARY.md). Work is split into issues under [.scratch/cabinet-planner/issues](./.scratch/cabinet-planner/issues/).

All measurements are in millimetres.

## 1. Purpose and scope

The first user is the owner, building a garage kitchen. Others can use the app, but there are no accounts and no backend. The app, drawings and exports are in English.

**v1 is done** when one real 800 mm two-door base cabinet has been built from the app's output.

**In v1**
- One straight wall with rectangular obstacles and concrete columns
- Seven templates (section 6)
- 3D view, 2D drilling drawings, CSV cut list, PDF
- Several projects saved in the browser, plus saving to and opening from a file

**Not in v1**
- Sheet optimizer (the CSV can feed an external one)
- Sliding doors
- Corners and multiple walls
- Countertop panels and sink cutout drawings
- Plinths
- CNC files

**Cutting:** panels may be cut by a shop or by the owner with a circular saw, so every panel must work either way: straight cuts only, no grooves. The owner drills everything with a jig.

## 2. Approach

Cabinets are parametric. A pure function turns a cabinet and the project settings into panels with sizes and holes. The 3D view, drawings, CSV and PDF all read that one result, so they cannot disagree.

Freeform modelling (SketchUp-style) was rejected: it is harder to use and allows cabinets that cannot be built.

## 3. Materials and hardware

| Item | Default | Source |
| --- | --- | --- |
| Main board | Smooth white melamine-faced chipboard, 18 mm, 2800 × 2070 sheet, no half sheets | [Rosi 02PR.7701-P00](https://rosi.bg/bg/katalog/laminirano-pdc-bialo-gladko-p0/2/25469) |
| Back board | 3 mm | Supplier to be confirmed |
| Edge banding | 0.8 mm | [Rosi banding](https://rosi.bg/bg/katalog/matovi-kantove/1/161) |
| Hinge | Samet Master 110°, full overlay, soft-close | [Rosi 11PS.5212.3D](https://rosi.bg/bg/katalog/panta-samet-invo-3d-110-zk-s-amortisyor-i-klips/2/571) |
| Joint fitting | Minifix, direct mounting, 18 mm version (13S.2600.18) | [Rosi 13S.2600](https://rosi.bg/en/catalogue/minifix-set-16-mm-direct-mounting/2/1385) |
| Dowel | Wood, Ø8 × 30 | Generic |
| Drawer runner | Ball-bearing, 45 mm high, soft-close, 300-600 mm in 50 mm steps, rated 35 kg | [Rosi 12SR.9515](https://rosi.bg/bg/katalog/teleskopicen-siecmen-vodac-h45-mm-s-amortisyor/2/394) |
| Handle | Iva, 128 mm hole spacing (also 96, 160, 192, 224) | [Rosi 09DO.10100](https://rosi.bg/bg/katalog/driezka-iva/2/301) |
| Legs | Adjustable, 100 mm | Generic |

One main board is used for everything, including fronts. Smooth white has no grain, so panels may be turned either way on a sheet.

### Unconfirmed values

These must be checked against the real items before drilling. Every drawing that uses one is marked "unconfirmed" until the owner confirms it.

| Value | Assumed | Why unconfirmed |
| --- | --- | --- |
| Samet mounting plate height | 5 | The hinge table is given for 5, but no plate listing was found |
| Plate setback from the side's front edge | 37 | Blum's figure |
| Plate hole spacing | 32, vertical | Blum's figure |
| Hinge cup drilling depth | 13 | The cup is 12.5 deep; the hole depth is not stated |
| Hinge cup screw holes | Ø2.5 × 10 deep | Not stated. A small pilot hole for a 3.5 mm chipboard screw |
| Mounting plate screw holes | Ø2.5 × 10 deep | Not stated. A small pilot hole for a 3.5 mm chipboard screw |
| Runner clearance, each side | 13 | The supplier's drawing allows 12.5 to 13.5 |
| Runner screw holes | Ø2.5 × 10 deep | Not stated. A small pilot hole for a 3.5 mm chipboard screw |
| Rear screw of a 300 runner, from the side's front edge | 295.5 | The supplier's drawing starts at 350. This follows the longer runners |
| Front runner screw on a drawer box, from its front edge | 40 | Not stated. A guess from the supplier's photos |
| Rear runner screw on a drawer box, from its rear edge | 100 | Not stated. A guess from the supplier's photos |
| Drawer front screw holes | Ø2.5 × 10 deep | No screw is chosen yet. A small pilot hole for a 3.5 × 30 chipboard screw |
| Clearance hole for a drawer front screw | Ø4.5 | No screw is chosen yet |
| Clearance hole for a handle screw's head | Ø12 | The size of the heads is not stated |
| Minifix bolt hole in the side panel | Ø5 × 11 deep | The Ø5 thread is stated; the depth is not |

## 4. Geometry rules

Symbols: `W`, `H`, `D` are the cabinet body's width, height and depth, excluding legs, fronts and the thin back. `T` = 18 (board), `G` = 3 (door gap), `B` = 0.8 (banding).

### 4.1 Finished size and cut size

Formulas give the **finished size**. The **cut size** subtracts `B` for each banded edge, rounded to the nearest whole mm. Both are always shown.

Holes are measured from the finished, banded edges.

Default banding:
- Fronts: all four edges
- Other visible panels: the front edge only
- Rear rails, back rails and thin backs: none

### 4.2 Panels

Sides run the full height. Horizontal panels sit between them.

| Panel | Finished size | Used in |
| --- | --- | --- |
| Side ×2 | `H × D` | All |
| Bottom | `(W − 2T) × D` | All |
| Top | `(W − 2T) × D` | Wall cabinet, open shelf unit, wardrobe |
| Top rail ×2 | `(W − 2T) × 100` | Base cabinets, sink base, drawer base |
| Back rail | `(W − 2T) × 100` | Wall cabinet (at the top, for hanging), sink base (at the bottom) |
| Divider | From the bottom to the top shelf, `D − 20` deep | Wardrobe |
| Thin back | `(W − 2) × (H − 2)`, 3 mm | All except the sink base |
| Adjustable shelf | `(W − 2T − 2) × (D − 20)` | Per template |
| Fixed shelf | `(W − 2T) × (D − 20)` | Section 4.6 |

The thin back is fixed onto the rear edges. Back rails sit inside the cabinet, flush with the rear edges, so shelves in a cabinet with a back rail are a further `T` shallower. The sink base's back rail stands on the bottom.

### 4.3 Doors

The door gap is the only input. It is the space between any two neighbouring fronts, so each front sits `G/2` inside its cabinet's edges.

- One door: `(H − G) × (W − G)`
- Two doors: `(H − G) × ((W − 2G) / 2)` each

An 800 × 720 cabinet gets two 717 × 397 doors, cut at 715 × 395.

### 4.4 Hinges

Hinge measurements belong to a hinge profile. Each profile has its own overlay formula, because they differ: at the same cup distance and a 0 mm plate, Rosi's own-brand hinge covers 3 mm more than Blum's.

For the default profile, with `K` the distance from door edge to cup edge and `P` the plate height:

```
overlay   = T − G/2       = 16.5
overlay   = 18 + K − P    (fitted to Samet's table, given for P = 5 and K = 3 to 7)
K         = 3.5
cup centre from the door edge = 17.5 + K = 21
```

If `K` falls outside 3-7, the design is an error.

- **Cup:** Ø35. Two fixing screws are 48 apart, 6 further from the door edge than the cup centre.
- **Height:** first and last hinge 100 from the door's top and bottom, the rest evenly spaced.
- **Side panel:** the hinge line is `G/2` further from the side's end than from the door's end. A hinge 100 from the door's end is 101.5 from the side's end.

**Hinge count:** the larger of the two results below. Door weight is estimated at 680 kg/m³. The limits are read from [Blum's chart](https://publications.blum.com/2024/catalogue/en/718/), which assumes doors up to 600 wide.

| Hinges | Door height up to | Door weight up to |
| --- | --- | --- |
| 2 | 750 | 6 kg |
| 3 | 1500 | 12 kg |
| 4 | 2100 | 17 kg |
| 5 | 2500 | 22 kg |

Beyond the last row is an error.

### 4.5 Joints

Panel joints use two Minifix and two dowels. Rail joints use two Minifix only.

- **Cam hole:** Ø15 × 13.5 deep, centred 34 from the panel's end
- **Bolt hole in the panel's end:** Ø8, at mid-thickness, 34 deep to meet the cam hole
- **Bolt hole in the facing panel:** see unconfirmed values
- **Dowel holes:** Ø8, 12 deep in the face and 20 deep in the end

Positions along a joint of length `J`, rounded to whole mm:

| Joint | Minifix from each end | Dowels from each end |
| --- | --- | --- |
| Rails | `J/4` | None |
| Panels, `J` under 250 | `J/5` | `2J/5` |
| Panels, `J` 250 or more | 50 | 82 |

Cam holes go on the least visible face: the underside of bottoms and shelves, the top of tops and top rails, and the rear of back rails. Those of the divider go on the side of the shelves.

### 4.6 Shelves

- Cabinets taller than 1200 get one fixed shelf near mid-height. The wardrobe follows section 6 instead.
- Adjustable shelves rest on four Ø5 pins, 12 deep: 37 from the side's front edge and 50 forward of the shelf's rear edge. In a divider they are at the same depths, which is 17 from its own front edge. Each shelf gets a spare set of holes 32 above and below.
- **Heights:** shelves start evenly spaced in the clear space, to the nearest 0.5. A fixed shelf is placed first, at mid-height. It divides the adjustable shelves equally above and below it, with an odd one above. Each shelf then moves the smallest distance that keeps it 5 clear of every hinge (taken as 60 long). For an adjustable shelf that includes its pins, and the shelf and pins at both spare heights. A shelf moves at most half an opening, and neighbouring shelves share the opening between them equally. If there is no such height, spare sets that do not fit are left out. If the shelf itself still does not fit, it stays evenly spaced and the design gets a warning.
- An unsupported span over 800 gives a warning. This is an editable rule of thumb, not a load calculation.

### 4.7 Drawers

One to four equal drawers, `n`.

- **Drawer front:** `((H − n·G) / n) × (W − G)`. Three drawers in a 600 × 720 cabinet are 237 × 597 each.
- **Runner:** the longest that fits in `D − 10`.
- **Box:** outer width `W − 2T − 2 × runner clearance`, length equal to the runner. Height is the front's height minus 54, up to 250, and the box starts 27 above the front's lower edge.
- **Box joints:** the box's front and back sit between its sides, using panel joints. Cam holes go on their outer faces.
- **Bottom:** 18 mm by default, between the sides and joined with panel joints. The 3 mm option is fixed underneath and gives a "light loads only" warning.

### 4.8 Handles

One handle size per project, which a cabinet can override. Holes are Ø5, straight through.

- **Doors:** vertical, 45 from the opening edge. The nearest hole is 60 from the top edge on floor cabinets and 60 from the bottom edge on wall cabinets. On the wardrobe, the handle is centred 1050 above the floor.
- **Drawers:** horizontal, centred on the front. The box needs clearance holes for the screw heads.

### 4.9 Countertop

Only a thickness (default 38) that adds to height, and a total length on the shopping list. Length is measured across each unbroken run of base cabinets, including sink and drawer bases.

## 5. Checks

**Errors block the export:**
- Cabinets overlap each other or a column, or extend past the wall
- Holes on a panel collide, including holes drilled from opposite faces
- The hinge cannot achieve the door gap
- A door is beyond the hinge limits
- No runner fits the depth
- A panel is larger than the sheet

**Warnings do not block it:**
- A cabinet overlaps an obstacle that is not a column
- A shelf span is over the limit
- A door is wider than 600
- A drawer uses the 3 mm bottom

## 6. Templates

Legs are a choice for every cabinet. The table gives the default.

| Template | W × H × D | Contents |
| --- | --- | --- |
| Base, two doors | 800 × 720 × 560, on legs | 1 adjustable shelf |
| Base, one door | 500 × 720 × 560, on legs | 1 adjustable shelf, hinged left or right |
| Sink base | 800 × 720 × 560, on legs | 2 doors, no shelf, open back with a lower back rail |
| Drawer base | 600 × 720 × 560, on legs | 3 equal drawers |
| Wall cabinet | 800 × 720 × 320, bottom at 1400 | 1 or 2 doors, 2 adjustable shelves, back rail at the top |
| Open shelf unit | 800 × 1800 × 400, no legs | No doors, 1 fixed and 3 adjustable shelves |
| Wardrobe | 1200 × 2100 × 600, no legs | 2 doors, layout below |

**Wardrobe layout:** a full-width fixed shelf leaves 300 clear below the top. A divider runs from the bottom to that shelf, making two compartments 573 wide. One side has a hanging rail. The other has one fixed middle shelf and four adjustable shelves. If it is put on legs, two more of them are under the divider.

## 7. Exports

### CSV cut list

UTF-8 with a byte-order mark, semicolons between the values and a comma as the decimal mark, so Excel opens it correctly with Bulgarian regional settings. Identical panels are grouped. `Banded_Long` and `Banded_Short` count the banded edges along the length and the width.

```csv
Cabinet;Panel;Material;Thickness;Finished_Length;Finished_Width;Cut_Length;Cut_Width;Qty;Banded_Long;Banded_Short
Base 800;Side;White 18;18;720;560;720;559;2;1;0
Base 800;Bottom;White 18;18;764;560;764;559;1;1;0
Base 800;Top rail (front);White 18;18;764;100;764;99;1;1;0
Base 800;Top rail (rear);White 18;18;764;100;764;100;1;0;0
Base 800;Adjustable shelf;White 18;18;762;540;762;539;1;1;0
Base 800;Door;White 18;18;717;397;715;395;2;2;2
Base 800;Thin back;Back 3;3;798;718;798;718;1;0;0
```

### PDF

A4 landscape, vector drawings:
1. **Overview:** wall elevation, cabinet list and shopping list (board area, hinges and plates, Minifix, dowels, shelf pins, runners, handles, legs, hanging rail, banding length, countertop length).
2. **Each cabinet:** a labelled front view and its panel list.
3. **Each drilled panel:** finished size and all holes, dimensioned from the same two edges, with the drilled face named. Unconfirmed values are marked.

## 8. Technology

| Part | Choice |
| --- | --- |
| App | Vite, React, TypeScript, Tailwind CSS |
| State and saving | Zustand, browser storage, JSON files |
| 3D view | Three.js with React Three Fiber and Drei |
| 2D drawings | SVG from a shared drawing structure |
| PDF | pdf-lib, drawing the same structure |
| Tests | Vitest, mainly on panel generation |

- Dragging is limited to the wall's length, with snapping to the wall's ends and neighbouring cabinets.
- The PDF must embed a font that covers Cyrillic. pdf-lib's built-in fonts fail on it, and project or cabinet names may use it.
- Saved files carry a format version so later versions can still open them.

## 9. Sources

- **Supplier:** the Rosi pages linked in section 3, and the [Rosi own-brand hinge](https://rosi.bg/bg/katalog/panta-110-3d-zk-s-plavno-s-maliek-iegiel-na-aktivirane-i-klips/2/27946) used in the overlay comparison.
- **Blum catalogue 2024/2025:** [overlay, drilling and gaps (p. 77)](https://publications.blum.com/2024/catalogue/en/77/), [mounting plates (p. 152)](https://publications.blum.com/2024/catalogue/en/152/), [hinge count (p. 718)](https://publications.blum.com/2024/catalogue/en/718/).
- **Comparable tools:** [Flatma kitchen designer](https://flatma.com/en/kitchen/), [Flatma drawings](https://flatma.com/en/help/drawings), [OpenCutList parts list](https://docs.opencutlist.org/features/parts/parts-list.md). OpenCutList's code is [GPL-3.0](https://github.com/lairdubois/lairdubois-opencutlist-sketchup-extension): use its documented ideas, not its source.
- **Libraries:** [Three.js](https://github.com/mrdoob/three.js), [React Three Fiber](https://github.com/pmndrs/react-three-fiber), [Drei](https://github.com/pmndrs/drei), [pdf-lib](https://github.com/Hopding/pdf-lib).

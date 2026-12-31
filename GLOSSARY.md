# Cabinet Planner

Plans cabinets along a measured wall and produces the information needed to cut and drill their boards.

## Language

**Template**:
A catalogue entry describing a kind of cabinet that can be placed, with its default dimensions.
_Avoid_: Preset, module kind

**Cabinet**:
One piece of furniture placed on the wall, created from a template. Includes wardrobes and open shelf units.
_Avoid_: Module, unit, cupboard, instance

**Panel**:
A single board to be cut for a cabinet, such as a side, a shelf or a door.
_Avoid_: Part, piece

**Finished size**:
A panel's length and width after edge banding is applied.
_Avoid_: Nominal size, final size

**Cut size**:
A panel's length and width as sawn, before edge banding is applied.
_Avoid_: Raw size, saw size

**Edge banding**:
The strip applied to a panel edge to cover the exposed core.
_Avoid_: Edging, trim, tape

**Overlay**:
How far a closed door covers the front edge of the cabinet side it is hinged to.

**Hinge profile**:
The drilling and overlay characteristics of one specific hinge and mounting plate pairing.
_Avoid_: Hardware profile, hinge type

**Door gap**:
The space between two neighbouring closed fronts, whether they belong to the same cabinet or to adjacent ones.
_Avoid_: Reveal, door spacing, centre gap

**Rail**:
A narrow panel spanning between the two sides of a cabinet, qualified by its position (top rail, back rail).
_Avoid_: Stretcher, nailer, hanging strip, cleat

**Front**:
A panel that closes the face of a cabinet: a door or a drawer front.

**Fixed shelf**:
A shelf joined to the panels on either side of it, holding them together.

**Adjustable shelf**:
A shelf resting on pins, which can be moved to another height.
_Avoid_: Loose shelf

**Divider**:
An upright panel inside a cabinet that splits it into side-by-side compartments.

**Unconfirmed value**:
A hardware measurement not yet checked against the actual item, and so not safe to drill from.
_Avoid_: Provisional, estimate

**Wall**:
The one straight, measured surface along which cabinets are placed.
_Avoid_: Room

**Obstacle**:
A rectangular area of the wall occupied by something that cabinets may clash with, such as a window, socket or pipe.
_Avoid_: Obstruction, utility

**Column**:
A solid obstacle, such as load-bearing concrete, that stands out from the wall and is as high as it. No cabinet can be in the same place.
_Avoid_: Block, pillar

# Scene Trees

Independent Art.Works! Studio plugin for parametrically generated trees.
It receives bounded environment cells from the shared host and remains independent
of grass and water. The plugin implements its own tree generation and does not
import the private viewer runtime.

Build the sandbox bundle with `npm install` followed by `npm run build`.
The shared runtime must support the `environmentCells` sandbox host data.

The host supplies the full surrounding segment and excludes the reserved building
site, including vegetation clearance. A fixed spatial cell budget bounds generation
without restricting trees to one side of the surroundings.

The tree type switches can be combined to create a mixed forest; at least one type
must remain selected. “Ein einzelner Baum” selects one permitted tree after site
and area clipping, independently of density and quality. Forest quality uses a
stable subset of the same seeded trees. An empty permitted area stays empty.

The plugin requires the shared runtime's current tree contract. Tree shapes,
distance-based detail and the host-owned stylized foliage shader are rendered by
that runtime in Studio and the web viewer. The plugin does not supply shader code.

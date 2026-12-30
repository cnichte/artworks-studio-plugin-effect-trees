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

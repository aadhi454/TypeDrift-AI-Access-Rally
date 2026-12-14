Developer A maintains ai/, shared/, scripts/, .github/ and root configuration.
Developer B owns game/. Developer C owns platform/. Coordinate shared contract
changes with A before integration. P0 establishes the initial scaffolds in all
three areas. Subsequent feature branches should run the ownership checker from
the repository root with their role and the merge-base SHA of the target branch.

Load NVM and select .nvmrc before npm commands. Use .venv/bin/python on Linux.
Run the README checks before review. Keep inference measurements traceable to
a real run and keep all model weights, credentials and local images out of Git.

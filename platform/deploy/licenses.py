"""Run after vite build, from the project root."""
from pathlib import Path
with Path('dist/licenses.txt').open('w',encoding='utf8') as out:
    for name in ['three','ajv','fast-deep-equal','fast-uri','json-schema-traverse','require-from-string','vite']:
        path = next((Path('node_modules')/name).glob('[Ll][Ii][Cc][Ee][Nn][Ss][Ee]*'))
        print(name, path.read_text('utf8'), sep='\n', file=out)

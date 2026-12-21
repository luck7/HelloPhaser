from pathlib import Path
import hashlib
import json
import sys

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / 'qa' / 'sha256.json').read_text(encoding='utf-8'))
errors = []
for name, expected in manifest.items():
    path = root / name
    if not path.is_file():
        errors.append('Missing: ' + name)
    elif hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        errors.append('Changed: ' + name)
if errors:
    print('\n'.join(errors))
    sys.exit(1)
print(f'{len(manifest)} files passed SHA-256 verification.')

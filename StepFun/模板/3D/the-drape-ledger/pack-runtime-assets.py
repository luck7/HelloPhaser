"""Build Studio-compatible JSON from the original mesh, buffers and shaders."""

import base64
import json
from pathlib import Path


ASSETS = Path(__file__).resolve().parent / "assets"
OUTPUT = ASSETS / "runtime"
# Base64 expands 4 MiB to about 5.6 MB, well within the preview's per-file limit.
CHUNK_BYTES = 4 * 1024 * 1024


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def main():
    manifest = json.loads((ASSETS / "manifest.json").read_text(encoding="utf-8"))
    binary_paths = [
        "scene/atelier.mesh.gz",
        "navigation/grid.u8",
        manifest["textures"]["depthAtlas"],
        *manifest["fxBuffers"].values(),
    ]
    generated_parts = set()
    for relative_path in binary_paths:
        data = (ASSETS / relative_path).read_bytes()
        total_parts = (len(data) + CHUNK_BYTES - 1) // CHUNK_BYTES
        for index in range(total_parts):
            start = index * CHUNK_BYTES
            encoded = base64.b64encode(data[start:start + CHUNK_BYTES]).decode("ascii")
            part = {"base64": encoded}
            if index == 0:
                part.update(totalBytes=len(data), totalParts=total_parts)
            output_path = OUTPUT / f"{relative_path}.part-{index}.json"
            write_json(output_path, part)
            generated_parts.add(output_path)

    shaders = {
        name: {
            stage: (ASSETS / "shaders" / f"{name}.{stage}").read_bytes().decode("utf-8")
            for stage in ("vert", "frag")
        }
        for name in manifest["shaderPrograms"]
    }
    write_json(OUTPUT / "shaders.json", shaders)

    for path in OUTPUT.rglob("*.part-*.json"):
        if path not in generated_parts:
            path.unlink()


if __name__ == "__main__":
    main()

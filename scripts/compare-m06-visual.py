import json
import sys
from pathlib import Path

from PIL import Image, ImageChops


def compare(before, after, output):
    output.mkdir(parents=True, exist_ok=True)
    first = json.loads((before / "geometry.json").read_text(encoding="utf-8"))
    second = json.loads((after / "geometry.json").read_text(encoding="utf-8"))
    assert first["browser"] == second["browser"] and first["widths"] == second["widths"]
    files = sorted(before.glob("*.png"))
    assert len(files) == len(first["measurements"]) == len(second["measurements"])
    result = {}
    for path in files:
        left = Image.open(path).convert("RGB")
        right = Image.open(after / path.name).convert("RGB")
        assert left.size == right.size
        diff = ImageChops.difference(left, right)
        data_a = first["measurements"][path.stem]
        data_b = second["measurements"][path.stem]
        wave_a, wave_b = data_a.pop("wave"), data_b.pop("wave")
        paths_equal = wave_a is None and wave_b is None
        if wave_a is not None and wave_b is not None:
            paths_equal = wave_a.pop("paths") == wave_b.pop("paths")
        bounds = diff.getbbox()
        pixel_count = (sum(color != (0, 0, 0) for color in diff.crop(bounds).get_flattened_data()) if bounds else 0)
        result[path.stem] = {"size": left.size, "changedPixels": pixel_count, "bounds": bounds,
                             "geometryEqual": data_a == data_b, "paletteEqual": wave_a == wave_b,
                             "svgPathsEqual": paths_equal, "horizontalOverflow": data_b["horizontalOverflow"]}
        if path.name.startswith("390-"):
            pair = Image.new("RGB", (left.width * 2, left.height))
            pair.paste(left, (0, 0))
            pair.paste(right, (left.width, 0))
            pair.save(output / path.name, optimize=True)
    (output / "comparison.json").write_text(json.dumps({"browser": first["browser"], "widths": first["widths"], "images": result}, indent=2) + "\n")


if __name__ == "__main__":
    compare(*(Path(part) for part in sys.argv[1:]))

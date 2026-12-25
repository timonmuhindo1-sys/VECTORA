"""Génère les icônes VECTORA CAD pour Tauri (Android et Windows)."""
from PIL import Image, ImageDraw
import pathlib
base = pathlib.Path(__file__).resolve().parent.parent / "src-tauri" / "icons"
base.mkdir(parents=True, exist_ok=True)
def make(size):
    img = Image.new("RGBA", (size, size), (15, 27, 49, 255))
    d = ImageDraw.Draw(img)
    m = size // 8
    d.rounded_rectangle([m, m, size - m, size - m], radius=size // 6,
                        outline=(56, 189, 248, 255), width=max(2, size // 32))
    d.line([(size*0.30, size*0.30), (size*0.50, size*0.72), (size*0.70, size*0.30)],
           fill=(251, 146, 60, 255), width=max(3, size//14), joint="curve")
    return img
for s, name in [(32,"32x32.png"),(128,"128x128.png"),(256,"128x128@2x.png"),(512,"icon.png")]:
    make(s).save(base / name)
make(256).save(base / "icon.ico", sizes=[(16,16),(32,32),(48,48),(256,256)])
print("Icônes VECTORA générées dans", base)

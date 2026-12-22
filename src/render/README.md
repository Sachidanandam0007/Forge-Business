# Forge home page: 3D renders and page build

The home page images in `assets/img/fg/` are Blender 5 (Cycles) renders made from these scripts.

- `tex.py` draws the UI screens used on the 3D cards and phones (needs `pycairo`/`cairocffi`, Pillow and Manrope TTFs).
- `s_hero.py dk|ph` – hero (Forge mark + floating glass UI cards).
- `s_phone.py single <screen> | claim | step1 | step2 | step2ph` – phones, claim shot and the pinned-step scenes.
- `s_land.py step3|foot` – mountain scenes (SUNZ=250 for the final light).
- `s_icons.py gym|cafe|recycle|studio|store` – industry tiles.
- `imgs_fg.py` converts the PNG renders to WebP at the sizes the page uses.
- `build_fg.py <version>` assembles `index.html` from `head_part.html` + `fg_body.html` and keeps the admin CMS blocks (CARDS, seed, COUNT).

Run Blender scripts with the `bpy` Python module: `python s_hero.py -- dk`.

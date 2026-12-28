#!/usr/bin/env python3
"""Generate native app icons, splash screens and store graphics.

Draws the same gold Orthodox cross on burgundy (#7a1c2a) as public/favicon.svg.
Usage: python3 scripts/make-store-assets.py   (needs Python Pillow)
"""
import math
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BURGUNDY = (0x7A, 0x1C, 0x2A)
BURGUNDY_DEEP = (0x5E, 0x14, 0x20)
GOLD = (0xE0, 0xC2, 0x7A)
CREAM = (0xF4, 0xEC, 0xDC)
SS = 4  # supersampling factor

SERIF = "/usr/share/fonts/truetype/sand-box/google/Noto Serif/NotoSerif-VariableFont_wdth,wght.ttf"


def font(size, weight=600):
    f = ImageFont.truetype(SERIF, size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass
    return f


def draw_cross(draw, cx, cy, height, color=GOLD):
    """Orthodox (three-bar) cross, centred at (cx, cy), total height `height`.
    Proportions follow public/favicon.svg (64-unit box, cross spans y 6..58)."""
    u = height / 52.0  # one favicon unit

    def rect(x0, y0, x1, y1):
        draw.rectangle([cx + (x0 - 32) * u, cy + (y0 - 32) * u, cx + (x1 - 32) * u, cy + (y1 - 32) * u], fill=color)

    rect(30, 6, 34, 58)        # vertical beam
    rect(22, 14, 42, 17.2)     # top bar (titulus)
    rect(12, 24, 52, 28.2)     # main bar
    # slanted footrest: rect x 18..46, y 44..47.2 rotated -18deg about (32, 45.6)
    a = math.radians(18)  # matches the slant direction of public/icons/icon-512.png
    pts = []
    for x, y in [(18, 44), (46, 44), (46, 47.2), (18, 47.2)]:
        dx, dy = x - 32, y - 45.6
        rx = 32 + dx * math.cos(a) - dy * math.sin(a)
        ry = 45.6 + dx * math.sin(a) + dy * math.cos(a)
        pts.append((cx + (rx - 32) * u, cy + (ry - 32) * u))
    draw.polygon(pts, fill=color)


def render(w, h, paint, mode="RGB"):
    big = Image.new(mode, (w * SS, h * SS), BURGUNDY if mode == "RGB" else (0, 0, 0, 0))
    paint(ImageDraw.Draw(big), w * SS, h * SS)
    return big.resize((w, h), Image.LANCZOS)


def icon_full(size, cross_ratio=0.62, rounded=False, circle=False):
    def paint(d, w, h):
        if circle:
            d.ellipse([0, 0, w - 1, h - 1], fill=BURGUNDY)
        elif rounded:
            d.rounded_rectangle([0, 0, w - 1, h - 1], radius=w * 0.2, fill=BURGUNDY)
        else:
            d.rectangle([0, 0, w, h], fill=BURGUNDY)
        draw_cross(d, w / 2, h / 2, h * cross_ratio)
    mode = "RGBA" if (rounded or circle) else "RGB"
    return render(size, size, paint, mode)


def icon_foreground(size):
    """Adaptive-icon foreground: cross only, kept inside the central safe zone (66/108)."""
    def paint(d, w, h):
        draw_cross(d, w / 2, h / 2, h * 0.40)
    return render(size, size, paint, "RGBA")


def splash(w, h):
    def paint(d, W, H):
        d.rectangle([0, 0, W, H], fill=BURGUNDY)
        s = min(W, H)
        draw_cross(d, W / 2, H / 2 - s * 0.06, s * 0.30)
        f = font(int(s * 0.052), 600)
        text = "Orthodox New Testament"
        tw = d.textlength(text, font=f)
        d.text(((W - tw) / 2, H / 2 + s * 0.17), text, font=f, fill=GOLD)
        f2 = font(int(s * 0.034), 400)
        sub = "& Commentary"
        sw = d.textlength(sub, font=f2)
        d.text(((W - sw) / 2, H / 2 + s * 0.25), sub, font=f2, fill=CREAM)
    return render(w, h, paint, "RGB")


def feature(w=1024, h=500):
    def paint(d, W, H):
        d.rectangle([0, 0, W, H], fill=BURGUNDY)
        # subtle deeper band at the bottom and thin gold frame
        d.rectangle([0, H * 0.86, W, H], fill=BURGUNDY_DEEP)
        m = int(H * 0.045)
        d.rectangle([m, m, W - m, H - m], outline=GOLD, width=max(2, H // 250))
        draw_cross(d, W * 0.19, H * 0.5, H * 0.56)
        x = W * 0.33
        f1 = font(int(H * 0.105), 600)
        d.text((x, H * 0.27), "Orthodox New Testament", font=f1, fill=GOLD)
        f2 = font(int(H * 0.10), 400)
        d.text((x, H * 0.45), "& Commentary", font=f2, fill=CREAM)
        d.line([x, H * 0.62, x + W * 0.30, H * 0.62], fill=GOLD, width=max(2, H // 250))
        f3 = font(int(H * 0.052), 400)
        d.text((x, H * 0.66), "English & Macedonian  ·  Read aloud", font=f3, fill=CREAM)
    return render(w, h, paint, "RGB")


def save(img, rel):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, "PNG", optimize=True)
    print("wrote", rel, img.size, img.mode)


def main():
    # iOS
    ios_icon = "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
    save(icon_full(1024).convert("RGB"), ios_icon)
    for name in ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]:
        save(splash(2732, 2732), "ios/App/App/Assets.xcassets/Splash.imageset/" + name)

    # Android launcher icons
    res = "android/app/src/main/res/"
    legacy = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    fg = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
    for dpi, s in legacy.items():
        save(icon_full(s, rounded=True), f"{res}mipmap-{dpi}/ic_launcher.png")
        save(icon_full(s, cross_ratio=0.56, circle=True), f"{res}mipmap-{dpi}/ic_launcher_round.png")
        save(icon_foreground(fg[dpi]), f"{res}mipmap-{dpi}/ic_launcher_foreground.png")

    # Android splash screens
    port = {"mdpi": (320, 480), "hdpi": (480, 800), "xhdpi": (720, 1280), "xxhdpi": (960, 1600), "xxxhdpi": (1280, 1920)}
    land = {"mdpi": (480, 320), "hdpi": (800, 480), "xhdpi": (1280, 720), "xxhdpi": (1600, 960), "xxxhdpi": (1920, 1280)}
    for dpi, (w, h) in port.items():
        save(splash(w, h), f"{res}drawable-port-{dpi}/splash.png")
    for dpi, (w, h) in land.items():
        save(splash(w, h), f"{res}drawable-land-{dpi}/splash.png")
    save(splash(480, 320), f"{res}drawable/splash.png")

    # Store graphics
    save(icon_full(1024).convert("RGB"), "store-assets/app-store-icon-1024.png")
    save(icon_full(512, rounded=True), "store-assets/play-store-icon-512.png")
    save(feature(), "store-assets/feature-graphic-1024x500.png")


if __name__ == "__main__":
    main()

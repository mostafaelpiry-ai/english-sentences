from PIL import Image, ImageDraw, ImageFont

ACCENT = (49, 224, 163)
BLUE = (21, 144, 201)
BG = (11, 15, 20)
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

def gradient(size):
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * size - 2)
            px[x, y] = (
                int(ACCENT[0] + (BLUE[0] - ACCENT[0]) * t),
                int(ACCENT[1] + (BLUE[1] - ACCENT[1]) * t),
                int(ACCENT[2] + (BLUE[2] - ACCENT[2]) * t),
            )
    return img

def make(size, maskable=False):
    S = size * 4
    grad = gradient(S)
    # dark rounded plate
    plate = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(plate)
    pad = int(S * (0.16 if maskable else 0.05))
    d.rounded_rectangle([pad, pad, S - pad, S - pad], radius=int(S * 0.22), fill=255)
    dark = Image.new("RGB", (S, S), BG)
    img = Image.new("RGB", (S, S), BG)
    img.paste(dark, (0, 0), plate)
    # gradient rim: paste gradient where plate edge sits (thin frame)
    frame = Image.new("L", (S, S), 0)
    fd = ImageDraw.Draw(frame)
    fd.rounded_rectangle([pad, pad, S - pad, S - pad], radius=int(S * 0.22), outline=255, width=int(S * 0.012))
    img.paste(grad, (0, 0), frame)
    # big A
    draw = ImageDraw.Draw(img)
    f = ImageFont.truetype(FONT, int(S * 0.44))
    bbox = draw.textbbox((0, 0), "A", font=f)
    w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text(((S - w) / 2 - bbox[0], (S - h) / 2 - bbox[1] - int(S * 0.04)), "A", font=f, fill=(240, 250, 255))
    # chat bubble dots under the A
    r = int(S * 0.032)
    cy = int(S * 0.71)
    for i, cx in enumerate([int(S * 0.42), int(S * 0.5), int(S * 0.58)]):
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=ACCENT if i == 1 else (60, 90, 110))
    img = img.resize((size, size), Image.LANCZOS)
    if not maskable:
        mask = Image.new("L", (size, size), 0)
        md = ImageDraw.Draw(mask)
        md.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
        out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        out.paste(img, (0, 0), mask)
        return out
    return img

make(192).save("icons/icon-192.png")
make(512).save("icons/icon-512.png")
make(512, maskable=True).save("icons/icon-maskable-512.png")
make(180).save("icons/apple-touch-icon.png")
make(32).save("icons/favicon-32.png")
print("icons written")

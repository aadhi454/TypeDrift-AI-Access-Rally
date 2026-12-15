"""Regenerate the three original practice signs with the pinned Pillow font."""
from PIL import Image, ImageFont, ImageDraw
from pathlib import Path

for i, label in enumerate(('METRO GATE 7', 'KEEP LEFT', 'RIVER ROAD 42')):
    image = Image.new('RGB', (750, 320), '#efffff')
    draw = ImageDraw.Draw(image)
    draw.text((375, 160), label, fill='#081125', anchor='mm', font=ImageFont.load_default(size=66))
    image.save(Path(__file__).with_name(f'sign{i}.png'))

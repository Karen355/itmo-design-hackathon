"""Export each named layer of the supplied 658 × 1280 sketches as SVG."""

import argparse
import json
from collections import defaultdict
from pathlib import Path
from xml.sax.saxutils import quoteattr

import numpy as np
from PIL import Image, ImageFilter


PAPER = '#fff0dd'
COLORS = {
    'ink': '#373737', 'red': '#fe1d00', 'white': '#fffaf3',
    'green': '#e2edb5', 'lime': '#e6fd00', 'gray': '#d9d9d9', 'window': '#fffcf7',
}
SOURCES = {'mosaic': 'ce4dee39', 'forbidden': '1da884a1', 'shape': 'bb5341e4', 'quiz': '23accff4', 'parking': 'eff2fd48'}
HERE = Path(__file__).parent


def get_masks(rgb):
    r, g, b = np.moveaxis(rgb.astype(np.int16), -1, 0)
    return {
        'ink': (r < 158) & (g < 149) & (b < 142),
        'red': (r > 182) & (r - g > 100) & (g < 154) & (b < 126),
        'white': (r > 230) & (g > 204) & (b > 182),
        'green': (r > 157) & (g > 185) & (g - r > 2) & (b > 122) & (b < 213),
        'lime': (r > 158) & (g > 199) & (g - r > 6) & (b < 124),
        'gray': (r > 170) & (r < 237) & (abs(r - g) < 10) & (abs(g - b) < 10),
        'window': (r > 243) & (g > 244) & (b > 239),
    }


def simplify(points, tolerance=.74):
    keep = {0, len(points) - 1}
    ranges = [(0, len(points) - 1)]
    while ranges:
        i, j = ranges.pop()
        if j - i <= 1:
            continue
        x, y = points[i]
        xx, yy = points[j]
        dx, dy = xx - x, yy - y
        segment_length = dx * dx + dy * dy
        max_distance = tolerance * tolerance
        next_split = None
        for k in range(i + 1, j):
            rx, ry = points[k][0] - x, points[k][1] - y
            if segment_length:
                t = max(0, min(1, (rx * dx + ry * dy) / segment_length))
                rx -= t * dx
                ry -= t * dy
            distance = rx * rx + ry * ry
            if distance > max_distance:
                max_distance, next_split = distance, k
        if next_split is not None:
            keep.add(next_split)
            ranges.extend(((i, next_split), (next_split, j)))
    return [points[i] for i in sorted(keep)]


def contours(mask, min_area=.75, solid=False):
    """Follow boundaries with the occupied pixels on the right, including holes."""
    p = np.pad(mask, 1)
    center = p[1:-1, 1:-1]
    edges = defaultdict(list)
    for boundary, start, end in (
        (center & ~p[:-2, 1:-1], (0, 0), (1, 0)),
        (center & ~p[1:-1, 2:], (1, 0), (1, 1)),
        (center & ~p[2:, 1:-1], (1, 1), (0, 1)),
        (center & ~p[1:-1, :-2], (0, 1), (0, 0)),
    ):
        for y, x in zip(*boundary.nonzero()):
            x, y = int(x), int(y)
            edges[(x + start[0], y + start[1])].append((x + end[0], y + end[1]))
    paths = []
    while edges:
        origin = next(iter(edges))
        current = origin
        previous = None
        points = []
        while True:
            points.append(current)
            options = edges[current]
            if len(options) == 1 or previous is None:
                upcoming = options.pop()
            else:
                dx, dy = current[0] - previous[0], current[1] - previous[1]
                right_turn = (current[0] - dy, current[1] + dx)
                upcoming = right_turn if right_turn in options else options[0]
                options.remove(upcoming)
            if not options:
                del edges[current]
            if upcoming == origin:
                break
            previous, current = current, upcoming
        twice_area = sum(x * yy - xx * y for (x, y), (xx, yy) in zip(points, points[1:] + points[:1]))
        if abs(twice_area) < min_area * 2 or (solid and twice_area < 0):
            continue
        middle = len(points) // 2
        reduced = simplify(points[:middle + 1])[:-1] + simplify(points[middle:] + points[:1])[:-1]
        if len(reduced) >= 3:
            paths.append(reduced)
    return paths


def mask_region(mask, region, exclusions=()):
    x, y, x2, y2 = region
    result = np.zeros_like(mask)
    result[y:y2, x:x2] = mask[y:y2, x:x2]
    for l, t, r, b in exclusions:
        result[t:b, l:r] = False
    return result


def components(mask):
    remaining = set(zip(*mask.nonzero()))
    while remaining:
        first = remaining.pop()
        group = [first]
        for y, x in group:
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                neighbor = y + dy, x + dx
                if neighbor in remaining:
                    remaining.remove(neighbor)
                    group.append(neighbor)
        yield np.asarray(group, dtype=np.int16)


def select_components(mask, keep):
    selection = np.zeros_like(mask)
    for group in components(mask):
        if keep(group):
            selection[group[:, 0], group[:, 1]] = True
    # Keep nearby flecks of the original charcoal stroke as well.
    neighborhood = Image.fromarray(selection).convert('L').filter(ImageFilter.MaxFilter(5))
    return mask & (np.asarray(neighborhood) != 0)


def frame_component(group):
    (top, left), (bottom, right) = group.min(axis=0), group.max(axis=0)
    return top < 995 and (bottom - top > 175 or right - left > 183)


def paths_for(mask, bounds, color, solid=False, color_value=None):
    x, y, x2, y2 = bounds
    paths = contours(mask[y:y2, x:x2], min_area=2.2 if color in ('gray', 'green', 'lime') else .8, solid=solid)
    if not paths:
        return ''
    d = ''.join('M' + ' '.join(f'{xx},{yy}' for xx, yy in path) + 'z' for path in paths)
    return f'<path data-ink="{color}" fill="{color_value or COLORS[color]}" fill-rule="evenodd" d="{d}"/>'


def layer(name, bounds, colors=('ink',), exclusions=()):
    return name, bounds, colors, exclusions


def layers_for(screen):
    nav = layer('next-game', (370, 45, 630, 114))
    home = layer('home', (37, 1186, 207, 1253))
    score = layer('score-outline', (275, 1003, 560, 1153))
    score_zero = layer('score-zero', (322, 1047, 374, 1115), ('red',))
    score_unit = layer('score-unit', (375, 1059, 523, 1111))
    common = [nav, home, score, score_zero, score_unit]
    if screen == 'mosaic':
        tiles = []
        for row, (top, bottom) in enumerate(((415, 542), (555, 677), (686, 819))):
            for col, (left, right) in enumerate(((92, 230), (240, 382), (385, 527))):
                i = 3 * row + col + 1
                tiles.extend([
                    layer(f'mosaic-tile-{i}', (left, top, right, bottom), ('gray', 'green', 'ink', 'red')),
                    layer(f'mosaic-tile-{i}-base', (left, top, right, bottom), ('green' if i % 2 else 'gray', 'ink')),
                    layer(f'mosaic-cross-{i}', (left, top, right, bottom), ('red',)),
                ])
        main = [
            layer('title-mosaic', (44, 58, 280, 207)),
            layer('instruction-mosaic', (364, 160, 634, 267)),
            layer('frame-mosaic', (0, 271, 658, 962)),
            *tiles,
        ]
    elif screen == 'forbidden':
        main = [
            layer('title-forbidden', (37, 58, 338, 205)),
            layer('instruction-forbidden', (364, 160, 626, 240)),
            layer('frame-forbidden', (4, 269, 650, 968)),
            layer('forbidden-dot', (274, 374, 381, 458), ('red',)),
            layer('forbidden-button', (95, 452, 586, 860), ('red',)),
            layer('forbidden-button-base', (95, 452, 586, 860), ('red',)),
            layer('forbidden-label', (170, 583, 445, 712), ('white',)),
        ]
    elif screen == 'shape':
        main = [
            layer('title-shape', (45, 59, 276, 201)),
            layer('instruction-shape', (273, 164, 635, 297)),
            layer('frame-shape', (0, 330, 658, 1054)),
            layer('shape-progress', (167, 418, 440, 476)),
            layer('shape-eight', (205, 480, 436, 628), ('lime', 'ink')),
            layer('shape-eight-base', (205, 480, 436, 628), ('lime', 'ink')),
            layer('shape-eight-glyph', (257, 502, 321, 554)),
            layer('shape-eight-caption', (246, 554, 390, 594)),
            layer('shape-hole-circle', (48, 647, 228, 837), ('green', 'ink')),
            layer('shape-hole-square', (244, 647, 420, 837), ('green', 'ink')),
            layer('shape-hole-triangle', (438, 647, 614, 837), ('green', 'ink')),
            layer('shape-hole-circle-base', (48, 647, 228, 837), ('green', 'ink')),
            layer('shape-hole-square-base', (244, 647, 420, 837), ('green', 'ink')),
            layer('shape-hole-triangle-base', (438, 647, 614, 837), ('green', 'ink')),
            layer('shape-hole-circle-glyph', (86, 680, 177, 757)),
            layer('shape-hole-square-glyph', (274, 680, 366, 757)),
            layer('shape-hole-triangle-glyph', (470, 680, 563, 763)),
            layer('shape-hole-circle-caption', (92, 765, 164, 787)),
            layer('shape-hole-square-caption', (286, 765, 377, 787)),
            layer('shape-hole-triangle-caption', (466, 765, 591, 787)),
        ]
    elif screen == 'quiz':
        main = [
            layer('title-quiz', (44, 59, 383, 273)),
            layer('instruction-quiz', (425, 189, 622, 264)),
            layer('frame-quiz', (0, 334, 658, 395), ('ink',), ((47, 374, 430, 395),)),
            layer('quiz-question', (47, 374, 430, 439)),
            layer('quiz-choice-57', (52, 465, 309, 731), ('green', 'ink')),
            layer('quiz-choice-58', (328, 465, 554, 731), ('green', 'ink')),
            layer('quiz-choice-60', (52, 737, 306, 999), ('green', 'ink')),
            layer('quiz-choice-67', (300, 737, 621, 1005), ('lime', 'ink')),
        ]
        for value, (whole, digit, color) in {
            57: ((52, 465, 309, 731), (128, 550, 250, 660), 'green'),
            58: ((328, 465, 554, 731), (373, 515, 475, 624), 'green'),
            60: ((52, 737, 306, 999), (132, 846, 247, 942), 'green'),
            67: ((300, 737, 621, 1005), (403, 832, 503, 936), 'lime'),
        }.items():
            main.extend([layer(f'quiz-choice-{value}-base', whole, (color, 'ink')), layer(f'quiz-choice-{value}-glyph', digit)])
    else:
        main = [
            layer('title-parking', (47, 64, 280, 201)),
            layer('instruction-parking', (325, 189, 622, 292)),
            layer('parking-status', (56, 382, 473, 431), ('ink', 'red')),
            layer('frame-parking', (0, 433, 658, 1039), ('ink',), ((65, 750, 576, 778),)),
            layer('parking-line', (68, 751, 570, 780)),
            layer('parking-car-yellow', (159, 609, 284, 743), ('lime', 'ink', 'window')),
            *[layer(f'parking-car-red-{i + 1}', (x, 604, x2, 753), ('red', 'ink', 'window'))
              for i, (x, x2) in enumerate(((100, 169), (268, 339), (350, 423), (426, 499), (501, 574)))],
        ]
    return [*main, *common]


def build(source_root):
    assets = {}
    screens = {}
    for screen, filename_prefix in SOURCES.items():
        source = source_root / f'{screen}.png'
        if not source.is_file():
            source = next(source_root.glob(f'codex-clipboard-{filename_prefix}*.png'), None)
        if source is None:
            raise FileNotFoundError(f'Missing {screen}.png in {source_root}')
        with Image.open(source) as image:
            if image.size != (658, 1280):
                raise ValueError(f'{source.name} must be 658 × 1280 pixels')
            masks = get_masks(np.asarray(image.convert('RGB')))
        screens[screen] = {}
        picture = []
        for name, crop, colors, exclusions in layers_for(screen):
            layers = {color: mask_region(masks[color], crop, exclusions) for color in colors}
            if name in ('frame-mosaic', 'frame-shape', 'frame-parking', 'frame-forbidden'):
                layers['ink'] = select_components(layers['ink'], frame_component)
            if name == 'score-outline':
                layers['ink'] = select_components(layers['ink'], lambda group: np.ptp(group[:, 1]) > 176)
            if name == 'forbidden-label':
                # The white label sits wholly inside the red button. Remove the paper at its edges.
                silhouette = layers['white']
                for row in silhouette:
                    occupied = np.flatnonzero(row)
                    if len(occupied) and len(occupied) > 160:
                        row[:] = False
            if name == 'quiz-choice-67':
                layers['ink'][:, :300] = False
            if name.endswith('-base') and 'ink' in layers and screen in ('shape', 'quiz'):
                # The outer ink stroke is the largest component; the label is a separate layer.
                layers['ink'] = select_components(layers['ink'], lambda group: np.ptp(group[:, 1]) > 120 or np.ptp(group[:, 0]) > 120)
            if name.startswith('parking-car-'):
                # Exclude marks from the adjacent car at the two overlaps.
                fill = layers['lime'] if name == 'parking-car-yellow' else layers['red']
                expanded = Image.fromarray(fill).convert('L').filter(ImageFilter.MaxFilter(11))
                layers['ink'] &= np.asarray(expanded) != 0
            if screen == 'shape' and name == 'score-outline':
                # The frame passes directly beside the score. The score is a shared sketch detail.
                x, y, w, h = screens['mosaic'][name]
                data = assets[name][2]
                screens[screen][name] = [x, y, w, h]
                picture.append(f'<g id={quoteattr(name)} transform="translate({x} {y})">{data}</g>')
                continue
            combined = np.logical_or.reduce(list(layers.values()))
            ys, xs = combined.nonzero()
            x, y, x2, y2 = int(xs.min()), int(ys.min()), int(xs.max() + 1), int(ys.max() + 1)
            width, height = x2 - x, y2 - y
            data = ''.join(
                paths_for(
                    mask, (x, y, x2, y2), color,
                    solid=name.endswith('-base') and color != 'ink',
                    color_value='#ff3801' if name.startswith('parking-car-red-') and color == 'red' else None,
                )
                for color, mask in layers.items()
            )
            screens[screen][name] = [x, y, width, height]
            if name not in assets:
                assets[name] = (width, height, data)
                (HERE / f'{name}.svg').write_text(
                    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}">\n{data}\n</svg>\n', encoding='utf-8')
            if not name.startswith('mosaic-cross-') and not name.endswith(('-base', '-glyph', '-caption')):
                picture.append(f'<g id={quoteattr(name)} transform="translate({x} {y})">{data}</g>')
        (HERE / f'mockup-{screen}.svg').write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 658 1280">\n<rect width="658" height="1280" fill="{PAPER}"/>\n'
            + '\n'.join(picture) + '\n</svg>\n', encoding='utf-8')
    symbols = [f'<symbol id={quoteattr(name)} viewBox="0 0 {w} {h}">{data}</symbol>' for name, (w, h, data) in assets.items()]
    (HERE / 'sprite.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg">\n' + '\n'.join(symbols) + '\n</svg>\n', encoding='utf-8')
    coordinates = '{\n' + ',\n'.join(
        f'  {json.dumps(screen)}: {{\n' + ',\n'.join(f'    {json.dumps(name)}: {json.dumps(box)}' for name, box in layers.items()) + '\n  }'
        for screen, layers in screens.items()
    ) + '\n}'
    (HERE / 'bounds.json').write_text(coordinates + '\n', encoding='utf-8')
    (HERE / 'bounds.js').write_text('const sketchBounds = ' + coordinates + ';\n', encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source_directory', type=Path)
    build(parser.parse_args().source_directory)

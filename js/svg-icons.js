// ============================================================================
// GestureVid Pro Stealth v7.3 - Native SVG Namespace Icon Renderer (Zero Emojis)
// Uses document.createElementNS('http://www.w3.org/2000/svg', ...) directly!
// Guaranteed visible in Firefox Desktop, Firefox Android, Shadow DOM & strict CSP
// ============================================================================
(function(global) {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';

    const SPECS = {
    "volume-high": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "polygon",
                {
                    "points": "11 5 6 9 2 9 2 15 6 15 11 19 11 5"
                }
            ],
            [
                "path",
                {
                    "d": "M15.54 8.46a5 5 0 0 1 0 7.07"
                }
            ],
            [
                "path",
                {
                    "d": "M19.07 4.93a10 10 0 0 1 0 14.14"
                }
            ]
        ]
    },
    "volume-low": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "polygon",
                {
                    "points": "11 5 6 9 2 9 2 15 6 15 11 19 11 5"
                }
            ],
            [
                "path",
                {
                    "d": "M15.54 8.46a5 5 0 0 1 0 7.07"
                }
            ]
        ]
    },
    "volume-mute": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "polygon",
                {
                    "points": "11 5 6 9 2 9 2 15 6 15 11 19 11 5"
                }
            ],
            [
                "line",
                {
                    "x1": "22",
                    "y1": "9",
                    "x2": "16",
                    "y2": "15"
                }
            ],
            [
                "line",
                {
                    "x1": "16",
                    "y1": "9",
                    "x2": "22",
                    "y2": "15"
                }
            ]
        ]
    },
    "volume-boost": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "polygon",
                {
                    "points": "11 5 6 9 2 9 2 15 6 15 11 19 11 5"
                }
            ],
            [
                "line",
                {
                    "x1": "18",
                    "y1": "8",
                    "x2": "18",
                    "y2": "16"
                }
            ],
            [
                "line",
                {
                    "x1": "14",
                    "y1": "12",
                    "x2": "22",
                    "y2": "12"
                }
            ]
        ]
    },
    "brightness": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "circle",
                {
                    "cx": "12",
                    "cy": "12",
                    "r": "4"
                }
            ],
            [
                "path",
                {
                    "d": "M12 2v2"
                }
            ],
            [
                "path",
                {
                    "d": "M12 20v2"
                }
            ],
            [
                "path",
                {
                    "d": "m4.93 4.93 1.41 1.41"
                }
            ],
            [
                "path",
                {
                    "d": "m17.66 17.66 1.41 1.41"
                }
            ],
            [
                "path",
                {
                    "d": "M2 12h2"
                }
            ],
            [
                "path",
                {
                    "d": "M20 12h2"
                }
            ],
            [
                "path",
                {
                    "d": "m6.34 17.66-1.41 1.41"
                }
            ],
            [
                "path",
                {
                    "d": "m19.07 4.93-1.41 1.41"
                }
            ]
        ]
    },
    "speed": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "path",
                {
                    "d": "m12 14 4-4"
                }
            ],
            [
                "path",
                {
                    "d": "M3.34 19a10 10 0 1 1 17.32 0"
                }
            ],
            [
                "circle",
                {
                    "cx": "12",
                    "cy": "14",
                    "r": "1.5"
                }
            ]
        ]
    },
    "turbo": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "polygon",
                {
                    "points": "13 2 3 14 12 14 11 22 21 10 12 10 13 2"
                }
            ]
        ]
    },
    "rewind": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "polygon",
                {
                    "points": "11 19 2 12 11 5 11 19"
                }
            ],
            [
                "polygon",
                {
                    "points": "22 19 13 12 22 5 22 19"
                }
            ]
        ]
    },
    "forward": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "polygon",
                {
                    "points": "13 19 22 12 13 5 13 19"
                }
            ],
            [
                "polygon",
                {
                    "points": "2 19 11 12 2 5 2 19"
                }
            ]
        ]
    },
    "chevron-left": {
        "mode": "stroke",
        "sw": 2.8,
        "shapes": [
            [
                "polyline",
                {
                    "points": "15 18 9 12 15 6"
                }
            ]
        ]
    },
    "chevron-right": {
        "mode": "stroke",
        "sw": 2.8,
        "shapes": [
            [
                "polyline",
                {
                    "points": "9 18 15 12 9 6"
                }
            ]
        ]
    },
    "play": {
        "mode": "fill",
        "sw": 0,
        "shapes": [
            [
                "polygon",
                {
                    "points": "6 4 20 12 6 20 6 4"
                }
            ]
        ]
    },
    "pause": {
        "mode": "fill",
        "sw": 0,
        "shapes": [
            [
                "rect",
                {
                    "x": "6",
                    "y": "4",
                    "width": "4",
                    "height": "16",
                    "rx": "1"
                }
            ],
            [
                "rect",
                {
                    "x": "14",
                    "y": "4",
                    "width": "4",
                    "height": "16",
                    "rx": "1"
                }
            ]
        ]
    },
    "zoom": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "polyline",
                {
                    "points": "15 3 21 3 21 9"
                }
            ],
            [
                "polyline",
                {
                    "points": "9 21 3 21 3 15"
                }
            ],
            [
                "line",
                {
                    "x1": "21",
                    "y1": "3",
                    "x2": "14",
                    "y2": "10"
                }
            ],
            [
                "line",
                {
                    "x1": "3",
                    "y1": "21",
                    "x2": "10",
                    "y2": "14"
                }
            ]
        ]
    },
    "rotate": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "path",
                {
                    "d": "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"
                }
            ],
            [
                "path",
                {
                    "d": "M21 3v5h-5"
                }
            ]
        ]
    },
    "pip": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "rect",
                {
                    "x": "2",
                    "y": "4",
                    "width": "20",
                    "height": "16",
                    "rx": "2"
                }
            ],
            [
                "rect",
                {
                    "x": "12",
                    "y": "11",
                    "width": "7",
                    "height": "6",
                    "rx": "1",
                    "fill": "currentColor"
                }
            ]
        ]
    },
    "camera": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "path",
                {
                    "d": "M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
                }
            ],
            [
                "circle",
                {
                    "cx": "12",
                    "cy": "13",
                    "r": "4"
                }
            ]
        ]
    },
    "loop": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "polyline",
                {
                    "points": "17 2 21 6 17 10"
                }
            ],
            [
                "path",
                {
                    "d": "M3 11V9a4 4 0 0 1 4-4h14"
                }
            ],
            [
                "polyline",
                {
                    "points": "7 22 3 18 7 14"
                }
            ],
            [
                "path",
                {
                    "d": "M21 13v2a4 4 0 0 1-4 4H3"
                }
            ]
        ]
    },
    "lock": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "rect",
                {
                    "x": "3",
                    "y": "11",
                    "width": "18",
                    "height": "11",
                    "rx": "2"
                }
            ],
            [
                "path",
                {
                    "d": "M7 11V7a5 5 0 0 1 10 0v4"
                }
            ]
        ]
    },
    "unlock": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "rect",
                {
                    "x": "3",
                    "y": "11",
                    "width": "18",
                    "height": "11",
                    "rx": "2"
                }
            ],
            [
                "path",
                {
                    "d": "M7 11V7a5 5 0 0 1 9.9-1"
                }
            ]
        ]
    },
    "scrub": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "line",
                {
                    "x1": "3",
                    "y1": "12",
                    "x2": "21",
                    "y2": "12"
                }
            ],
            [
                "polyline",
                {
                    "points": "7 8 3 12 7 16"
                }
            ],
            [
                "polyline",
                {
                    "points": "17 8 21 12 17 16"
                }
            ]
        ]
    },
    "shield": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "path",
                {
                    "d": "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                }
            ]
        ]
    },
    "sliders": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "line",
                {
                    "x1": "4",
                    "y1": "21",
                    "x2": "4",
                    "y2": "14"
                }
            ],
            [
                "line",
                {
                    "x1": "4",
                    "y1": "10",
                    "x2": "4",
                    "y2": "3"
                }
            ],
            [
                "line",
                {
                    "x1": "12",
                    "y1": "21",
                    "x2": "12",
                    "y2": "12"
                }
            ],
            [
                "line",
                {
                    "x1": "12",
                    "y1": "8",
                    "x2": "12",
                    "y2": "3"
                }
            ],
            [
                "line",
                {
                    "x1": "20",
                    "y1": "21",
                    "x2": "20",
                    "y2": "16"
                }
            ],
            [
                "line",
                {
                    "x1": "20",
                    "y1": "12",
                    "x2": "20",
                    "y2": "3"
                }
            ],
            [
                "line",
                {
                    "x1": "1",
                    "y1": "14",
                    "x2": "7",
                    "y2": "14"
                }
            ],
            [
                "line",
                {
                    "x1": "9",
                    "y1": "8",
                    "x2": "15",
                    "y2": "8"
                }
            ],
            [
                "line",
                {
                    "x1": "17",
                    "y1": "16",
                    "x2": "23",
                    "y2": "16"
                }
            ]
        ]
    },
    "close": {
        "mode": "stroke",
        "sw": 2.5,
        "shapes": [
            [
                "line",
                {
                    "x1": "18",
                    "y1": "6",
                    "x2": "6",
                    "y2": "18"
                }
            ],
            [
                "line",
                {
                    "x1": "6",
                    "y1": "6",
                    "x2": "18",
                    "y2": "18"
                }
            ]
        ]
    },
    "resume": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "circle",
                {
                    "cx": "12",
                    "cy": "12",
                    "r": "10"
                }
            ],
            [
                "polyline",
                {
                    "points": "12 6 12 12 16 14"
                }
            ]
        ]
    },
    "check": {
        "mode": "stroke",
        "sw": 2.5,
        "shapes": [
            [
                "polyline",
                {
                    "points": "20 6 9 17 4 12"
                }
            ]
        ]
    },
    "settings": {
        "mode": "stroke",
        "sw": 2.1,
        "shapes": [
            [
                "circle",
                {
                    "cx": "12",
                    "cy": "12",
                    "r": "3"
                }
            ],
            [
                "path",
                {
                    "d": "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
                }
            ]
        ]
    },
    "power": {
        "mode": "stroke",
        "sw": 2.4,
        "shapes": [
            [
                "path",
                {
                    "d": "M18.36 6.64a9 9 0 1 1-12.73 0"
                }
            ],
            [
                "line",
                {
                    "x1": "12",
                    "y1": "2",
                    "x2": "12",
                    "y2": "12"
                }
            ]
        ]
    },
    "refresh": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "polyline",
                {
                    "points": "23 4 23 10 17 10"
                }
            ],
            [
                "path",
                {
                    "d": "M20.49 15a9 9 0 1 1-2.12-9.36L23 10"
                }
            ]
        ]
    },
    "activity": {
        "mode": "stroke",
        "sw": 2.2,
        "shapes": [
            [
                "polyline",
                {
                    "points": "22 12 18 12 15 21 9 3 6 12 2 12"
                }
            ]
        ]
    }
};

    function createSvgElement(name, sizePx, color, docRef) {
        const doc = docRef || document;
        const spec = SPECS[name] || SPECS['sliders'];
        const sz = Number(sizePx) || 20;
        const paint = (color && color !== 'currentColor') ? color : '#F8FAFC';

        const wrapper = doc.createElement('span');
        wrapper.style.cssText =
            'display:inline-flex!important;align-items:center!important;justify-content:center!important;' +
            'width:' + sz + 'px!important;height:' + sz + 'px!important;' +
            'color:' + paint + '!important;flex-shrink:0!important;line-height:0!important;pointer-events:none!important;';

        const svg = doc.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('xmlns', SVG_NS);
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('width', String(sz));
        svg.setAttribute('height', String(sz));
        svg.setAttribute('aria-hidden', 'true');
        svg.style.cssText = 'display:block!important;width:' + sz + 'px!important;height:' + sz + 'px!important;overflow:visible!important;';

        if (spec.mode === 'fill') {
            svg.setAttribute('fill', paint);
            svg.setAttribute('stroke', 'none');
        } else {
            svg.setAttribute('fill', 'none');
            svg.setAttribute('stroke', paint);
            svg.setAttribute('stroke-width', String(spec.sw || 2.2));
            svg.setAttribute('stroke-linecap', 'round');
            svg.setAttribute('stroke-linejoin', 'round');
        }

        const shapes = spec.shapes || [];
        for (let i = 0; i < shapes.length; i++) {
            const tag = shapes[i][0];
            const attrs = shapes[i][1];
            const node = doc.createElementNS(SVG_NS, tag);
            for (const k in attrs) {
                if (Object.prototype.hasOwnProperty.call(attrs, k)) {
                    const v = attrs[k] === 'currentColor' ? paint : attrs[k];
                    node.setAttribute(k, String(v));
                }
            }
            // Explicit paint fallback on each shape so site CSS can never override to black
            if (spec.mode === 'fill') {
                if (!attrs.fill) node.setAttribute('fill', paint);
            } else {
                if (!attrs.stroke) node.setAttribute('stroke', paint);
                if (!attrs.fill) node.setAttribute('fill', 'none');
            }
            svg.appendChild(node);
        }

        wrapper.appendChild(svg);
        return wrapper;
    }

    global.GVIcons = {
        SPECS,
        createSvgElement
    };
})(window);

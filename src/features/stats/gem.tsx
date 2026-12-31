import { animate } from 'animejs';
import { useEffect, useRef } from 'react';
import * as Zdog from 'zdog';
import { canAnimate } from '../../lib/animate';

const kSize = 190;
const kTurns = 1.5;
const kUnranked = [127, 139, 184];

// A cut gem in the colour of the rank. Higher tiers have more sides. It can be turned with the mouse, and
// only turns by itself when it appears, so that it costs nothing while the player is in a match.
export function Gem({ colour = kUnranked, sides }: { colour?: number[], sides: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const key = `${colour} ${sides}`;

  useEffect(() => {
    const scene = new Zdog.Illustration({ element: canvas.current, dragRotate: true, rotate: { x: -0.4 }, onDragMove: draw });
    const step = Zdog.TAU / sides;
    const corner = (i: number, radius: number, y: number) =>
      ({ x: Math.sin(i * step) * radius, y, z: Math.cos(i * step) * radius });
    const faces: { shape: Zdog.Shape, angle: number, light: number }[] = [];
    const add = (path: Zdog.PathCommand[], angle: number, light: number) =>
      faces.push({ shape: new Zdog.Shape({ addTo: scene, path, stroke: 0.5, fill: true }), angle, light });

    add(Array.from({ length: sides }, (_, i) => corner(i, 32, -40)), 0, 1.35);

    for (let i = 0; i < sides; i++) {
      const angle = (i + 0.5) * step;

      add([corner(i, 32, -40), corner(i + 1, 32, -40), corner(i + 1, 58, -12), corner(i, 58, -12)], angle, 1.05);
      add([corner(i, 58, -12), corner(i + 1, 58, -12), { x: 0, y: 66, z: 0 }], angle, 0.72);
    }

    [0, Zdog.TAU / 2].forEach(turn => new Zdog.Ellipse({
      addTo: scene, diameter: 158, quarters: 2, stroke: 1.5, color: `rgb(${colour} / 60%)`.replace(/,/g, ' '),
      rotate: { x: Zdog.TAU / 4, z: turn }
    }));

    function draw() {
      faces.forEach(({ shape, angle, light }, i) => {
        // Lit from the upper left. The top faces the light wherever the gem is turned.
        const shade = light + (i ? Math.cos(angle + scene.rotate.y + 0.7) * 0.42 : 0);

        shape.color = `rgb(${colour.map(value => Math.min(255, Math.round(value * Math.max(shade, 0.22) + Math.max(0, shade - 1) * 90)))})`;
      });
      scene.updateRenderGraph();
    }

    draw();

    if (!canAnimate()) {
      return undefined;
    }

    const turning = animate(scene.rotate, { y: [-Zdog.TAU * kTurns, 0.3], duration: 2600, ease: 'outExpo', onUpdate: draw });

    canvas.current.addEventListener('pointerdown', () => turning.pause());

    return () => { turning.cancel(); };
  }, [key]);

  // A new canvas each time, since Zdog never stops listening to the old one
  return <canvas key={key} ref={canvas} width={kSize} height={kSize} aria-hidden="true" className="cursor-grab active:cursor-grabbing" />;
}

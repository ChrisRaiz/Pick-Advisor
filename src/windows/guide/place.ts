import { kHeight, kWidth } from '../../features/career-import/career-pages';

// Sizes and moves this window. The place is for a 1920x1080 picture, like everything in screens.ts.
// Overwolf otherwise keeps the size the window had the last time, even after an update.
export function placeWindow(x: number, y: number, width: number, height: number, game: GameSize): number {
  const scale = game.logicalHeight / kHeight;

  overwolf.windows.getCurrentWindow(({ window: { id } }) => overwolf.windows.changeSize(
    // The declaration requires this, and false is what Overwolf uses without it
    {
      window_id: id, width: Math.ceil(width * scale), height: Math.ceil(height * scale), auto_dpi_resize: false
    },
    () => overwolf.windows.changePosition(
      id, Math.round((game.logicalWidth - kWidth * scale) / 2 + x * scale), Math.round(y * scale)
    )
  ));

  return scale;
}

interface GameSize {
  logicalWidth: number;
  logicalHeight: number;
}

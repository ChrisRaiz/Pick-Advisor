// Takes a picture of the game every two seconds for two minutes, to design the screen reader
// from. The pictures stay on this PC and can show other players' names.
// shortcut: a developer tool, remove it and its hotkey before release.
const kPictures = 60;
const kPauseMs = 2000;

// The folder of the run in progress, or null
let current: string | null = null;

function next(folder: string, left: number) {
  if (current !== folder) {
    return;
  }
  if (left === 0) {
    current = null;
    return;
  }

  overwolf.media.takeScreenshot(folder, result => {
    if (!result.success) {
      console.error('Could not take a picture:', result.error);
    }

    setTimeout(() => next(folder, left - 1), kPauseMs);
  });
}

export function toggleCapture() {
  if (current) {
    current = null;
    return;
  }

  const folder = `${overwolf.io.paths.localAppData}\\Pick Advisor\\Pictures\\${Date.now()}`;

  // Writing a file is the only way to create a folder
  overwolf.io.writeFileContents(
    `${folder}\\about.txt`,
    'Test pictures of the game, taken by Pick Advisor. Safe to delete.',
    overwolf.io.enums.eEncoding.UTF8, false,
    result => {
      if (result.success) {
        current = folder;
        next(folder, kPictures);
      } else {
        console.error('Could not create the picture folder:', result.error);
      }
    }
  );
}
